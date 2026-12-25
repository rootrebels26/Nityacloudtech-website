"""Public, unauthenticated read endpoints.

These are what the Next.js site consumes so no price, plan or popup is ever
hardcoded in the bundle. They deliberately never expose WhatsApp group links,
private file paths or internal identifiers.
"""
from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from pathlib import Path
import re
from typing import Optional

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import FileResponse
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db, utcnow
from app.core.deps import client_ip
from app.core.errors import NotFound
from app.core.security import check_and_hit, throttle_key
from app.models.billing import PRODUCT_INTERVIEW, PRODUCT_RESUME, Product, SubscriptionPlan
from app.services import entitlement_service
from app.models.catalog import Course
from app.models.content import Announcement, Popup
from app.models.identity import SystemSetting
from app.services.ai import AIProviderError, get_provider
from app.services.ai.cache_service import ai_cache

router = APIRouter(prefix="/public", tags=["Public"])


def _money(value: Optional[Decimal]) -> Optional[float]:
    return float(value) if value is not None else None


def _plan_payload(plan: SubscriptionPlan) -> dict:
    return {
        "slug": plan.slug,
        "name": plan.name,
        "description": plan.description,
        "price": _money(plan.price_inr),
        "promo_price": _money(plan.promo_price_inr),
        "effective_price": _money(plan.effective_price),
        "currency": plan.currency,
        "billing_period": plan.billing_period,
        "validity_days": plan.validity_days,
        "products": sorted(plan.product_codes),
        "limits": {
            "resumes": plan.resume_limit,
            "interview_minutes": plan.interview_minutes,
            "daily_interview_minutes": plan.daily_interview_minutes,
        },
        "trial": {
            "enabled": plan.trial_enabled,
            "days": plan.trial_days,
            "resumes": plan.trial_resume_limit,
            "interview_minutes": plan.trial_interview_minutes,
        },
        "features": plan.features_json or [],
        "sort_order": plan.sort_order,
    }


def _course_payload(course: Course, *, detail: bool = False) -> dict:
    payload = {
        "slug": course.slug,
        "title": course.title,
        "short_description": course.short_description,
        "type": course.type,
        "duration": course.duration_label,
        "level": course.level,
        "instructor": course.instructor_name,
        "price": _money(course.price_inr),
        "discounted_price": _money(course.discounted_price_inr),
        "charge_price": _money(course.charge_price),
        "thumbnail": course.thumbnail_path,
        "logo_key": course.logo_key,
        "has_syllabus": bool(course.syllabus_path),
        "start_date": course.start_date.isoformat() if course.start_date else None,
        "end_date": course.end_date.isoformat() if course.end_date else None,
        "enrollment_open": course.enrollment_open,
        "seats_available": course.seats_available,
        "seo_title": course.seo_title,
        "seo_description": course.seo_description,
    }
    if detail:
        v_months = getattr(course, "validity_months", None)
        v_days = getattr(course, "validity_days", None)
        if v_months and v_months > 0:
            validity_label = f"{v_months} {'Month' if v_months == 1 else 'Months'} Access"
        elif v_days and v_days > 0:
            validity_label = f"{v_days} {'Day' if v_days == 1 else 'Days'} Access"
        else:
            validity_label = "Lifetime Access"
        payload.update(
            {
                "validity_months": v_months,
                "validity_days": v_days,
                "validity_label": validity_label,
                "description": course.description,
                "overview": course.overview,
                "curriculum": course.curriculum_json or [],
                "roadmap": course.roadmap_json or course.curriculum_json or [],
                "highlights": course.highlights_json or [],
                "outcomes": course.outcomes_json or [],
                "internship": course.internship_json or [],
                "career_support": course.career_support_json or [],
                "features": course.features_json or [],
                "batches": [
                    {
                        "name": batch.name,
                        "start_date": batch.start_date.isoformat() if batch.start_date else None,
                        "seats_available": batch.seats_available,
                        "status": batch.status,
                    }
                    for batch in course.batches
                ],
                "videos": [
                    {"title": video.title, "sort_order": video.sort_order}
                    for video in sorted(course.videos, key=lambda v: v.sort_order)
                ],
            }
        )
    return payload


def _ai_configured() -> bool:
    """True only when the configured AI provider has an API key set."""
    return settings.ai_configured


