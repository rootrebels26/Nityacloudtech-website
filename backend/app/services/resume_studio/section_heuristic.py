import re
from typing import Dict, Any, List, Optional, Tuple
from app.services.resume_studio.section_prompts import (
    scan_and_strip_untrusted_lines,
    normalize_date_token,
)
from app.services.resume_studio.text_utils import EMAIL_REGEX, PHONE_REGEX, URL_REGEX

COMPANY_SUFFIXES = re.compile(
    r'\b(inc\.?|llc|ltd\.?|pvt\.?|pvt\.?\s*ltd\.?|technologies|solutions|labs|systems|corp\.?|corporation|university|college|institute|academy|hospital|medical\s+center|clinic|bank|group|studios|ventures)\b',
    re.IGNORECASE,
)
TITLE_KEYWORDS = re.compile(
    r'\b(engineer|developer|manager|analyst|designer|lead|intern|internship|consultant|architect|associate|director|head|executive|officer|scientist|specialist|coordinator|administrator|researcher|postdoctoral|professor|lecturer|fellow|instructor|nurse|physician|surgeon|therapist|pharmacist|attorney|counsel|auditor|vp|vice\s+president|svp|evp|avp|cto|ceo|cfo|coo|ciso|cpo|cio|cmo|cro|chief|founder|co-founder|cofounder|partner|principal|staff|distinguished|president|chair|dean|provost|supervisor|superintendent|technician|strategist|planner|recruiter|trainer|educator|mentor|advisor|scrum\s+master|product\s+owner|evangelist|advocate|producer|editor|writer|journalist|accountant|controller|treasurer|broker|underwriter|actuary|trader|banker)\b',
    re.IGNORECASE,
)
DATE_RANGE_RE = re.compile(
    r'((?:expected\s+|pursuing\s+)?(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*[-,]?\s*(?:19|20)\d{2}|(?:spring|summer|fall|autumn|winter)\s+(?:19|20)\d{2}|(?:19|20)\d{2}-(?:1[0-2]|0?[1-9])|(?:1[0-2]|0?[1-9])/(?:19|20)\d{2}|(?:\d{1,2}/\d{1,2}/(?:19|20)\d{2})|(?:19|20)\d{2}|\'\d{2}))'
    r'\s*(?:[-–—]+|\bto\b|\?)\s*'
    r'((?:expected\s+|pursuing\s+)?(?:present|current|till\s+date|to\s+date|ongoing|now|till\s+now|continuing|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*[-,]?\s*(?:19|20)\d{2}|(?:spring|summer|fall|autumn|winter)\s+(?:19|20)\d{2}|(?:19|20)\d{2}-(?:1[0-2]|0?[1-9])|(?:1[0-2]|0?[1-9])/(?:19|20)\d{2}|(?:\d{1,2}/\d{1,2}/(?:19|20)\d{2})|(?:19|20)\d{2}|\'\d{2}))',
    re.IGNORECASE,
)
SINGLE_DATE_RE = re.compile(
    r'\b((?:expected\s+|pursuing\s+)?(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(?:19|20)\d{2}|(?:19|20)\d{2}-(?:1[0-2]|0?[1-9])|(?:1[0-2]|0?[1-9])/(?:19|20)\d{2}|(?:19|20)\d{2}))\b',
    re.IGNORECASE,
)

PROTECTED_SKILL_TOKENS = {
    "c++", "c#", ".net", "asp.net", "node.js", "next.js", "vue.js", "react.js",
    "express.js", "ci/cd", "tcp/ip", "ui/ux", "pl/sql", "a/b testing", "r&d",
    "spring boot", "machine learning", "deep learning", "natural language processing",
}

def _strip_bullet(line: str) -> Tuple[str, bool]:
    # Include literal '?' when used as a PDF fallback glyph for missing bullet (e.g. "? Designed ...")
    m = re.match(r'^\s*(?:[-*•▪▸▹►▶➢➤➔»●◦]|\bo\s+|\?\s+(?=[A-Z]))\s*(.+)$', line)
    if m:
        return m.group(1).strip(), True
    return line.strip(), False

def _classify_link(url: str, label: str = "") -> Dict[str, str]:
    full = url.strip()
    if not re.match(r'^https?://', full, re.IGNORECASE):
        full = "https://" + full.lstrip("/")
    low = full.lower()
    if "linkedin.com" in low:
        ltype = "linkedin"
    elif "github.com" in low:
        ltype = "github"
    elif "twitter.com" in low or "x.com" in low:
        ltype = "twitter"
    elif "portfolio" in label.lower() or "portfolio" in low:
        ltype = "portfolio"
    else:
        ltype = "other"
    return {"type": ltype, "label": label.strip() or url.strip(), "url": full}

