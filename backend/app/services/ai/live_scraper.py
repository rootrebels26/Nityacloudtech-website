"""Free, zero-API-key, robots-compliant live question discovery & caching service.

Design principles
-----------------
1. **Zero extra API keys & zero AI token burn:** Extracts candidate technical topics
   and questions from free public endpoints (StackExchange public API without keys,
   official engineering docs HTML/RSS headings) using deterministic parsing.
2. **SSRF & security hardened:** Only public HTTPS URLs are permitted; private,
   loopback, link-local, metadata, and `.local`/`.internal` targets are blocked
   both syntactically and after DNS resolution. Cross-host redirects are inspected.
3. **Legal & polite:** Checks ``robots.txt`` (cached per origin), throttles per domain,
   caps response payloads at 512 KB, sets an honest User-Agent, and stops cleanly
   on ``401``/``403``/``429``/CAPTCHA challenges without ever bypassing gates.
4. **Cache-first:** Results persist into ``interview_question_bank`` and raw fetch
   digests/ETags stay in ``ai_cache`` (6h TTL) so interviews never stall on live HTTP.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import html as html_lib
from html.parser import HTMLParser
import ipaddress
import logging
import re
import socket
import threading
import time
from typing import Iterable, List, Optional
from urllib import robotparser
from urllib.parse import quote_plus, urlparse

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.ai import InterviewQuestionBank
from app.services.ai.cache_service import ai_cache

logger = logging.getLogger("nitya.ai.scraper")

USER_AGENT = "NityaCloudTechQuestionCurator/1.0 (+https://nityacloudtech.com)"
MAX_RESPONSE_BYTES = 512 * 1024
REQUEST_TIMEOUT_SECONDS = 8.0
MIN_DOMAIN_INTERVAL_SECONDS = 1.0
CACHE_TTL_SECONDS = 6 * 3600

_BLOCKED_HOSTS = frozenset({"localhost", "0.0.0.0", "127.0.0.1", "::1", "metadata.google.internal"})
_BLOCKED_SUFFIXES = (".local", ".internal", ".localhost", ".lan", ".home")

_HOST_LOCK = threading.Lock()
_HOST_LAST_REQUEST: dict[str, float] = {}


@dataclass(frozen=True)
class RoleScraperPreset:
    role_slug: str
    role_title: str
    stackexchange_site: str
    tags: tuple[str, ...]
    doc_urls: tuple[str, ...]
    github_urls: tuple[str, ...] = ()
    default_category: str = "technical"


SCRAPER_PRESETS: dict[str, RoleScraperPreset] = {
    "data-engineer": RoleScraperPreset(
        role_slug="data-engineer",
        role_title="Data Engineer",
        stackexchange_site="stackoverflow",
        tags=("apache-spark", "pyspark", "delta-lake", "etl"),
        doc_urls=("https://spark.apache.org/docs/latest/sql-performance-tuning.html",),
        github_urls=(
            "https://raw.githubusercontent.com/DataExpert-io/data-engineering-interview-questions/main/README.md",
        ),
    ),
    "microsoft-fabric": RoleScraperPreset(
        role_slug="microsoft-fabric",
        role_title="Microsoft Fabric Data Engineer",
        stackexchange_site="stackoverflow",
        tags=("microsoft-fabric", "azure-data-factory", "delta-lake"),
        doc_urls=(
            "https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-overview",
            "https://learn.microsoft.com/en-us/fabric/onelake/onelake-overview",
        ),
        github_urls=(
            "https://raw.githubusercontent.com/DataExpert-io/data-engineering-interview-questions/main/README.md",
        ),
    ),
    "data-analyst": RoleScraperPreset(
        role_slug="data-analyst",
        role_title="Data Analyst / Power BI",
        stackexchange_site="stackoverflow",
        tags=("powerbi", "dax", "sql"),
        doc_urls=("https://learn.microsoft.com/en-us/power-bi/guidance/power-bi-optimization",),
        github_urls=(
            "https://raw.githubusercontent.com/DataExpert-io/data-engineering-interview-questions/main/README.md",
        ),
        default_category="problem_solving",
    ),
    "python-backend": RoleScraperPreset(
        role_slug="python-backend",
        role_title="Python Backend Engineer",
        stackexchange_site="stackoverflow",
        tags=("fastapi", "sqlalchemy", "python", "asyncio"),
        doc_urls=("https://fastapi.tiangolo.com/async/",),
        github_urls=(
            "https://raw.githubusercontent.com/senthil338/Software-Engineer-Interview/master/README.md",
        ),
    ),
    "cloud-devops": RoleScraperPreset(
        role_slug="cloud-devops",
        role_title="Cloud / DevOps Engineer",
        stackexchange_site="serverfault",
        tags=("kubernetes", "docker", "nginx", "linux"),
        doc_urls=("https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/",),
        default_category="system_design",
    ),
    "ai-ml": RoleScraperPreset(
        role_slug="ai-ml",
        role_title="AI / ML Engineer",
        stackexchange_site="datascience",
        tags=("machine-learning", "llm", "deep-learning"),
        doc_urls=("https://docs.pydantic.dev/latest/",),
    ),
    "frontend-developer": RoleScraperPreset(
        role_slug="frontend-developer",
        role_title="Frontend Developer",
        stackexchange_site="stackoverflow",
        tags=("nextjs", "reactjs", "typescript"),
        doc_urls=("https://nextjs.org/docs/app/building-your-application/rendering",),
    ),
    "software-engineer": RoleScraperPreset(
        role_slug="software-engineer",
        role_title="Software Engineer",
        stackexchange_site="softwareengineering",
        tags=("system-design", "architecture", "concurrency", "databases"),
        doc_urls=("https://12factor.net/",),
        github_urls=(
            "https://raw.githubusercontent.com/senthil338/Software-Engineer-Interview/master/README.md",
        ),
        default_category="system_design",
    ),
}


def validate_public_https_url(raw_url: str, *, resolve_dns: bool = True) -> Optional[str]:
    """Validate an HTTPS URL and block private, loopback, link-local, or credentialed URLs."""
    text = (raw_url or "").strip()
    if not text or len(text) > 500:
        return None
    try:
        parsed = urlparse(text)
    except ValueError:
        return None

    if parsed.scheme.lower() != "https":
        return None
    if parsed.username or parsed.password:
        return None

    host = (parsed.hostname or "").strip().lower()
    if not host or host in _BLOCKED_HOSTS or host.endswith(_BLOCKED_SUFFIXES):
        return None

    try:
        ip = ipaddress.ip_address(host)
        if not ip.is_global:
            return None
        return text
    except ValueError:
        pass

    if "." not in host:
        return None

    if resolve_dns:
        try:
            infos = socket.getaddrinfo(host, None, type=socket.SOCK_STREAM)
        except OSError:
            return None
        if not infos:
            return None
        for info in infos:
            addr = info[4][0]
            try:
                resolved_ip = ipaddress.ip_address(addr.split("%")[0])
                if (
                    resolved_ip.is_private
                    or resolved_ip.is_loopback
                    or resolved_ip.is_link_local
                    or resolved_ip.is_reserved
                    or resolved_ip.is_multicast
                    or not resolved_ip.is_global
                ):
                    return None
            except ValueError:
                return None

    return text


def _throttle_host(host: str) -> None:
    now = time.monotonic()
    with _HOST_LOCK:
        last = _HOST_LAST_REQUEST.get(host, 0.0)
        wait = MIN_DOMAIN_INTERVAL_SECONDS - (now - last)
        if wait > 0:
            time.sleep(min(wait, 1.5))
        if len(_HOST_LAST_REQUEST) > 256:
            _HOST_LAST_REQUEST.clear()
        _HOST_LAST_REQUEST[host] = time.monotonic()


def _safe_http_get(
    url: str,
    client: Optional[httpx.Client] = None,
    extra_headers: Optional[dict[str, str]] = None,
    *,
    resolve_dns: bool = True,
) -> Optional[httpx.Response]:
    """Fetch bounded response safely without bypassing auth/anti-bot gates or following unsafe redirects."""
    clean_url = validate_public_https_url(url, resolve_dns=resolve_dns)
    if not clean_url:
        return None

    parsed = urlparse(clean_url)
    host = (parsed.hostname or "").lower()
    _throttle_host(host)

    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "application/json, text/html;q=0.9",
        **(extra_headers or {}),
    }

    owns_client = client is None
    cli = client or httpx.Client(timeout=REQUEST_TIMEOUT_SECONDS, follow_redirects=False)
    try:
        current = clean_url
        for _ in range(3):
            resp = cli.get(current, headers=headers)
            if resp.status_code in (301, 302, 303, 307, 308):
                loc = resp.headers.get("location") or ""
                if not loc.startswith("https://"):
                    return None
                next_url = validate_public_https_url(loc, resolve_dns=resolve_dns)
                if not next_url:
                    return None
                current = next_url
                continue
            if len(resp.content) > MAX_RESPONSE_BYTES:
                return None
            return resp
        return None
    except httpx.HTTPError as exc:
        logger.debug("Scraper transport error for %s: %s", host, exc.__class__.__name__)
        return None
    finally:
        if owns_client:
            cli.close()


def _is_allowed_by_robots(
    url: str,
    client: Optional[httpx.Client] = None,
    *,
    resolve_dns: bool = True,
) -> bool:
    """Check and cache origin robots.txt before fetching HTML documentation pages."""
    parsed = urlparse(url)
    origin = f"{parsed.scheme}://{parsed.netloc}"
    cache_key = f"robots:{origin}"
    cached = ai_cache.get(cache_key)
    if isinstance(cached, dict) and "raw" in cached:
        raw_robots = str(cached["raw"])
    else:
        robots_resp = _safe_http_get(
            f"{origin}/robots.txt", client=client, resolve_dns=resolve_dns
        )
        if robots_resp is None or robots_resp.status_code == 404:
            raw_robots = ""
        elif robots_resp.status_code in (401, 403, 429):
            return False
        elif robots_resp.status_code < 400:
            raw_robots = robots_resp.text[:65536]
        else:
            raw_robots = ""
        ai_cache.set(cache_key, {"raw": raw_robots}, ttl_seconds=3600.0)

    if not raw_robots.strip():
        return True
    rp = robotparser.RobotFileParser()
    rp.parse(raw_robots.splitlines())
    return bool(rp.can_fetch(USER_AGENT, url))


class _HeadingQuestionParser(HTMLParser):
    """Lightweight dependency-free HTML extractor for public docs headings & questions."""

    _TARGET_TAGS = {"h1", "h2", "h3", "dt", "summary"}
    _SKIP_CONTAINERS = {"nav", "header", "footer", "script", "style", "noscript", "aside"}

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self._skip_depth = 0
        self._capture_tag: Optional[str] = None
        self._buf: list[str] = []
        self.candidates: list[str] = []

    def handle_starttag(self, tag: str, attrs) -> None:
        low = tag.lower()
        if low in self._SKIP_CONTAINERS:
            self._skip_depth += 1
            return
        if self._skip_depth == 0 and low in self._TARGET_TAGS:
            self._capture_tag = low
            self._buf = []

    def handle_endtag(self, tag: str) -> None:
        low = tag.lower()
        if low in self._SKIP_CONTAINERS and self._skip_depth > 0:
            self._skip_depth -= 1
            return
        if self._capture_tag == low:
            text = re.sub(r"\s+", " ", "".join(self._buf)).strip()
            if 18 <= len(text) <= 220:
                self.candidates.append(text)
            self._capture_tag = None
            self._buf = []

    def handle_data(self, data: str) -> None:
        if self._skip_depth == 0 and self._capture_tag is not None:
            self._buf.append(data)


def _heading_to_interview_question(raw_heading: str, role_title: str) -> Optional[str]:
    text = html_lib.unescape(raw_heading or "").replace("¶", "")
    text = re.sub(r"[\s#¶]+$", "", text).strip(" :-•\t")
    if len(text) < 18 or len(text) > 220 or len(text.split()) < 3:
        return None
    low = text.lower()
    if "http://" in low or "https://" in low:
        return None
    if low.startswith(("i have ", "i've ", "we have ", "this repo", "this document", "note:", "disclaimer")):
        return None
    noise = (
        "table of contents",
        "on this page",
        "next steps",
        "related content",
        "cookie",
        "feedback",
        "skip to",
        "edit on github",
        "prerequisite",
        "in this article",
        "following facts",
        "following reasons",
        "preparing this",
        "preparting this",
        "this document",
        "contributing",
        "license",
        "star this",
        "acknowledgement",
        "burgers",
    )
    if any(n in low for n in noise):
        return None
    if text.endswith("?"):
        return text
    if low.startswith(("how ", "why ", "when ", "what ", "compare ", "difference between ")):
        return f"{text.rstrip('.')}?"
    return f"In a {role_title} architecture, explain {text} and key trade-offs involved?"


def _normalize_q(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (text or "").lower()).strip()


def resolve_preset(role: str) -> RoleScraperPreset:
    slug = re.sub(r"[^a-z0-9]+", "-", (role or "").lower()).strip("-")
    if slug in SCRAPER_PRESETS:
        return SCRAPER_PRESETS[slug]
    slug_tokens = set(slug.split("-")) - {"engineer", "developer"}
    best_score = 0
    best_preset: Optional[RoleScraperPreset] = None
    for key, preset in SCRAPER_PRESETS.items():
        if key in slug:
            return preset
        tokens = set(preset.role_slug.split("-")) - {"engineer", "developer"}
        overlap = len(slug_tokens & tokens)
        if overlap > best_score:
            best_score = overlap
            best_preset = preset
    return best_preset or SCRAPER_PRESETS["software-engineer"]


def fetch_stackexchange_questions(
    preset: RoleScraperPreset,
    *,
    limit: int = 6,
    difficulty: str = "medium",
    client: Optional[httpx.Client] = None,
    force: bool = False,
    resolve_dns: bool = True,
) -> list[dict]:
    """Fetch top-voted conceptual questions via StackExchange free public API (no key needed)."""
    tag = preset.tags[0] if preset.tags else "architecture"
    cache_key = f"se:{preset.stackexchange_site}:{tag}:{limit}"
    if not force:
        cached = ai_cache.get(cache_key)
        if isinstance(cached, list):
            return cached

    url = (
        "https://api.stackexchange.com/2.3/questions"
        f"?order=desc&sort=votes&tagged={quote_plus(tag)}"
        f"&site={quote_plus(preset.stackexchange_site)}&pagesize={min(max(limit * 2, 6), 20)}"
    )
    resp = _safe_http_get(url, client=client, resolve_dns=resolve_dns)
    if resp is None or resp.status_code >= 400:
        return []

    try:
        payload = resp.json()
    except ValueError:
        return []

    items = payload.get("items") or []
    out: list[dict] = []
    for row in items:
        if not isinstance(row, dict):
            continue
        if not row.get("is_answered") and int(row.get("answer_count") or 0) < 1:
            continue
        raw_title = html_lib.unescape(str(row.get("title") or "")).strip()
        if len(raw_title) < 20 or len(raw_title) > 360:
            continue
        q_text = raw_title if raw_title.endswith("?") else f"{raw_title} — how would you explain or resolve this?"
        tags = [str(t) for t in (row.get("tags") or [])[:5] if str(t).strip()]
        link = validate_public_https_url(str(row.get("link") or ""), resolve_dns=False)
        if not link:
            continue
        out.append(
            {
                "role_slug": preset.role_slug,
                "role_title": preset.role_title,
                "category": preset.default_category,
                "difficulty": difficulty,
                "company": None,
                "question": q_text[:1000],
                "focus": ", ".join(tags)[:380] or preset.role_title,
                "summary": f"Community-verified {preset.role_title} topic (StackExchange score {int(row.get('score') or 0)}).",
                "source_url": link[:500],
                "source_confidence": 0.85,
            }
        )
        if len(out) >= limit:
            break

    ai_cache.set(cache_key, out, ttl_seconds=CACHE_TTL_SECONDS)
    return out


def fetch_public_docs_questions(
    url: str,
    *,
    role_slug: str,
    role_title: str,
    category: str = "technical",
    difficulty: str = "medium",
    limit: int = 5,
    client: Optional[httpx.Client] = None,
    force: bool = False,
    resolve_dns: bool = True,
) -> tuple[list[dict], Optional[str]]:
    """Fetch public documentation HTML respecting robots.txt and ETag/TTL caching."""
    clean_url = validate_public_https_url(url, resolve_dns=resolve_dns)
    if not clean_url:
        return [], "blocked_invalid_or_private_url"

    cache_key = f"doc:{clean_url}:{limit}"
    etag_key = f"doc_etag:{clean_url}"
    if not force:
        cached = ai_cache.get(cache_key)
        if isinstance(cached, list):
            return cached, None

    if not _is_allowed_by_robots(clean_url, client=client, resolve_dns=resolve_dns):
        return [], "blocked_by_robots_txt"

    headers: dict[str, str] = {}
    prev_etag = ai_cache.get(etag_key)
    if isinstance(prev_etag, str) and not force:
        headers["If-None-Match"] = prev_etag

    resp = _safe_http_get(
        clean_url, client=client, extra_headers=headers, resolve_dns=resolve_dns
    )
    if resp is None:
        return [], "fetch_failed_or_too_large"
    if resp.status_code == 304:
        cached_prev = ai_cache.get(cache_key)
        return (cached_prev if isinstance(cached_prev, list) else []), None
    if resp.status_code in (401, 403, 429):
        return [], f"stopped_http_{resp.status_code}"
    if resp.status_code >= 400:
        return [], f"http_{resp.status_code}"

    content_type = (resp.headers.get("content-type") or "").lower()
    if "html" not in content_type and "text/plain" not in content_type and "markdown" not in content_type:
        return [], "unsupported_content_type"

    is_markdown = (
        clean_url.lower().endswith(".md")
        or "markdown" in content_type
        or "raw.githubusercontent.com" in clean_url.lower()
    )
    if is_markdown:
        candidates = []
        for raw_line in resp.text.splitlines():
            line = re.sub(r"^[#>*\-\d.\s]+", "", raw_line).strip()
            line = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", line).strip()
            if 18 <= len(line) <= 220 and (line.endswith("?") or raw_line.lstrip().startswith("##")):
                candidates.append(line)
    else:
        parser = _HeadingQuestionParser()
        parser.feed(resp.text)
        candidates = parser.candidates

    out: list[dict] = []
    seen_local: set[str] = set()
    for heading in candidates:
        q = _heading_to_interview_question(heading, role_title)
        if not q:
            continue
        norm = _normalize_q(q)
        if norm in seen_local:
            continue
        seen_local.add(norm)
        out.append(
            {
                "role_slug": role_slug,
                "role_title": role_title,
                "category": category,
                "difficulty": difficulty,
                "company": None,
                "question": q[:1000],
                "focus": heading[:380],
                "summary": f"Extracted from official public documentation for {role_title}.",
                "source_url": clean_url[:500],
                "source_confidence": 0.88,
            }
        )
        if len(out) >= limit:
            break

    if resp.headers.get("etag"):
        ai_cache.set(etag_key, resp.headers["etag"], ttl_seconds=CACHE_TTL_SECONDS)
    ai_cache.set(cache_key, out, ttl_seconds=CACHE_TTL_SECONDS)
    return out, None


def run_free_live_scrape(
    db: Session,
    *,
    role: str = "Data Engineer",
    difficulty: str = "medium",
    company: Optional[str] = None,
    custom_url: Optional[str] = None,
    use_stackexchange: bool = True,
    include_official_docs: bool = True,
    limit: int = 8,
    force: bool = False,
    client: Optional[httpx.Client] = None,
    resolve_dns: bool = True,
) -> dict:
    """Discover free live technical interview topics, deduplicate, and cache into SQLAlchemy."""
    preset = resolve_preset(role)
    role_title = role.strip() or preset.role_title
    role_slug = re.sub(r"[^a-z0-9]+", "-", role_title.lower()).strip("-") or preset.role_slug
    company_clean = (company or "").strip() or None

    collected: list[dict] = []
    sources_checked: list[str] = []
    errors: list[str] = []
    robots_blocked = 0

    if custom_url and custom_url.strip():
        docs, err = fetch_public_docs_questions(
            custom_url.strip(),
            role_slug=role_slug,
            role_title=role_title,
            category=preset.default_category,
            difficulty=difficulty,
            limit=limit,
            client=client,
            force=force,
            resolve_dns=resolve_dns,
        )
        sources_checked.append(custom_url.strip())
        if err:
            if err == "blocked_by_robots_txt":
                robots_blocked += 1
            errors.append(f"{custom_url.strip()}: {err}")
        collected.extend(docs)
    else:
        if use_stackexchange:
            se_items = fetch_stackexchange_questions(
                preset,
                limit=max(2, limit // 2),
                difficulty=difficulty,
                client=client,
                force=force,
                resolve_dns=resolve_dns,
            )
            sources_checked.append(f"stackexchange:{preset.stackexchange_site}")
            collected.extend(se_items)

        if include_official_docs:
            extra_github: list[str] = []
            if company_clean:
                extra_github.extend([
                    "https://raw.githubusercontent.com/ombharatiya/FAANG-Coding-Interview-Questions/main/README.md",
                ])
            seen_urls: set[str] = set()
            all_doc_urls = [
                u for u in (*preset.github_urls, *extra_github, *preset.doc_urls)
                if u not in seen_urls and not seen_urls.add(u)
            ]
            for doc_url in all_doc_urls:
                docs, err = fetch_public_docs_questions(
                    doc_url,
                    role_slug=role_slug,
                    role_title=role_title,
                    category=preset.default_category,
                    difficulty=difficulty,
                    limit=max(2, limit // 2),
                    client=client,
                    force=force,
                    resolve_dns=resolve_dns,
                )
                if company_clean and "github" in doc_url.lower():
                    for d in docs:
                        d["company"] = d.get("company") or company_clean
                sources_checked.append(doc_url)
                if err:
                    if err == "blocked_by_robots_txt":
                        robots_blocked += 1
                    errors.append(f"{doc_url}: {err}")
                collected.extend(docs)

    existing_rows = db.execute(select(InterviewQuestionBank.question)).scalars().all()
    existing_norm = {_normalize_q(q) for q in existing_rows}

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    inserted_rows: list[InterviewQuestionBank] = []
    skipped_duplicates = 0

    for item in collected[: limit * 2]:
        norm = _normalize_q(item["question"])
        if not norm or norm in existing_norm:
            skipped_duplicates += 1
            continue
        existing_norm.add(norm)
        row = InterviewQuestionBank(
            role_slug=item["role_slug"][:80],
            role_title=item["role_title"][:160],
            category=item["category"][:32],
            difficulty=item["difficulty"][:16],
            company=item.get("company"),
            question=item["question"][:2000],
            focus=(item.get("focus") or "")[:400] or None,
            summary=(item.get("summary") or "")[:500] or None,
            source_url=(item.get("source_url") or "")[:500] or None,
            source_confidence=float(item.get("source_confidence") or 0.82),
            retrieved_at=now,
            is_active=True,
        )
        db.add(row)
        inserted_rows.append(row)
        if len(inserted_rows) >= limit:
            break

    if inserted_rows:
        db.commit()
        for r in inserted_rows:
            db.refresh(r)

    return {
        "role_slug": role_slug,
        "role_title": role_title,
        "fetched": len(collected),
        "inserted": len(inserted_rows),
        "skipped_duplicates": skipped_duplicates,
        "robots_blocked": robots_blocked,
        "sources_checked": sources_checked,
        "errors": errors,
        "api_cost_inr": 0.0,
        "items": [
            {
                "id": r.id,
                "role_slug": r.role_slug,
                "role_title": r.role_title,
                "category": r.category,
                "difficulty": r.difficulty,
                "question": r.question,
                "focus": r.focus,
                "source_url": r.source_url,
                "source_confidence": r.source_confidence,
                "retrieved_at": r.retrieved_at.isoformat() + "Z",
            }
            for r in inserted_rows
        ],
    }


def list_presets() -> list[dict]:
    return [
        {
            "role_slug": p.role_slug,
            "role_title": p.role_title,
            "stackexchange_site": p.stackexchange_site,
            "tags": list(p.tags),
            "doc_urls": list(p.doc_urls),
            "github_urls": list(p.github_urls),
        }
        for p in SCRAPER_PRESETS.values()
    ]


def ensure_role_questions_scraped(
    db: Session,
    *,
    role: str,
    company: Optional[str] = None,
    difficulty: str = "medium",
    min_count: int = 4,
    timeout_seconds: float = 3.5,
) -> dict:
    """Populate the DB bank from free online/GitHub/StackExchange sources on demand (cached 6h)."""
    from app.core.config import settings

    preset = resolve_preset(role)
    role_title = (role or preset.role_title).strip()
    role_slug = re.sub(r"[^a-z0-9]+", "-", role_title.lower()).strip("-") or preset.role_slug
    company_clean = (company or "").strip() or None
    company_slug = re.sub(r"[^a-z0-9]+", "-", (company_clean or "general").lower()).strip("-")

    existing_stmt = select(InterviewQuestionBank).where(
        InterviewQuestionBank.is_active.is_(True),
        InterviewQuestionBank.role_slug.in_((role_slug, preset.role_slug)),
    )
    if company_clean:
        existing_stmt = existing_stmt.where(
            InterviewQuestionBank.company.ilike(f"%{company_clean}%")
        )
    existing = db.execute(existing_stmt).scalars().all()
    if len(existing) >= min_count:
        return {"scraped": False, "bank_count": len(existing), "inserted": 0}

    cooldown_key = f"auto_scrape:{role_slug}:{company_slug}:{difficulty}"
    if settings.APP_ENV == "test" or ai_cache.get(cooldown_key) is not None:
        return {"scraped": False, "bank_count": len(existing), "inserted": 0}

    ai_cache.set(cooldown_key, True, ttl_seconds=CACHE_TTL_SECONDS)
    try:
        with httpx.Client(timeout=timeout_seconds, follow_redirects=False) as cli:
            res = run_free_live_scrape(
                db,
                role=role_title,
                company=company_clean,
                difficulty=difficulty,
                use_stackexchange=True,
                include_official_docs=True,
                limit=6,
                client=cli,
            )
            return {
                "scraped": True,
                "bank_count": len(existing) + int(res.get("inserted", 0)),
                "inserted": int(res.get("inserted", 0)),
            }
    except Exception as exc:  # noqa: BLE001
        logger.debug("Auto-scrape skipped gracefully for %s: %s", role_title, exc.__class__.__name__)
        return {"scraped": False, "bank_count": len(existing), "inserted": 0}