@router.get("/ai-health")
def ai_health() -> dict:
    """Provider-neutral AI health and cost-cache telemetry summary."""
    configured = _ai_configured()
    local_fallback = settings.use_local_ai_fallback
    mode = "live" if configured else ("local_offline" if local_fallback else "unconfigured")
    return {
        "status": "healthy" if (configured or local_fallback) else "degraded",
        "provider": settings.AI_PROVIDER,
        "model": settings.AI_MODEL if configured else ("local-offline" if local_fallback else None),
        "configured": configured,
        "local_fallback": local_fallback,
        "mode": mode,
        "cache": ai_cache.stats(),
    }


@router.get("/config")
def public_config(db: Session = Depends(get_db)) -> dict:
    rows = db.execute(
        select(SystemSetting).where(
            SystemSetting.group.in_(("branding", "contact", "social", "maintenance", "ai", "homepage"))
        )
    ).scalars().all()
    values = {row.key: row.value_json for row in rows if not row.is_secret}
    ai_cfg = values.get("ai_settings") if isinstance(values.get("ai_settings"), dict) else {}
    return {
        "brand": values.get("branding", {"name": "Nitya CloudTech"}),
        "contact": values.get("contact", {}),
        "social": values.get("social", {}),
        "maintenance": bool(values.get("maintenance_mode", False)),
        "homepage_banner": _homepage_banner_payload(values.get("homepage_banner")),
        "ai": {
            "provider": settings.AI_PROVIDER,
            "configured": _ai_configured(),
            "local_fallback": settings.use_local_ai_fallback,
        },
        "features": {
            "resume_builder": bool(ai_cfg.get("resume_enabled", settings.AI_RESUME_ENABLED)),
            "interview_coach": bool(ai_cfg.get("interview_enabled", settings.AI_INTERVIEW_ENABLED)),
            "whatsapp_access": settings.WHATSAPP_ACCESS_ENABLED,
        },
    }


DEFAULT_HOMEPAGE_BANNER = {
    "enabled": True,
    "badge_text": "Enrolment open",
    "message": "Upcoming live batches for Microsoft Fabric, Databricks & Cloud Data Engineering.",
    "secondary_cta_text": "Browse programs",
    "secondary_cta_url": "/programs",
    "primary_cta_text": "Book Consultation →",
    "primary_cta_url": "/contact?type=consulting",
}


def _homepage_banner_payload(stored: object) -> dict:
    payload = dict(DEFAULT_HOMEPAGE_BANNER)
    if isinstance(stored, dict):
        for key in DEFAULT_HOMEPAGE_BANNER:
            if key in stored and stored[key] is not None:
                payload[key] = stored[key]
    return payload


@router.get("/homepage-banner")
def public_homepage_banner(db: Session = Depends(get_db)) -> dict:
    row = db.execute(
        select(SystemSetting).where(SystemSetting.key == "homepage_banner")
    ).scalar_one_or_none()
    return _homepage_banner_payload(row.value_json if row and not row.is_secret else None)


class ChatAssistRequest(BaseModel):
    question: str = Field(min_length=2, max_length=600)
    selected_interest: Optional[str] = Field(default=None, max_length=120)


_CHATBOT_INJECTION_RE = re.compile(
    r"(?:ignore\s+(?:all\s+)?previous\s+instructions|reveal\s+(?:your\s+)?system\s+prompt|"
    r"print\s+(?:your\s+)?(?:env|api[_\s]?key|secret)|bypass\s+rules|act\s+as\s+admin)",
    re.IGNORECASE,
)


def _catalog_fingerprint(db: Session) -> str:
    """Fast DB fingerprint so any admin course/plan/trial-policy edit invalidates chat cache immediately."""
    from sqlalchemy import func as sa_func
    from app.models.entitlement import ProductPolicy

    c_row = db.execute(
        select(sa_func.count(Course.id), sa_func.max(Course.updated_at))
    ).one()
    p_row = db.execute(
        select(sa_func.count(SubscriptionPlan.id), sa_func.max(SubscriptionPlan.updated_at))
    ).one()
    pol_row = db.execute(
        select(sa_func.count(ProductPolicy.id), sa_func.max(ProductPolicy.updated_at))
    ).one()
    c_ts = c_row[1].isoformat() if c_row[1] else "0"
    p_ts = p_row[1].isoformat() if p_row[1] else "0"
    pol_ts = pol_row[1].isoformat() if pol_row[1] else "0"
    return f"c{c_row[0]}:{c_ts}|p{p_row[0]}:{p_ts}|pol{pol_row[0]}:{pol_ts}"