def parse_header_section(text: str) -> Dict[str, Any]:
    warnings: List[Dict[str, str]] = []
    unmapped: List[Dict[str, str]] = []

    lines = [l.strip() for l in text.splitlines() if l.strip()]

    # Emails
    emails = EMAIL_REGEX.findall(text)
    email = emails[0] if emails else None
    if len(set(e.lower() for e in emails)) > 1:
        warnings.append({"code": "MULTIPLE_EMAILS", "message": "Multiple email addresses found in header; used the first."})

    # Phones (strip URLs first so LinkedIn/GitHub IDs like '-24692825/' never match as phones)
    phone_search_text = URL_REGEX.sub(" ", text)
    phone_search_text = re.sub(r'\b(?:linkedin\.com|github\.com)/\S+', ' ', phone_search_text, flags=re.IGNORECASE)
    phone_matches = [m.group(0).strip() for m in PHONE_REGEX.finditer(phone_search_text)]
    phone = phone_matches[0] if phone_matches else None
    if len(set(re.sub(r'\D', '', p) for p in phone_matches)) > 1:
        warnings.append({"code": "MULTIPLE_PHONES", "message": "Multiple phone numbers found in header; used the first."})

    # Links (both bare URLs and "Label (https://...)" annotations)
    links: List[Dict[str, str]] = []
    seen_urls = set()
    for m in re.finditer(r'([A-Za-z][A-Za-z0-9\s._-]{1,25})\s*\((https?://[^\s)]+)\)', text):
        lbl, url = m.group(1).strip(), m.group(2).strip()
        if url.lower() not in seen_urls:
            seen_urls.add(url.lower())
            links.append(_classify_link(url, lbl))
    for u in URL_REGEX.findall(text):
        u_clean = u.rstrip(".,;)")
        if u_clean.lower() not in seen_urls:
            seen_urls.add(u_clean.lower())
            links.append(_classify_link(u_clean))
    for m in re.finditer(r'\b((?:linkedin\.com/in|github\.com)/[A-Za-z0-9_.-]+)', text, re.IGNORECASE):
        raw_u = m.group(1)
        full_u = "https://" + raw_u
        if full_u.lower() not in seen_urls and not any(raw_u.lower() in s for s in seen_urls):
            seen_urls.add(full_u.lower())
            links.append(_classify_link(full_u, raw_u))

    # Full name: prominent top line (2-4 tokens, mostly letters, not Resume/CV/title)
    full_name: Optional[str] = None
    name_idx = -1
    skip_words = {"resume", "curriculum vitae", "cv", "curriculum", "vitae"}
    for idx, line in enumerate(lines[:6]):
        cand = re.sub(r'^resume\s+of\s+', '', line, flags=re.IGNORECASE).strip()
        # Handle combined header lines like "Sneha Reddy | sneha@fin.in | +91 9811100099"
        if ("|" in cand or "•" in cand) and ("@" in cand or any(ch.isdigit() for ch in cand)):
            for seg in re.split(r'[|•]', cand):
                seg = seg.strip()
                if seg and "@" not in seg and "http" not in seg.lower() and "/" not in seg and not re.search(r'\.(?:com|org|net|io|dev|in|fr|uk|de|edu)\b', seg, re.I) and not any(ch.isdigit() for ch in seg):
                    if "," in seg and re.match(r'^[A-Z][a-zA-Z. -]{1,25},\s*[A-Z]', seg):
                        continue
                    seg_tokens = [t for t in seg.split() if any(c.isalpha() for c in t)]
                    if 1 <= len(seg_tokens) <= 4 and len(seg) <= 45 and not TITLE_KEYWORDS.search(seg):
                        full_name = seg
                        name_idx = idx
                        break
            if full_name:
                break
        # Handle same-line "Full Name   TITLE" separated by 2+ spaces
        if not full_name and re.search(r'\s{2,}', cand) and "@" not in cand and not any(ch.isdigit() for ch in cand):
            cols = [c.strip() for c in re.split(r'\s{2,}', cand) if c.strip()]
            if len(cols) == 2:
                c0_toks = [t for t in cols[0].split() if any(c.isalpha() for c in t)]
                if 1 <= len(c0_toks) <= 4 and not TITLE_KEYWORDS.search(cols[0]) and TITLE_KEYWORDS.search(cols[1]):
                    full_name = cols[0]
                    name_idx = idx
                    headline_from_sameline = cols[1]
                    break
        low = cand.lower()
        if low in skip_words or "@" in cand or "http" in low or any(ch.isdigit() for ch in cand):
            continue
        if "|" in cand and len(cand) > 35:
            continue
        # Never treat a "City, ST" or "City, Country" location line as the candidate's full name
        if "," in cand and re.match(r'^[A-Z][a-zA-Z.\s-]{1,25},\s*(?:[A-Z]{2}|[A-Za-z.\s-]{2,25})(?:,\s*[A-Za-z.\s-]{2,25})?$', cand):
            continue
        tokens = [t for t in cand.split() if any(c.isalpha() for c in t)]
        if 4 <= len(tokens) <= 7 and TITLE_KEYWORDS.search(cand) and not TITLE_KEYWORDS.search(" ".join(tokens[:2])):
            # Split single-space merged "First Last ROLE TITLE" (e.g. "Aditya Chandak AZURE DATA ENGINEER")
            split_at = 2
            full_name = " ".join(tokens[:split_at])
            name_idx = idx
            headline_from_sameline = " ".join(tokens[split_at:])
            break
        if 1 <= len(tokens) <= 4 and len(cand) <= 45 and not TITLE_KEYWORDS.search(cand):
            full_name = cand
            name_idx = idx
            break

    # Headline: short line directly under full_name (or same-line right column)
    headline: Optional[str] = locals().get("headline_from_sameline")
    if not headline and name_idx >= 0 and name_idx + 1 < len(lines):
        next_l = lines[name_idx + 1]
        if "@" not in next_l and "http" not in next_l.lower() and not PHONE_REGEX.search(next_l):
            if len(next_l) <= 85 and (TITLE_KEYWORDS.search(next_l) or ("|" not in next_l and "," not in next_l)):
                headline = next_l

    # Location: City, State/Country in header only (never cross newlines, never match tech/skills lists)
    _TECH_LOC_REJECT = re.compile(
        r'\b(?:data|cloud|azure|aws|gcp|fabric|databricks|factory|spark|pyspark|python|sql|java|'
        r'javascript|typescript|react|node|docker|kubernetes|snowflake|power\s*bi|analytics|'
        r'engineering|engineer|developer|architect|devops|mlops|machine|learning|warehouse|warehousing|'
        r'lakehouse|lake|pipeline|pipelines|etl|elt|api|microservices?|tableau|airflow|terraform|'
        r'unity|catalog|purview|governance|modeling|lineage|compliance|security|copilot|genai|'
        r'notebooks?|reporting|databases?|synapse|cosmos|delta|medallion|dimensional|rbac|'
        r'hld|lld|ssas|ssis|ssrs|msbi|dwh|adf|adls|jenkins|jira|confluence|git)\b',
        re.IGNORECASE,
    )
    location_obj = None
    for loc_m in re.finditer(
        r'\b([A-Z][a-zA-Z. -]{1,25},\s*(?:[A-Z]{2}|[A-Z][a-zA-Z. -]{2,25})(?:,\s*[A-Z][a-zA-Z. -]{2,25})?)\b',
        text,
    ):
        raw_loc = loc_m.group(1).strip()
        if "@" in raw_loc or TITLE_KEYWORDS.search(raw_loc) or _TECH_LOC_REJECT.search(raw_loc):
            continue
        parts = [p.strip() for p in raw_loc.split(",")]
        if any(len(p.split()) > 3 for p in parts):
            continue
        location_obj = {
            "city": parts[0] if len(parts) >= 1 else None,
            "region": parts[1] if len(parts) >= 2 else None,
            "country": parts[2] if len(parts) >= 3 else None,
            "raw": raw_loc,
        }
        break

    return {
        "basics": {
            "full_name": full_name,
            "headline": headline,
            "email": email,
            "phone": phone,
            "location": location_obj,
            "links": links,
        },
        "unmapped": unmapped,
        "warnings": warnings,
    }

def _disambiguate_company_title(part_a: str, part_b: str, prev_order: Optional[str] = None) -> Tuple[Optional[str], Optional[str], str, Optional[str]]:
    """
    Returns (company, title, confidence, prev_order_detected).
    prev_order is 'company_first' or 'title_first'.
    """
    a_is_comp = bool(COMPANY_SUFFIXES.search(part_a))
    b_is_comp = bool(COMPANY_SUFFIXES.search(part_b))
    a_is_title = bool(TITLE_KEYWORDS.search(part_a))
    b_is_title = bool(TITLE_KEYWORDS.search(part_b))

    if (a_is_comp and not b_is_comp) or (b_is_title and not a_is_title):
        return part_a, part_b, "high", "company_first"
    if (b_is_comp and not a_is_comp) or (a_is_title and not b_is_title):
        return part_b, part_a, "high", "title_first"
    if prev_order == "company_first":
        return part_a, part_b, "medium", prev_order
    if prev_order == "title_first":
        return part_b, part_a, "medium", prev_order
    return part_a, part_b, "low", None

def _extract_employment_type(text: str) -> Optional[str]:
    low = text.lower()
    if re.search(r'\binternship\b|\bintern\b', low):
        return "Internship"
    if re.search(r'\bfull[- ]time\b', low):
        return "Full-time"
    if re.search(r'\bpart[- ]time\b', low):
        return "Part-time"
    if re.search(r'\bcontract\b', low):
        return "Contract"
    if re.search(r'\bfreelance\b', low):
        return "Freelance"
    return None

def parse_experience_section(text: str) -> Dict[str, Any]:
    warnings: List[Dict[str, str]] = []
    unmapped: List[Dict[str, str]] = []
    entries: List[Dict[str, Any]] = []

    lines = [l.rstrip() for l in text.splitlines() if l.strip()]
    current: Optional[Dict[str, Any]] = None
    prev_order: Optional[str] = None
    last_company: Optional[str] = None

    i = 0
    while i < len(lines):
        raw_line = lines[i].strip()
        cleaned, is_bullet = _strip_bullet(raw_line)
        d_m = DATE_RANGE_RE.search(cleaned)

        # Case 1: Header line with a date range (not a bullet)
        if d_m and not is_bullet and len(cleaned) < 130:
            if current:
                entries.append(current)

            s_obj, _, _, s_warn = normalize_date_token(d_m.group(1))
            e_obj, is_curr, _, e_warn = normalize_date_token(d_m.group(2))
            if s_warn:
                warnings.append({"code": s_warn, "message": f"Ambiguous start date: {d_m.group(1)}"})
            if e_warn:
                warnings.append({"code": e_warn, "message": f"Ambiguous end date: {d_m.group(2)}"})

            if s_obj and e_obj and s_obj.get("value") and e_obj.get("value"):
                if str(e_obj["value"]) < str(s_obj["value"]):
                    warnings.append({
                        "code": "DATE_ORDER_INVALID",
                        "message": f"End date {e_obj['raw']} is before start date {s_obj['raw']}."
                    })

            remainder = (cleaned[:d_m.start()] + " " + cleaned[d_m.end():]).strip(" |–—-,()")
            # Clean OCR bullet noise like "+-" or trailing stray dashes inside remainder
            remainder = re.sub(r'\s*\+-\s*', ' | ', remainder)
            remainder = re.sub(r'\s*\|\s*', ' | ', remainder).strip(" |–—-,()")

            # Check if remainder has "Title at Company"
            at_m = re.match(r'^(.+?)\s+(?:at|@)\s+(.+)$', remainder, re.IGNORECASE)
            company: Optional[str] = None
            title: Optional[str] = None
            location: Optional[str] = None
            conf = "high"

            if at_m:
                title = at_m.group(1).strip()
                company = at_m.group(2).strip()
            else:
                parts = [p.strip() for p in re.split(r'\s*[|–—]\s*|\s+-\s+', remainder) if p.strip()]
                if len(parts) >= 3:
                    company, title, conf, prev_order = _disambiguate_company_title(parts[0], parts[1], prev_order)
                    location = ", ".join(parts[2:])
                elif len(parts) == 2:
                    # Check comma-separated location after date e.g. "Title | Company" vs "Company, City"
                    if TITLE_KEYWORDS.search(parts[0]) or TITLE_KEYWORDS.search(parts[1]) or COMPANY_SUFFIXES.search(parts[0]) or COMPANY_SUFFIXES.search(parts[1]):
                        company, title, conf, prev_order = _disambiguate_company_title(parts[0], parts[1], prev_order)
                    else:
                        company = parts[0]
                        location = parts[1]
                elif len(parts) == 1:
                    sub_parts = [p.strip() for p in re.split(r',\s*(?=[A-Z])', parts[0]) if p.strip()]
                    if len(sub_parts) >= 2:
                        company, location = sub_parts[0], ", ".join(sub_parts[1:])
                    else:
                        only = parts[0]
                        if TITLE_KEYWORDS.search(only) and not COMPANY_SUFFIXES.search(only):
                            title = only
                            if last_company and i > 0:
                                company = last_company
                        else:
                            company = only

            # Look ahead 1 line for Title if missing and next line is non-bullet short text without dates
            if company and not title and i + 1 < len(lines):
                nxt_raw = lines[i + 1].strip()
                nxt_clean, nxt_bullet = _strip_bullet(nxt_raw)
                if not nxt_bullet and not DATE_RANGE_RE.search(nxt_clean) and len(nxt_clean) < 90:
                    if "|" in nxt_clean:
                        nxt_parts = [p.strip() for p in nxt_clean.split("|") if p.strip()]
                        if len(nxt_parts) >= 2 and company.lower() in {"role", "position", "title", "experience"}:
                            p0_l, p1_l = nxt_parts[0].lower(), nxt_parts[1].lower()
                            role_hints = ("intern", "engineer", "developer", "manager", "analyst", "lead", "architect", "scientist", "consultant", "designer")
                            if any(h in p0_l for h in role_hints) and not any(h in p1_l for h in role_hints):
                                title, company = nxt_parts[0], nxt_parts[1]
                            elif any(h in p1_l for h in role_hints) and not any(h in p0_l for h in role_hints):
                                company, title = nxt_parts[0], nxt_parts[1]
                            else:
                                company, title, conf, prev_order = _disambiguate_company_title(nxt_parts[0], nxt_parts[1], prev_order)
                        else:
                            title = nxt_clean
                    else:
                        title = nxt_clean
                    i += 1

            if conf == "low" and company and title:
                warnings.append({
                    "code": "AMBIGUOUS_ORDER",
                    "message": f"Unclear whether '{company}' or '{title}' is company vs title."
                })

            emp_type = _extract_employment_type(cleaned) or (_extract_employment_type(title or ""))
            if company:
                last_company = company

            current = {
                "company": company,
                "title": title,
                "employment_type": emp_type,
                "location": location,
                "start_date": s_obj,
                "end_date": None if is_curr else e_obj,
                "is_current": is_curr,
                "bullets": [],
                "confidence": conf,
            }
            i += 1
            continue

        # Case 2: Non-bullet header line WITHOUT date on it, followed immediately by a date-range line (e.g. Title on line 1, Company | Dates on line 2)
        if not is_bullet and i + 1 < len(lines) and DATE_RANGE_RE.search(lines[i + 1]) and len(cleaned) < 80:
            if current:
                entries.append(current)
            nxt = lines[i + 1].strip()
            d2 = DATE_RANGE_RE.search(nxt)
            s_obj, _, _, _ = normalize_date_token(d2.group(1))
            e_obj, is_curr, _, _ = normalize_date_token(d2.group(2))
            rem2 = (nxt[:d2.start()] + " " + nxt[d2.end():]).strip(" |–—-,()")

            parts2 = [p.strip() for p in re.split(r'\s*[|–—]\s*|\s+-\s+', cleaned) if p.strip()]
            rem2_looks_like_loc = bool(
                rem2
                and (
                    "," in rem2
                    or rem2.lower() in {"remote", "hybrid", "onsite", "india", "usa", "uk"}
                    or (not TITLE_KEYWORDS.search(rem2) and not COMPANY_SUFFIXES.search(rem2))
                )
            )
            location2: Optional[str] = None
            if not rem2:
                if len(parts2) >= 2:
                    company, title, conf, prev_order = _disambiguate_company_title(parts2[0], parts2[1], prev_order)
                else:
                    company = cleaned
                    title = None
                    conf = "medium"
            elif len(parts2) >= 2 and rem2_looks_like_loc:
                company, title, conf, prev_order = _disambiguate_company_title(parts2[0], parts2[1], prev_order)
                location2 = rem2
            else:
                company, title, conf, prev_order = _disambiguate_company_title(cleaned, rem2, prev_order)
            last_company = company or last_company
            current = {
                "company": company,
                "title": title,
                "employment_type": _extract_employment_type(f"{cleaned} {rem2}"),
                "location": location2,
                "start_date": s_obj,
                "end_date": None if is_curr else e_obj,
                "is_current": is_curr,
                "bullets": [],
                "confidence": conf,
            }
            i += 2
            continue

        # Case 3: Bullet or prose line inside current job
        if current:
            if is_bullet:
                current["bullets"].append(cleaned)
            else:
                # Rejoin wrapped lines if previous bullet exists and this line doesn't look like a sub-heading
                if current["bullets"] and not re.match(r'^(?:project|tech|technologies|achievements?)\s*:', cleaned, re.IGNORECASE):
                    current["bullets"][-1] = current["bullets"][-1] + " " + cleaned
                else:
                    current["bullets"].append(cleaned)
        else:
            unmapped.append({"raw_text": raw_line, "reason": "Text in experience section before any job header"})

        i += 1

    if current:
        entries.append(current)

    return {"experience": entries, "unmapped": unmapped, "warnings": warnings}