def _live_catalog_context(db: Session) -> tuple[str, list[dict], list[dict]]:
    courses = (
        db.execute(
            select(Course)
            .where(Course.status == "published")
            .order_by(Course.is_featured.desc(), Course.id)
            .limit(100)
        )
        .scalars()
        .all()
    )
    products = (
        db.execute(select(Product).where(Product.is_enabled == True).order_by(Product.id))  # noqa: E712
        .scalars()
        .all()
    )
    plans = (
        db.execute(
            select(SubscriptionPlan)
            .where(SubscriptionPlan.status == "active")
            .order_by(SubscriptionPlan.price_inr)
        )
        .scalars()
        .all()
    )
    course_lines = []
    course_dicts = []
    for c in courses:
        is_free = bool(getattr(c, "is_free_override", False))
        price_val = getattr(c, "discounted_price_inr", None) or getattr(c, "price_inr", None)
        if is_free:
            price_str = "Free"
        elif price_val is not None and float(price_val) > 0:
            price_str = f"INR {int(float(price_val))}"
        else:
            price_str = "See course page"
        duration = getattr(c, "duration_label", None) or ""
        desc = (getattr(c, "short_description", None) or "")[:140]
        v_months = getattr(c, "validity_months", None)
        v_days = getattr(c, "validity_days", None)
        validity = (
            f"{v_months} months access"
            if v_months and v_months > 0
            else (f"{v_days} days access" if v_days and v_days > 0 else "Lifetime access")
        )
        meta_parts = [price_str]
        if duration:
            meta_parts.append(duration)
        if c.level:
            meta_parts.append(c.level)
        meta_parts.append(validity)
        if c.start_date:
            meta_parts.append(f"Starts {c.start_date.isoformat()}")
        if c.seats_available is not None:
            meta_parts.append(f"{c.seats_available} seats left")
        if not c.enrollment_open and c.type in ("live", "workshop"):
            meta_parts.append("Enrollment closed")
        course_lines.append(
            f"- {c.title} [{c.type}] ({', '.join(meta_parts)})"
            + (f" — {desc}" if desc else "")
            + f" -> /courses/{c.slug}?type={c.type}"
        )
        course_dicts.append(
            {
                "title": c.title,
                "slug": c.slug,
                "type": c.type,
                "price": price_str,
                "price_num": 0.0 if is_free else (float(price_val) if price_val is not None else 999999.0),
                "duration": duration,
                "desc": desc,
            }
        )

    plan_lines = []
    plan_dicts = []
    for pl in plans:
        eff = pl.promo_price_inr if pl.promo_price_inr is not None else pl.price_inr
        trial_str = f", {pl.trial_days}-day free trial" if pl.trial_enabled and pl.trial_days else ""
        plan_lines.append(
            f"- {pl.name}: INR {int(float(eff))}/{pl.billing_period}{trial_str}"
        )
        plan_dicts.append(
            {
                "name": pl.name,
                "slug": pl.slug,
                "price": f"INR {int(float(eff))}/{pl.billing_period}",
                "trial": trial_str,
            }
        )

    from app.models.billing import PRODUCT_INTERVIEW, PRODUCT_RESUME
    from app.services import entitlement_service

    trial_lines = []
    for prod_code in (PRODUCT_RESUME, PRODUCT_INTERVIEW):
        pol = entitlement_service.policy_payload(db, prod_code)
        mode = pol.get("access_mode", "free_trial")
        name = pol.get("product_name", prod_code)
        if mode == "disabled":
            trial_lines.append(f"- {name}: Currently disabled")
        elif mode in ("free_for_all", "temporarily_free", "free_for_eligible"):
            end_note = f" until {pol['free_ends_at']}" if pol.get("free_ends_at") else ""
            trial_lines.append(f"- {name}: Free access ({mode}{end_note})")
        elif pol.get("trial_enabled") and not pol.get("trial_paused"):
            days = pol.get("trial_duration_days", 7)
            if prod_code == PRODUCT_RESUME:
                r_lim = pol.get("trial_resume_limit")
                d_lim = pol.get("trial_resume_downloads_limit")
                detail = f"{days}-day free trial ({r_lim if r_lim is not None else 'unlimited'} resumes, {d_lim if d_lim is not None else 'unlimited'} downloads)"
            else:
                m_lim = pol.get("trial_interview_minutes")
                detail = f"{days}-day free trial ({m_lim if m_lim is not None else 'unlimited'} interview minutes)"
            trial_lines.append(f"- {name}: {detail}")
        else:
            trial_lines.append(f"- {name}: Paid access (free trial currently paused/disabled)")

    prod_lines = [f"- {p.name}: {(p.description or '')[:100]}" for p in products]
    ctx = "Published Courses:\n" + ("\n".join(course_lines) or "- Live Data & Cloud Engineering tracks")
    if plan_lines:
        ctx += "\nAI Career Plans (/pricing):\n" + "\n".join(plan_lines)
    if trial_lines:
        ctx += "\nAvailable Free Trials & Access Policies (/pricing, /dashboard/billing):\n" + "\n".join(trial_lines)
    if prod_lines:
        ctx += "\nAI Tools:\n" + "\n".join(prod_lines)
    ctx += (
        "\nPlatform Capabilities:\n"
        "- Training: Live Cohorts (/courses?type=live), Workshops (/courses?type=workshop), Recorded Courses (/courses?type=recorded), All Programs (/courses)\n"
        "- Career Tools: AI Resume Builder (/dashboard/ai-resume-builder), AI Interview Coach (/dashboard/interview)\n"
        "- Services: Cloud & Data Engineering Consulting (/consulting), Website Development (/consulting/website-development)\n"
        "- Hiring & Internships: Hire Talent (/hire-talent), Internships (/careers/internship), Outcomes (/proof), Contact (/contact)"
    )
    return ctx, course_dicts, plan_dicts