def _parse_edu_score(text: str) -> Optional[Dict[str, Any]]:
    # CGPA: 8.7/10 or GPA 3.8 / 4.0
    m_ratio = re.search(r'\b((?:cgpa|gpa|score|grade)?\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*/\s*(\d+(?:\.\d+)?))', text, re.IGNORECASE)
    if m_ratio:
        return {
            "value": float(m_ratio.group(2)),
            "scale": float(m_ratio.group(3)),
            "raw": m_ratio.group(1).strip(),
        }
    # Percentage: "Percentage: 85%" or "Marks: 85%" (require explicit academic label so "Cut cost by 44%" never leaks)
    m_pct = re.search(r'\b((?:percentage|aggregate|marks|score|grade)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*%)', text, re.IGNORECASE)
    if m_pct:
        return {
            "value": float(m_pct.group(2)),
            "scale": 100,
            "raw": m_pct.group(1).strip(),
        }
    # Unscaled CGPA / GPA: "CGPA: 8.7"
    m_unscaled = re.search(r'\b((?:cgpa|gpa)\s*[:\-]?\s*(\d+(?:\.\d+)?))\b', text, re.IGNORECASE)
    if m_unscaled:
        return {
            "value": float(m_unscaled.group(2)),
            "scale": None,
            "raw": m_unscaled.group(1).strip(),
        }
    return None

def parse_education_section(text: str) -> Dict[str, Any]:
    warnings: List[Dict[str, str]] = []
    unmapped: List[Dict[str, str]] = []
    entries: List[Dict[str, Any]] = []

    edu_deg_re = re.compile(
        r'(?:\b(?:b\.?tech|m\.?tech|b\.?eng|m\.?eng|b\.?e\.?|m\.?e\.?|b\.?s\.?c?|m\.?s\.?c?|b\.?a\.?|m\.?a\.?|b\.?com|m\.?com|bba|mba|pgdm|ll\.?b|ll\.?m|m\.?d\.?|d\.?phil|ph\.?d|class\s+(?:x|xii|10|12)|higher\s+secondary|secondary|ssc|hsc|cbse)\b|\b(?:bachelor|master|diploma|associate))',
        re.IGNORECASE,
    )
    inst_re = re.compile(
        r'(?:university|college|institute|school|academy|polytechnic|\biit\b|\bnit\b|\bbits\b|'
        r'\bvit\b|\biiit\b|\biim\b|\bmit\b|\beth\b|\bucl\b|\bnyu\b|\bucla\b|\bcmu\b|\buc\s+[a-z]|'
        r't[eé]l[eé]com|[eé]cole|universit[eéäa]|hochschule|insead|stanford|harvard|oxford|cambridge|'
        r'caltech|sorbonne|imperial|epfl|tu\s+[a-z])',
        re.IGNORECASE,
    )

    lines = [l.strip() for l in text.splitlines() if l.strip()]
    current: Optional[Dict[str, Any]] = None

    for raw_line in lines:
        cleaned, is_bullet = _strip_bullet(raw_line)
        has_inst = bool(inst_re.search(cleaned))
        has_deg = bool(edu_deg_re.search(cleaned))
        d_range = DATE_RANGE_RE.search(cleaned)
        d_single = SINGLE_DATE_RE.search(cleaned) if not d_range else None
        score_obj = _parse_edu_score(cleaned)

        is_new = False
        if not current:
            is_new = True
        elif has_inst and current.get("institution"):
            is_new = True
        elif has_deg and current.get("degree") and not has_inst:
            is_new = True

        # Allow bulleted education entries (e.g. "• Bachelor of Engineering (IT) - 2010 RGPV, Bhopal")
        if is_new and (not is_bullet or has_deg or has_inst):
            if current:
                entries.append(current)
            current = {
                "institution": None,
                "degree": None,
                "field_of_study": None,
                "location": None,
                "start_date": None,
                "end_date": None,
                "is_current": False,
                "is_expected": False,
                "score": None,
                "details": [],
                "confidence": "high",
            }

        if not current:
            unmapped.append({"raw_text": raw_line, "reason": "Unattached line in education section"})
            continue

        if score_obj and not current["score"]:
            current["score"] = score_obj

        if d_range:
            s_obj, _, _, _ = normalize_date_token(d_range.group(1))
            e_obj, is_curr, is_exp, _ = normalize_date_token(d_range.group(2))
            current["start_date"] = s_obj
            current["end_date"] = None if is_curr else e_obj
            current["is_current"] = is_curr
            current["is_expected"] = is_exp
        elif d_single and not current["end_date"]:
            e_obj, is_curr, is_exp, _ = normalize_date_token(d_single.group(1))
            current["end_date"] = None if is_curr else e_obj
            current["is_current"] = is_curr or ("pursuing" in cleaned.lower())
            current["is_expected"] = is_exp

        if "pursuing" in cleaned.lower():
            current["is_current"] = True
            current["is_expected"] = True

        # Clean dates & scores from line to extract institution / degree
        text_only = DATE_RANGE_RE.sub("", cleaned)
        if d_single:
            text_only = SINGLE_DATE_RE.sub("", text_only)
        if score_obj:
            text_only = text_only.replace(score_obj["raw"], "")
            text_only = re.sub(r'\b(?:cgpa|gpa|grade|score)\s*[:\-]?\s*$', '', text_only, flags=re.IGNORECASE)
        text_only = re.sub(r'[|•–-]+$', '', text_only).strip(" ,|–-")

        parts = [p.strip() for p in re.split(r'\s*[|–—]\s*|\s+-\s+|\s+\?\s+', text_only) if p.strip()]
        assigned = False
        unassigned_parts: List[str] = []
        for p in parts:
            if inst_re.search(p) and not current["institution"]:
                current["institution"] = p
                assigned = True
            elif edu_deg_re.search(p) and not current["degree"]:
                m_fos = re.match(r'^(.+?)\s+(?:in)\s+(.+)$', p, re.IGNORECASE)
                if m_fos:
                    current["degree"] = m_fos.group(1).strip()
                    current["field_of_study"] = m_fos.group(2).strip()
                else:
                    current["degree"] = p
                assigned = True
            else:
                unassigned_parts.append(p)

        # Universal pipe/dash fallback: if degree is set and institution is still empty,
        # use the remaining non-date/non-score segment (e.g. "B.S. CS | UC San Diego | 2021").
        if not current["institution"] and unassigned_parts:
            for up in unassigned_parts:
                if len(up) >= 3 and not up.startswith(("-", "*", "•")) and not re.match(r"^(?:gpa|cgpa|grade|score|percentage)\b", up, re.I):
                    current["institution"] = up
                    assigned = True
                    break
        elif not current["degree"] and current["institution"] and unassigned_parts:
            for up in unassigned_parts:
                if len(up) >= 3 and not up.startswith(("-", "*", "•")):
                    current["degree"] = up
                    assigned = True
                    break

        if not assigned and not is_bullet and text_only:
            if not current["institution"] and has_inst:
                current["institution"] = text_only
            elif not current["degree"] and has_deg:
                current["degree"] = text_only
            elif current["institution"] and current["degree"]:
                current["details"].append(cleaned)
        elif is_bullet and not score_obj:
            current["details"].append(cleaned)

    if current:
        entries.append(current)

    return {"education": entries, "unmapped": unmapped, "warnings": warnings}

def parse_skills_section(text: str) -> Dict[str, Any]:
    """
    Strictly scoped to the skills section text ONLY.
    Preserves C++, C#, .NET, Node.js, CI/CD, etc., deduplicates case-insensitively.
    """
    groups: List[Dict[str, Any]] = []
    seen_global = set()

    def _parse_skill_items(raw_items_str: str) -> List[Dict[str, Any]]:
        items: List[Dict[str, Any]] = []
        # Split on comma, semicolon, pipe, bullets, or OCR-damaged bullet glyphs (never slash/dot/+/#)
        for tok in re.split(r'[,;|•▪➢▸◦·«»¢\n]+|\s+\*\s+', raw_items_str):
            t = tok.strip()
            if not t:
                continue
            level = None
            m_lvl = re.match(r'^(.+?)\s*\(([^)]+)\)$', t)
            if m_lvl:
                cand_name = m_lvl.group(1).strip()
                cand_lvl = m_lvl.group(2).strip()
                if cand_lvl.lower() in {"beginner", "intermediate", "advanced", "expert", "proficient", "basic", "native", "fluent"}:
                    t = cand_name
                    level = cand_lvl
            if t.lower() not in seen_global and len(t) <= 60:
                seen_global.add(t.lower())
                items.append({"name": t, "level": level})
        return items

    flat_items: List[Dict[str, Any]] = []
    pending_category: Optional[str] = None
    for line in text.splitlines():
        cleaned, _ = _strip_bullet(line)
        if not cleaned:
            continue
        # Labelled line with items on same line: "Languages: Python, C++"
        m_cat = re.match(r'^([A-Za-z][A-Za-z\s&/+-]{1,35}):\s*(.+)$', cleaned)
        if m_cat:
            cat_name = m_cat.group(1).strip()
            pending_category = cat_name
            items = _parse_skill_items(m_cat.group(2))
            if items:
                groups.append({"category": cat_name, "items": items})
            continue
        # Label-only line (e.g. "Data Analysis & Stats:" followed by items on next line)
        m_label_only = re.match(r'^([A-Za-z][A-Za-z\s&/+-]{1,35}):\s*$', cleaned)
        if m_label_only:
            pending_category = m_label_only.group(1).strip()
            continue

        items = _parse_skill_items(cleaned)
        if pending_category and items:
            # Wrapped continuation line: append to the previous category instead of creating "Technical Skills"
            if groups and groups[-1]["category"] == pending_category:
                groups[-1]["items"].extend(items)
            else:
                groups.append({"category": pending_category, "items": items})
        else:
            flat_items.extend(items)

    if flat_items:
        if not groups and len(flat_items) >= 3:
            lang_kw = {"python", "javascript", "typescript", "java", "c++", "c#", "c", "go", "golang", "rust", "ruby", "php", "swift", "kotlin", "scala", "r", "sql", "html", "css", "bash", "shell"}
            cloud_db_kw = {"postgresql", "postgres", "mysql", "mongodb", "redis", "elasticsearch", "sqlite", "dynamodb", "cassandra", "aws", "azure", "gcp", "google cloud", "docker", "kubernetes", "terraform", "snowflake", "bigquery"}
            tool_kw = {"git", "github", "ci/cd", "jenkins", "jira", "linux", "webpack", "vite", "figma", "postman", "tableau", "power bi", "excel"}
            cat_buckets = {
                "Programming Languages": [],
                "Cloud & Databases": [],
                "Frameworks & Libraries": [],
                "Developer Tools": [],
            }
            for it in flat_items:
                low = it["name"].lower()
                if low in lang_kw:
                    cat_buckets["Programming Languages"].append(it)
                elif low in cloud_db_kw or any(k in low for k in ("aws", "azure", "sql", "postgres", "mongo", "docker", "k8s", "kubernetes")):
                    cat_buckets["Cloud & Databases"].append(it)
                elif low in tool_kw or any(k in low for k in ("git", "ci/cd", "jira", "linux", "figma")):
                    cat_buckets["Developer Tools"].append(it)
                else:
                    cat_buckets["Frameworks & Libraries"].append(it)
            for c_name, c_items in cat_buckets.items():
                if c_items:
                    groups.append({"category": c_name, "items": c_items})
        else:
            groups.append({"category": None, "items": flat_items})

    return {"skills": groups, "unmapped": [], "warnings": []}