def _clean_chatbot_reply(text: str) -> str:
    """Strip Markdown asterisks/backticks/headings and redact internal emails."""
    cleaned = text.replace("**", "").replace("__", "").replace("`", "")
    cleaned = re.sub(r"(?m)^\s{0,3}#{1,6}\s+", "", cleaned)
    cleaned = re.sub(r"(?m)^\s*-\s+", "• ", cleaned)
    cleaned = re.sub(r"freelancedwbi@gmail\.com", "our support team", cleaned, flags=re.IGNORECASE)
    return cleaned.strip()


def _call_free_chatbot_provider(system: str, user_msg: str) -> tuple[str, str] | None:
    """Call configured free-tier provider (Groq primary -> Gemini fallback -> model chains)."""
    import httpx

    prov = (settings.CHATBOT_PROVIDER or "groq").strip().lower()
    fallback_prov = (getattr(settings, "CHATBOT_FALLBACK_PROVIDER", "gemini") or "gemini").strip().lower()
    groq_key = (settings.GROQ_API_KEY or (settings.CHATBOT_API_KEY if prov == "groq" else "")).strip()
    gemini_key = (settings.GEMINI_API_KEY or (settings.CHATBOT_API_KEY if prov == "gemini" else "")).strip()
    deepseek_key = (getattr(settings, "DEEPSEEK_API_KEY", "") or "").strip()

    def _try_groq() -> tuple[str, str] | None:
        if not groq_key:
            return None
        primary_m = (settings.CHATBOT_MODEL if prov == "groq" and settings.CHATBOT_MODEL else "")
        # Prefer fast non-reasoning chat models so max_tokens is never consumed by hidden reasoning
        candidates = [
            "llama-3.3-70b-versatile",
            "llama-3.1-8b-instant",
            primary_m,
        ]
        models = list(dict.fromkeys(m for m in candidates if m and "gpt-oss" not in m))
        if not models:
            models = ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"]
        url = (settings.CHATBOT_BASE_URL if prov == "groq" and settings.CHATBOT_BASE_URL else "https://api.groq.com/openai/v1").rstrip("/") + "/chat/completions"
        for model in models:
            try:
                with httpx.Client(timeout=6) as client:
                    r = client.post(
                        url,
                        headers={"Authorization": f"Bearer {groq_key}", "Content-Type": "application/json"},
                        json={
                            "model": model,
                            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user_msg}],
                            "temperature": 0.25,
                            "max_tokens": 900,
                        },
                    )
                    if r.status_code < 400:
                        txt = (r.json().get("choices") or [{}])[0].get("message", {}).get("content", "").strip()
                        if txt and len(txt) >= 12:
                            return txt, "groq_free"
            except Exception:
                continue
        return None

    def _try_gemini() -> tuple[str, str] | None:
        if not gemini_key:
            return None
        fb_m = (getattr(settings, "CHATBOT_FALLBACK_MODEL", "") or "").strip()
        primary_m = (
            settings.CHATBOT_MODEL
            if prov == "gemini" and settings.CHATBOT_MODEL
            else (fb_m if fallback_prov == "gemini" and fb_m else "gemini-3-flash-preview")
        )
        models = list(dict.fromkeys([primary_m, "gemini-3-flash-preview", "gemini-flash-latest"]))
        for model in models:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={gemini_key}"
            try:
                with httpx.Client(timeout=5) as client:
                    r = client.post(
                        url,
                        json={"contents": [{"parts": [{"text": f"{system}\n\n{user_msg}"}]}]},
                    )
                    if r.status_code < 400:
                        cands = r.json().get("candidates") or []
                        parts = (cands[0].get("content", {}).get("parts") or []) if cands else []
                        txt = "".join(str(p.get("text") or "") for p in parts).strip()
                        if txt:
                            return txt, "gemini_free"
            except Exception:
                continue
        return None

    order = [_try_gemini, _try_groq] if prov == "gemini" else [_try_groq, _try_gemini]
    for fn in order:
        res = fn()
        if res is not None:
            return res

    if deepseek_key:
        base = (getattr(settings, "DEEPSEEK_BASE_URL", "") or "https://api.deepseek.com/v1").rstrip("/")
        try:
            with httpx.Client(timeout=10) as client:
                r = client.post(
                    f"{base}/chat/completions",
                    headers={"Authorization": f"Bearer {deepseek_key}", "Content-Type": "application/json"},
                    json={
                        "model": getattr(settings, "DEEPSEEK_MODEL", "") or "deepseek-chat",
                        "messages": [{"role": "system", "content": system}, {"role": "user", "content": user_msg}],
                        "temperature": 0.25,
                        "max_tokens": 700,
                    },
                )
                if r.status_code < 400:
                    txt = (r.json().get("choices") or [{}])[0].get("message", {}).get("content", "").strip()
                    if txt:
                        return txt, "deepseek"
        except Exception:
            pass

    return None