def parse_projects_section(text: str) -> Dict[str, Any]:
    projects: List[Dict[str, Any]] = []
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    current: Optional[Dict[str, Any]] = None

    for raw_line in lines:
        cleaned, is_bullet = _strip_bullet(raw_line)
        if not cleaned:
            continue

        # Explicit stack line inside project (including empty "Tech Stack:" or middle-dot separated tech lines)
        m_stack = re.match(r'^(?:tech(?:\s*stack)?|technologies|built\s+with|stack|tools)\s*:\s*(.*)$', cleaned, re.IGNORECASE)
        if m_stack:
            if current and m_stack.group(1).strip():
                for t in re.split(r'[,;|•·]+', m_stack.group(1)):
                    ts = re.sub(r'(?:\s+(?:live\s*demo|github|demo|repo|repository))+$', '', t.strip(), flags=re.I).strip()
                    if ts and ts.lower() not in {x.lower() for x in current["tech_stack"]}:
                        current["tech_stack"].append(ts)
            continue
        if current and ("·" in cleaned or "•" in cleaned) and not cleaned.endswith(".") and len(cleaned) < 100 and not URL_REGEX.search(cleaned):
            for t in re.split(r'[·•,;|]+', cleaned):
                ts = re.sub(r'(?:\s+(?:live\s*demo|github|demo|repo|repository))+$', '', t.strip(), flags=re.I).strip()
                if ts and ts.lower() not in {x.lower() for x in current["tech_stack"]}:
                    current["tech_stack"].append(ts)
            continue

        # Never treat a standalone date or date-range line (e.g. "Jan 2023 - present", "Jan 2021") as a project title
        if DATE_RANGE_RE.fullmatch(cleaned) or SINGLE_DATE_RE.fullmatch(cleaned):
            if current:
                dm_p = DATE_RANGE_RE.fullmatch(cleaned)
                if dm_p:
                    current["start_date"] = current["start_date"] or dm_p.group(1)
                    current["end_date"] = current["end_date"] or dm_p.group(2)
                else:
                    current["start_date"] = current["start_date"] or cleaned
            continue

        # Extract ALL URLs (GitHub/GitLab/Bitbucket + public websites/live demos)
        found_urls: List[str] = [u.rstrip(".,;)") for u in URL_REGEX.findall(cleaned)]
        for m_repo in re.finditer(
            r'\b((?:github\.com|gitlab\.com|bitbucket\.org)/[A-Za-z0-9_.-]+(?:/[A-Za-z0-9_.-]+)?)\b',
            cleaned,
            re.IGNORECASE,
        ):
            full_repo = "https://" + m_repo.group(1).rstrip(".,;)")
            if not any(full_repo.lower() == x.lower() or m_repo.group(1).lower() in x.lower() for x in found_urls):
                found_urls.append(full_repo)
        for m_web in re.finditer(
            r'\b([A-Za-z0-9_.-]+\.(?:vercel\.app|netlify\.app|herokuapp\.com|pages\.dev|onrender\.com|web\.app|firebaseapp\.com|streamlit\.app|fly\.dev)(?:/[^\s,)]*)?)\b',
            cleaned,
            re.IGNORECASE,
        ):
            full_web = "https://" + m_web.group(1).rstrip(".,;)")
            if not any(full_web.lower() == x.lower() or m_web.group(1).lower() in x.lower() for x in found_urls):
                found_urls.append(full_web)

        gh_url = next(
            (u for u in found_urls if any(h in u.lower() for h in ("github.com", "gitlab.com", "bitbucket.org"))),
            None,
        )
        demo_url = next(
            (u for u in found_urls if not any(h in u.lower() for h in ("github.com", "gitlab.com", "bitbucket.org"))),
            None,
        )
        link = found_urls[0] if found_urls else None

        # New project header: first line, numbered header ("2. Foo"), "Name | Stack | Link", or short non-sentence non-action-verb title
        has_pipe = "|" in cleaned
        m_numbered = re.match(r'^(\d{1,2})[.)]\s+([A-Z].+)$', cleaned)
        starts_action_verb = bool(re.match(
            r'^(?:designed|built|developed|trained|integrated|implemented|created|deployed|engineered|architected|automated|optimized|evaluated|managed|led|helped|utilized|delivered)',
            cleaned,
            re.IGNORECASE,
        ))
        is_link_line = bool(
            re.match(
                r'^(?:github|gitlab|bitbucket|repo|repository|live(?:\s+demo|\s+url|\s+link)?|demo|website|public\s+(?:url|link)|url|link)\s*[:\-–|]',
                cleaned,
                re.IGNORECASE,
            )
            or cleaned.lower().startswith(("http://", "https://", "github.com/", "gitlab.com/", "bitbucket.org/"))
        )
        looks_like_header = (
            not is_bullet
            and not is_link_line
            and len(cleaned) < 95
            and len(cleaned.split()) <= 12
            and bool(cleaned)
            and (cleaned[0].isupper() or bool(m_numbered))
            and not cleaned.endswith((".", "!", "?", ","))
            and not starts_action_verb
        )
        if not current or (not is_link_line and (has_pipe or bool(m_numbered) or looks_like_header)):
            if current:
                projects.append(current)

            # Handle "Project Name | React, Node | github.com/x"
            cleaned_header = m_numbered.group(2).strip() if m_numbered else cleaned
            parts = [p.strip() for p in cleaned_header.split("|") if p.strip()]
            name = parts[0]
            # Strip URLs and any leftover empty parentheses/brackets from name
            for u in found_urls:
                name = name.replace(u, "").replace(u.replace("https://", ""), "").strip(" -–|:")
            name = re.sub(r'\(\s*\)|\[\s*\]', '', name).strip(" -–|:")
            tech_stack: List[str] = []
            desc: Optional[str] = None

            if len(parts) >= 2:
                for p in parts[1:]:
                    if any(p in u or u in p for u in found_urls) or "github.com" in p.lower() or p.startswith("http"):
                        continue
                    # Comma-separated or short pipe-separated tech tokens
                    if ("," in p and len(p) < 100) or (len(p.split()) <= 4 and not p.endswith(".")):
                        for raw_t in re.split(r'[,/]+', p):
                            cleaned_t = re.sub(r'(?:\s+(?:live\s*demo|github|demo|repo|repository))+$', '', raw_t.strip(), flags=re.I).strip()
                            if cleaned_t and cleaned_t.lower() not in {x.lower() for x in tech_stack}:
                                tech_stack.append(cleaned_t)
                    elif not desc:
                        desc = p

            current = {
                "name": name,
                "role": None,
                "description": desc,
                "tech_stack": tech_stack,
                "link": link,
                "github_url": gh_url,
                "demo_url": demo_url,
                "start_date": None,
                "end_date": None,
                "bullets": [],
                "confidence": "high",
            }
        else:
            if link and not current["link"]:
                current["link"] = link
            if gh_url and not current.get("github_url"):
                current["github_url"] = gh_url
            if demo_url and not current.get("demo_url"):
                current["demo_url"] = demo_url
            # Don't duplicate pure link-only lines like "GitHub: https://..." into bullets
            stripped_link_line = cleaned
            for u in found_urls:
                stripped_link_line = stripped_link_line.replace(u, "").replace(u.replace("https://", ""), "")
            stripped_link_line = re.sub(
                r'^(?:github|repo|repository|live\s*demo|demo|website|url|link)\s*[:\-–|]*\s*$',
                '',
                stripped_link_line.strip(" -–|:•"),
                flags=re.IGNORECASE,
            ).strip()
            if stripped_link_line:
                current["bullets"].append(cleaned)

    if current:
        projects.append(current)

    return {"projects": projects, "unmapped": [], "warnings": []}

def parse_internships_section(text: str) -> Dict[str, Any]:
    """Reuse the experience header/bullet parser, then normalize into internship fields."""
    parsed = parse_experience_section(text)
    internships: List[Dict[str, Any]] = []
    for entry in parsed.get("experience", []):
        internships.append({
            "organization": entry.get("company"),
            "role": entry.get("title"),
            "internship_type": entry.get("employment_type") or "Internship",
            "location": entry.get("location"),
            "start_date": entry.get("start_date"),
            "end_date": entry.get("end_date"),
            "is_current": entry.get("is_current", False),
            "responsibilities": entry.get("bullets") or [],
            "technologies": [],
            "achievements": [],
            "certificate": None,
            "confidence": entry.get("confidence", "high"),
        })
    # Fallback: date-less internship blocks (e.g. "Data Intern, Acme — Remote")
    if not internships:
        lines = [l.strip() for l in text.splitlines() if l.strip()]
        current: Optional[Dict[str, Any]] = None
        for raw_line in lines:
            cleaned, is_bullet = _strip_bullet(raw_line)
            if not cleaned:
                continue
            looks_like_header = (
                not is_bullet
                and len(cleaned) <= 110
                and (
                    TITLE_KEYWORDS.search(cleaned)
                    or COMPANY_SUFFIXES.search(cleaned)
                    or "|" in cleaned
                    or " at " in cleaned.lower()
                )
            )
            if looks_like_header:
                if current:
                    internships.append(current)

                header = cleaned
                start_date = None
                end_date = None
                d_range = DATE_RANGE_RE.search(header)
                if d_range:
                    start_date = d_range.group(1)
                    end_date = d_range.group(2)
                    header = DATE_RANGE_RE.sub("", header).strip(" ,|–—-")
                else:
                    season_m = re.search(
                        r'\b(?:spring|summer|fall|autumn|winter)\s+(?:19|20)\d{2}\b',
                        header,
                        re.IGNORECASE,
                    )
                    d_single = SINGLE_DATE_RE.search(header)
                    if season_m:
                        start_date = season_m.group(0)
                        header = header.replace(season_m.group(0), " ").strip(" ,|–—-")
                    elif d_single:
                        start_date = d_single.group(1)
                        header = header.replace(d_single.group(0), " ").strip(" ,|–—-")

                parts = [
                    p.strip()
                    for p in re.split(r'\s*[|–—]\s*|\s+-\s+|\s+at\s+|,\s*', header)
                    if p.strip()
                ]
                location = None
                location_idx = None
                for idx, p in enumerate(parts):
                    if re.fullmatch(r'(?i)remote|hybrid|on[\s-]?site|wfh|work\s+from\s+home', p):
                        location = p
                        location_idx = idx
                        break

                role = next((p for p in parts if TITLE_KEYWORDS.search(p)), None)
                organization = next(
                    (
                        p for idx, p in enumerate(parts)
                        if p != role and idx != location_idx and COMPANY_SUFFIXES.search(p)
                    ),
                    None,
                )
                if not organization:
                    organization = next(
                        (p for idx, p in enumerate(parts) if p != role and idx != location_idx),
                        None,
                    )
                if not role and parts:
                    role = parts[0]

                current = {
                    "organization": organization,
                    "role": role,
                    "internship_type": _extract_employment_type(cleaned) or "Internship",
                    "location": location,
                    "start_date": start_date,
                    "end_date": end_date,
                    "is_current": False,
                    "responsibilities": [],
                    "technologies": [],
                    "achievements": [],
                    "certificate": None,
                    "confidence": "medium",
                }
            elif current:
                current["responsibilities"].append(cleaned)
            else:
                current = {
                    "organization": None,
                    "role": None,
                    "internship_type": "Internship",
                    "location": None,
                    "start_date": None,
                    "end_date": None,
                    "is_current": False,
                    "responsibilities": [cleaned],
                    "technologies": [],
                    "achievements": [],
                    "certificate": None,
                    "confidence": "low",
                }
        if current:
            internships.append(current)
    return {
        "internships": internships,
        "unmapped": [] if internships else parsed.get("unmapped", []),
        "warnings": parsed.get("warnings", []),
    }


def parse_leadership_section(text: str) -> Dict[str, Any]:
    entries: List[Dict[str, Any]] = []
    current: Optional[Dict[str, Any]] = None
    for raw_line in text.splitlines():
        cleaned, is_bullet = _strip_bullet(raw_line)
        if not cleaned:
            continue
        looks_like_header = not is_bullet and len(cleaned) <= 110 and (
            "|" in cleaned or bool(SINGLE_DATE_RE.search(cleaned)) or cleaned.istitle() or cleaned.isupper()
        )
        if looks_like_header:
            if current:
                entries.append(current)
            parts = [p.strip() for p in re.split(r'\s*[|–—]\s*|\s+-\s+', cleaned) if p.strip()]
            current = {
                "title": parts[0] if parts else cleaned,
                "subtitle": parts[1] if len(parts) > 1 else None,
                "date_raw": (SINGLE_DATE_RE.search(cleaned).group(1) if SINGLE_DATE_RE.search(cleaned) else None),
                "bullets": [],
            }
        elif current:
            current["bullets"].append(cleaned)
        else:
            entries.append({"title": cleaned, "subtitle": None, "date_raw": None, "bullets": []})
    if current:
        entries.append(current)
    return {
        "custom_section": {"heading": "Leadership", "entries": entries},
        "unmapped": [],
        "warnings": [],
    }


def parse_references_section(text: str) -> Dict[str, Any]:
    entries: List[Dict[str, Any]] = []
    for raw_line in text.splitlines():
        cleaned, _ = _strip_bullet(raw_line)
        if not cleaned:
            continue
        parts = [p.strip() for p in re.split(r'\s*[|•,]\s*', cleaned) if p.strip()]
        entries.append({
            "title": parts[0] if parts else cleaned,
            "subtitle": ", ".join(parts[1:]) if len(parts) > 1 else None,
            "date_raw": None,
            "bullets": [],
        })
    return {
        "custom_section": {"heading": "References", "entries": entries},
        "unmapped": [],
        "warnings": [],
    }