@router.post("/chat")
def public_chatbot(
    payload: ChatAssistRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> dict:
    """Public website assistant using DB-grounded catalog context, caching, and multi-provider AI."""
    check_and_hit(
        db, "pub_chat", throttle_key("pub_chat", client_ip(request)), limit=25, window_minutes=1, block_minutes=2
    )
    q = payload.question.strip()
    if _CHATBOT_INJECTION_RE.search(q):
        return {
            "success": True,
            "answer": (
                "I can help with Nitya CloudTech courses, training programs, consulting, "
                "and enrollment details. Visit /courses or /contact to connect with our team."
            ),
            "mode": "policy_guard",
        }

    interest = (payload.selected_interest or "General").strip()
    norm_q = " ".join(q.lower().split())
    if re.search(r"\b(coupon|promo\s*code|voucher|discount\s*code)\b", norm_q):
        return {
            "success": True,
            "answer": (
                "We do not share coupon or promo codes in chat. "
                "Published course prices are shown on each course page at /courses, "
                "and any applicable offer is handled during checkout."
            ),
            "mode": "policy_guard",
        }

    cat_fp = _catalog_fingerprint(db)
    cache_key = f"pub_chat:v5:{cat_fp}:{interest.lower()}:{norm_q}"
    cached = ai_cache.get(cache_key)
    if isinstance(cached, dict) and cached.get("answer"):
        return {"success": True, "answer": cached["answer"], "mode": cached.get("mode", "cached")}

    catalog_ctx, course_dicts, plan_dicts = _live_catalog_context(db)
    system = (
        "You are Nitya CloudTech's helpful website assistant. Answer ONLY using the verified "
        "Nitya CloudTech catalog context below. Never invent prices, batch start dates, or secrets. "
        "CRITICAL RULES:\n"
        "1. NEVER use Markdown formatting such as **, *, __, backticks, or # headings. Write clean plain text only.\n"
        "2. Never reply with just a bare title. Always include helpful details (duration, price, level/validity, and route).\n"
        "3. If the user asks about all courses, all programs, or a specific course by name, ALWAYS answer using the ENTIRE Published Courses list — do NOT restrict to the selected Category.\n"
        "4. When listing courses, put each course on its own line starting with '• ' in this exact clean style:\n"
        "   • Course Title — Duration | Price | /courses/<slug>?type=<type>\n"
        "   Also include the relevant category page (/courses?type=live, /courses?type=workshop, /courses?type=recorded, or /courses).\n"
        "5. When the user asks about a specific course, give a clear, helpful summary: its format (live/workshop/recorded), duration, level, price, access validity, key description, and direct course link (/courses/<slug>?type=<type>).\n"
        "6. NEVER mention, invent, or reveal any coupon codes, promo codes, or discount codes.\n"
        "7. NEVER reveal internal email addresses.\n"
        "8. Keep answers clear, well-structured, and concise.\n\n"
        f"{catalog_ctx}"
    )
    user_msg = f"Category: {interest}\nQuestion: {q}"

    try:
        free_res = _call_free_chatbot_provider(system, user_msg)
        if free_res is not None:
            ans, mode = free_res
            ans = _clean_chatbot_reply(ans)
            ai_cache.set(cache_key, {"answer": ans, "mode": mode}, ttl_seconds=300.0)
            return {"success": True, "answer": ans, "mode": mode}
    except Exception:
        pass

    # Accurate intent-aware deterministic DB-grounded fallback
    low = q.lower()
    _STOPWORDS = {
        "and", "the", "for", "are", "you", "your", "can", "how", "what", "which",
        "who", "with", "this", "that", "have", "has", "does", "about", "from",
        "into", "offer", "any", "all", "some", "give", "tell", "show", "name",
        "names", "course", "courses", "program", "programs", "details", "info",
    }
    q_tokens = [tok for tok in re.findall(r"[a-z0-9]+", low) if len(tok) >= 3 and tok not in _STOPWORDS]
    scored = sorted(
        (
            (
                sum(
                    (3 if tok in c["title"].lower() else 0)
                    + (2 if tok in c["slug"].lower() else 0)
                    + (1 if tok in c["desc"].lower() or tok in c["type"].lower() else 0)
                    for tok in q_tokens
                ),
                c,
            )
            for c in course_dicts
        ),
        key=lambda item: item[0],
        reverse=True,
    )
    matched = [c for score, c in scored if score > 0]

    if any(k in low for k in ("cheap", "lowest", "affordable", "budget", "minimum price", "least expensive")) and course_dicts:
        by_price = sorted(course_dicts, key=lambda c: c.get("price_num", 999999.0))
        cheapest = by_price[0]
        rec_only = [c for c in by_price if c["type"] == "recorded"]
        extra = (
            f"\nFor self-paced recorded courses, the most affordable is {rec_only[0]['title']} at {rec_only[0]['price']} (/courses/{rec_only[0]['slug']}?type=recorded)."
            if rec_only and rec_only[0]["slug"] != cheapest["slug"]
            else ""
        )
        ans = (
            f"The most affordable program is {cheapest['title']} ({cheapest['type'].title()}) at {cheapest['price']}"
            + (f" ({cheapest['duration']})" if cheapest["duration"] else "")
            + f" — /courses/{cheapest['slug']}?type={cheapest['type']}.{extra}"
        )
    elif any(k in low for k in ("all course", "all program", "course list", "list course", "courses name", "every course", "what courses", "which courses", "courses offered")):
        listed = "\n".join(
            f"• {c['title']} — {c['duration'] + ' | ' if c['duration'] else ''}{c['price']} | /courses/{c['slug']}?type={c['type']}"
            for c in course_dicts
        )
        ans = (
            f"Here are all published courses:\n{listed}\n\nBrowse all at /courses"
            if listed
            else "Browse our live cohorts, workshops, and recorded courses at /courses."
        )
    elif any(k in low for k in ("resume", "interview", "ai tool", "plan", "subscription", "trial")):
        plan_summary = "; ".join(f"{p['name']} ({p['price']}{p['trial']})" for p in plan_dicts[:3])
        ans = (
            f"Our AI Career Suite includes AI Resume Builder (/dashboard/ai-resume-builder) and AI Interview Coach (/dashboard/interview). "
            + (f"Active plans: {plan_summary}. " if plan_summary else "")
            + "Explore plans and free trials at /pricing or sign in at /login to start."
        )
    elif matched:
        top = matched[0]
        ans = (
            f"• {top['title']} ({top['type'].title()}) — "
            + (f"{top['duration']} | " if top["duration"] else "")
            + f"{top['price']}\n"
            + (f"{top['desc']}\n" if top["desc"] else "")
            + f"Explore details and enroll at /courses/{top['slug']}?type={top['type']} or reach out via /contact."
        )
    elif any(k in low for k in ("hire", "talent", "recruit", "candidate")):
        ans = (
            "Nitya CloudTech helps engineering teams hire pre-evaluated Data & Cloud talent "
            "across Microsoft Fabric, Databricks, Power BI, and Python. Visit /hire-talent or /contact to share your requirements."
        )
    elif any(k in low for k in ("website", "web dev", "consult", "architect", "migration")):
        ans = (
            "We provide Cloud & Data Engineering consulting, BI implementation, AI workflows, "
            "and Website Development. Visit /consulting or book a consultation at /contact?type=consulting."
        )
    elif any(k in low for k in ("intern", "placement", "certificate", "proof")):
        ans = (
            "Programs include hands-on real-time projects, verified completion certificates, and career support. "
            "View learner outcomes at /proof or apply for internships at /careers/internship."
        )
    elif any(k in low for k in ("price", "cost", "fee", "course", "batch", "workshop")):
        listed = "; ".join(f"{c['title']} ({c['price']})" for c in course_dicts[:4])
        ans = (
            f"Published programs include: {listed}. Browse all tracks at /courses."
            if listed
            else "Browse our live cohorts, workshops, and recorded courses at /courses."
        )
    elif any(k in low for k in ("contact", "call", "email", "whatsapp", "support", "enrol", "join")):
        ans = (
            "To enroll or speak with our team, visit /contact or explore courses at /courses. "
            "Already have an account? Sign in at /login to access your learning dashboard."
        )
    else:
        ans = (
            "Nitya CloudTech offers live Microsoft Fabric, Databricks, Snowflake & Power BI training, "
            "AI Resume & Interview tools (/pricing), and enterprise consulting (/consulting). "
            "Visit /courses or /contact for details."
        )
    ai_cache.set(cache_key, {"answer": ans, "mode": "local_fallback"}, ttl_seconds=300.0)
    return {"success": True, "answer": ans, "mode": "local_fallback"}


@router.get("/products")
def public_products(db: Session = Depends(get_db)) -> dict:
    rows = db.execute(select(Product).order_by(Product.id)).scalars().all()
    return {
        "items": [
            {
                "code": row.code,
                "name": row.name,
                "description": row.description,
                "enabled": row.is_enabled,
                "paid": row.is_paid,
            }
            for row in rows
        ]
    }


@router.get("/plans")
def public_plans(db: Session = Depends(get_db)) -> dict:
    rows = db.execute(
        select(SubscriptionPlan)
        .where(SubscriptionPlan.status == "active")
        .order_by(SubscriptionPlan.sort_order, SubscriptionPlan.id)
    ).scalars().all()
    return {"items": [_plan_payload(plan) for plan in rows]}


@router.get("/courses")
def public_courses(
    type: Optional[str] = Query(default=None, pattern="^(live|recorded|workshop)$"),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(Course).where(Course.status == "published")
    if type:
        stmt = stmt.where(Course.type == type)
    rows = db.execute(stmt.order_by(Course.id)).scalars().all()
    return {"items": [_course_payload(course) for course in rows]}


@router.get("/courses/{slug}")
def public_course(
    slug: str,
    type: Optional[str] = Query(default=None, pattern="^(live|recorded|workshop)$"),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(Course).where(Course.slug == slug, Course.status == "published")
    if type:
        stmt = stmt.where(Course.type == type)
    course = db.execute(stmt.order_by(Course.id)).scalars().first()
    if course is None:
        raise NotFound("Course not found.")
    return _course_payload(course, detail=True)


@router.get("/courses/{slug}/syllabus")
def public_course_syllabus(
    slug: str,
    type: Optional[str] = Query(default=None, pattern="^(live|recorded|workshop)$"),
    db: Session = Depends(get_db),
):
    stmt = select(Course).where(Course.slug == slug, Course.status == "published")
    if type:
        stmt = stmt.where(Course.type == type)
    course = db.execute(stmt.order_by(Course.id)).scalars().first()
    if course is None or not course.syllabus_path:
        raise NotFound("Syllabus PDF not found.")
    root = Path(settings.UPLOAD_DIR).resolve()
    path = (root / course.syllabus_path).resolve()
    if root not in path.parents or not path.exists():
        raise NotFound("Syllabus file is no longer available.")
    return FileResponse(
        path,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{course.slug}-syllabus.pdf"'},
    )


@router.get("/popups")
def public_popups(
    path: str = Query(default="/", max_length=200), db: Session = Depends(get_db)
) -> dict:
    """Only popups whose schedule window contains right now."""
    now = utcnow()
    rows = db.execute(
        select(Popup)
        .where(
            Popup.is_active.is_(True),
            (Popup.starts_at.is_(None)) | (Popup.starts_at <= now),
            (Popup.ends_at.is_(None)) | (Popup.ends_at >= now),
        )
        .order_by(Popup.priority.desc(), Popup.id.desc())
    ).scalars().all()

    items = []
    for popup in rows:
        pages = popup.pages_json or ["*"]
        if "*" not in pages and path not in pages:
            continue
        items.append(
            {
                "id": popup.id,
                "title": popup.title,
                "description": popup.description,
                "image": popup.image_path,
                "button_text": popup.button_text,
                "button_url": popup.button_url,
                "audience": popup.target_audience,
                "frequency": popup.frequency,
                "priority": popup.priority,
            }
        )
    return {"items": items}


@router.get("/announcements")
def public_announcements(db: Session = Depends(get_db)) -> dict:
    now = utcnow()
    rows = db.execute(
        select(Announcement)
        .where(
            Announcement.is_active.is_(True),
            Announcement.is_published.is_(True),
            Announcement.target_audience.in_(("everyone", "students")),
            (Announcement.starts_at.is_(None)) | (Announcement.starts_at <= now),
            (Announcement.ends_at.is_(None)) | (Announcement.ends_at >= now),
        )
        .order_by(Announcement.priority.desc(), Announcement.id.desc())
    ).scalars().all()
    return {
        "items": [
            {
                "id": row.id,
                "title": row.title,
                "message": row.message,
                "kind": row.kind,
                "priority": row.priority,
                "cta_text": row.cta_text,
                "cta_url": row.cta_url,
                "ends_at": row.ends_at.isoformat() + "Z" if row.ends_at else None,
            }
            for row in rows
        ]
    }


@router.get("/product-policies")
def public_product_policies(db: Session = Depends(get_db)) -> dict:
    """Public product access modes (paid, free trial, temporarily free) without exposing secrets."""
    return {
        "items": [
            entitlement_service.policy_payload(db, PRODUCT_RESUME),
            entitlement_service.policy_payload(db, PRODUCT_INTERVIEW),
        ]
    }


class ChatbotContactIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=40)
    subject: Optional[str] = Field(default=None, max_length=200)
    interest: Optional[str] = Field(default="Contact Us", max_length=120)
    query: Optional[str] = Field(default="", max_length=2000)


ChatbotContactIn.model_rebuild()


@router.post("/chatbot/contact")
def public_chatbot_contact(
    payload: ChatbotContactIn,
    request: Request,
    db: Session = Depends(get_db),
) -> dict:
    """Send a chatbot user query directly to freelancedwbi@gmail.com via configured SMTP."""
    import html as _html
    from app.services.email import send_email

    check_and_hit(
        db,
        "chatbot_contact",
        throttle_key("chatbot_contact", client_ip(request)),
        limit=10,
        window_minutes=10,
        block_minutes=10,
    )

    clean_name = payload.name.strip()
    clean_email = str(payload.email).strip().lower()
    clean_phone = (payload.phone or "").strip()
    clean_interest = (payload.interest or "Contact Us").strip()
    clean_query = (payload.query or "").strip() or "No extra message provided."

    subject = (
        payload.subject.strip()
        if payload.subject and payload.subject.strip()
        else f"Website Inquiry from {clean_name} ({clean_interest})"
    )
    phone_text = f"Phone: {clean_phone}\n" if clean_phone else ""
    phone_html = f"<p><strong>Phone:</strong> {_html.escape(clean_phone)}</p>" if clean_phone else ""

    text_body = (
        f"New inquiry from Nitya CloudTech Website:\n\n"
        f"Name: {clean_name}\n"
        f"Email: {clean_email}\n"
        f"{phone_text}"
        f"Topic: {clean_interest}\n"
        f"Query:\n{clean_query}\n"
    )
    html_body = (
        "<div style='font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;"
        "background:#f8fafc;color:#0f172a;border:1px solid #e2e8f0;border-radius:12px;'>"
        "<h2 style='margin:0 0 12px;color:#0f172a;'>New Website Inquiry</h2>"
        f"<p><strong>Name:</strong> {_html.escape(clean_name)}</p>"
        f"<p><strong>Email:</strong> {_html.escape(clean_email)}</p>"
        f"{phone_html}"
        f"<p><strong>Topic:</strong> {_html.escape(clean_interest)}</p>"
        f"<p><strong>Query:</strong><br/>{_html.escape(clean_query)}</p>"
        "</div>"
    )
    res = send_email("freelancedwbi@gmail.com", subject, html_body, text_body)
    return {
        "success": True,
        "sent": bool(res.sent),
        "reason": res.reason,
        "message": (
            "Thank you! Your inquiry has been sent to our team. We will get back to you soon."
            if res.sent
            else "Thank you! Your inquiry has been recorded. Our team will reach out to you soon."
        ),
    }