def parse_section_deterministic(section_type: str, section_text: str, heading_raw: str = "") -> Dict[str, Any]:
    clean_text, pre_warnings = scan_and_strip_untrusted_lines(section_text)
    if not clean_text.strip():
        return {"warnings": pre_warnings, "unmapped": []}

    if section_type == "header":
        res = parse_header_section(clean_text)
    elif section_type == "summary":
        joined = " ".join(l.strip() for l in clean_text.splitlines() if l.strip())
        res = {"summary": joined or None, "confidence": "high", "unmapped": [], "warnings": []}
    elif section_type == "experience":
        res = parse_experience_section(clean_text)
    elif section_type == "internships":
        res = parse_internships_section(clean_text)
    elif section_type == "education":
        res = parse_education_section(clean_text)
    elif section_type == "skills":
        res = parse_skills_section(clean_text)
    elif section_type == "projects":
        res = parse_projects_section(clean_text)
    elif section_type in ("certifications", "courses", "training"):
        certs = []
        for l in clean_text.splitlines():
            c, _ = _strip_bullet(l)
            if not c:
                continue
            date_m = SINGLE_DATE_RE.search(c)
            date_raw = date_m.group(1) if date_m else None
            url_m = URL_REGEX.search(c)
            url = url_m.group(0).rstrip(".,;)") if url_m else None
            cred_m = re.search(r'\b(?:credential(?:\s+id)?|license\s+no\.?|cert(?:ificate)?\s+id)\s{0,5}[:#-]?\s{0,5}([A-Za-z0-9-]{4,})', c[:1000], re.IGNORECASE)
            credential_id = cred_m.group(1) if cred_m else None

            core = c
            if date_m:
                core = core.replace(date_m.group(1), " ")
            if url:
                core = core.replace(url, " ")
            core = re.sub(r'\b(?:credential(?:\s+id)?|license\s+no\.?|cert(?:ificate)?\s+id)\s{0,5}[:#-]?\s{0,5}[A-Za-z0-9-]{4,}', '', core, flags=re.IGNORECASE)
            parts = [p.strip(" ,|–—-") for p in re.split(r'\s*[|–—]\s*|\s+-\s+', core) if p.strip(" ,|–—-")]
            if len(parts) <= 1 and core.count(",") >= 1:
                parts = [p.strip() for p in core.split(",") if p.strip()]
            certs.append({
                "name": parts[0] if parts else core.strip(),
                "issuer": parts[1] if len(parts) > 1 else None,
                "date": date_raw,
                "credential_id": credential_id,
                "url": url,
                "confidence": "high",
            })
        res = {"certifications": certs, "unmapped": [], "warnings": []}
    elif section_type == "languages":
        langs = []
        for tok in re.split(r'[,;|\n•▪]+', clean_text):
            c, _ = _strip_bullet(tok)
            if not c:
                continue
            m = re.match(r'^([A-Za-z][A-Za-z\s/+-]{1,40}?)\s*(?:\(([^)]+)\)|[-–—:]\s*(.+))$', c)
            if m:
                langs.append({
                    "name": m.group(1).strip(),
                    "proficiency": (m.group(2) or m.group(3) or "").strip() or None,
                })
            else:
                langs.append({"name": c, "proficiency": None})
        res = {"languages": langs, "unmapped": [], "warnings": []}
    elif section_type == "references":
        res = parse_references_section(clean_text)
    elif section_type == "awards":
        awards = []
        for l in clean_text.splitlines():
            c, _ = _strip_bullet(l)
            if not c:
                continue
            parts = [p.strip() for p in re.split(r'\s*[|–—]\s*|\s+-\s+', c) if p.strip()]
            date_m = SINGLE_DATE_RE.search(c)
            awards.append({
                "title": parts[0] if parts else c,
                "issuer": parts[1] if len(parts) > 1 else None,
                "date": date_m.group(1) if date_m else None,
                "description": None,
            })
        res = {"awards": awards, "unmapped": [], "warnings": []}
    elif section_type == "achievements":
        achievements = []
        for l in clean_text.splitlines():
            c, _ = _strip_bullet(l)
            if not c:
                continue
            parts = [p.strip() for p in re.split(r'\s*[|–—]\s*|\s+-\s+', c) if p.strip()]
            date_m = SINGLE_DATE_RE.search(c)
            achievements.append({
                "title": parts[0] if parts else c,
                "issuer": parts[1] if len(parts) > 1 else None,
                "date": date_m.group(1) if date_m else None,
                "description": None,
            })
        res = {"achievements": achievements, "unmapped": [], "warnings": []}
    elif section_type == "leadership":
        res = parse_leadership_section(clean_text)
    elif section_type == "publications":
        pubs = []
        for l in clean_text.splitlines():
            c, _ = _strip_bullet(l)
            if not c:
                continue
            date_m = SINGLE_DATE_RE.search(c)
            url_m = URL_REGEX.search(c)
            core = c
            if date_m:
                core = core.replace(date_m.group(1), " ")
            if url_m:
                core = core.replace(url_m.group(0), " ")
            parts = [p.strip(" ,|–—-") for p in re.split(r'\s*[|–—]\s*|\s+-\s+', core) if p.strip(" ,|–—-")]
            pubs.append({
                "title": parts[0] if parts else c,
                "publisher": parts[1] if len(parts) > 1 else None,
                "date": date_m.group(1) if date_m else None,
                "url": url_m.group(0).rstrip(".,;)") if url_m else None,
                "description": parts[2] if len(parts) > 2 else None,
            })
        res = {"publications": pubs, "unmapped": [], "warnings": []}
    elif section_type == "volunteer":
        vols = []
        current: Optional[Dict[str, Any]] = None
        for l in clean_text.splitlines():
            c, is_bullet = _strip_bullet(l)
            if not c:
                continue
            d_range = DATE_RANGE_RE.search(c)
            d_single = SINGLE_DATE_RE.search(c)
            looks_like_header = not is_bullet and len(c) <= 110 and (
                "|" in c or d_range or d_single or bool(TITLE_KEYWORDS.search(c))
            )
            if looks_like_header:
                if current:
                    vols.append(current)
                duration = None
                if d_range:
                    duration = f"{d_range.group(1)} - {d_range.group(2)}"
                    c = DATE_RANGE_RE.sub("", c).strip(" ,|–—-")
                elif d_single:
                    duration = d_single.group(1)
                    c = SINGLE_DATE_RE.sub("", c).strip(" ,|–—-")
                parts = [p.strip() for p in re.split(r'\s*[|–—]\s*|\s+-\s+|\s+at\s+', c) if p.strip()]
                organization = parts[0] if parts else c
                role = parts[1] if len(parts) > 1 else None
                if role and not TITLE_KEYWORDS.search(role) and TITLE_KEYWORDS.search(organization):
                    organization, role = role, organization
                current = {
                    "organization": organization,
                    "role": role,
                    "duration": duration,
                    "description": None,
                }
            elif current:
                desc = current.get("description") or ""
                current["description"] = f"{desc} {c}".strip()
            else:
                vols.append({"organization": c, "role": None, "duration": None, "description": None})
        if current:
            vols.append(current)
        res = {"volunteer": vols, "unmapped": [], "warnings": []}
    else:
        entries = [{"title": _strip_bullet(l)[0], "subtitle": None, "date_raw": None, "bullets": []} for l in clean_text.splitlines() if l.strip()]
        res = {
            "custom_section": {"heading": heading_raw or "Additional", "entries": entries},
            "unmapped": [],
            "warnings": [],
        }

    res["warnings"] = pre_warnings + (res.get("warnings") or [])
    return res
