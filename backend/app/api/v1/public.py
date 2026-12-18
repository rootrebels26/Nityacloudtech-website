"""Public, unauthenticated read endpoints.

These are what the Next.js site consumes so no price, plan or popup is ever
hardcoded in the bundle. They deliberately never expose WhatsApp group links,
private file paths or internal identifiers.
"""
from __future__ import annotations

from datetime import datetime
from decimal import Decimal
import re
from typing import Optional

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field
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
        "start_date": course.start_date.isoformat() if course.start_date else None,
        "end_date": course.end_date.isoformat() if course.end_date else None,
        "enrollment_open": course.enrollment_open,
        "seats_available": course.seats_available,
        "seo_title": course.seo_title,
        "seo_description": course.seo_description,
    }
    if detail:
        payload.update(
            {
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


def _live_catalog_context(db: Session) -> tuple[str, list[dict]]:
    courses = (
        db.execute(
            select(Course)
            .where(Course.status == "published")
            .order_by(Course.id)
            .limit(12)
        )
        .scalars()
        .all()
    )
    products = db.execute(select(Product).where(Product.is_enabled == True).order_by(Product.id)).scalars().all()  # noqa: E712
    course_lines = []
    course_dicts = []
    for c in courses:
        price_val = getattr(c, "price_inr", None)
        if price_val is None:
            price_val = getattr(c, "price", None)
        price_str = (
            f"INR {int(float(price_val))}"
            if price_val is not None and float(price_val) > 0
            else "See course page"
        )
        duration = getattr(c, "duration_label", None) or getattr(c, "duration", None) or ""
        course_lines.append(f"- {c.title} ({price_str}{', ' + duration if duration else ''})")
        course_dicts.append({"title": c.title, "slug": c.slug, "price": price_str, "duration": duration})
    prod_lines = [f"- {p.name}: {(p.description or '')[:100]}" for p in products]
    ctx = "Published Courses:\n" + ("\n".join(course_lines) or "- Live Data & Cloud Engineering tracks")
    if prod_lines:
        ctx += "\nProducts:\n" + "\n".join(prod_lines)
    return ctx, course_dicts


def _call_free_chatbot_provider(system: str, user_msg: str) -> tuple[str, str] | None:
    """Call free-tier Gemini or Groq chatbot provider if separately configured."""
    import httpx

    prov = (settings.CHATBOT_PROVIDER or "").strip().lower()
    groq_key = (settings.GROQ_API_KEY or (settings.CHATBOT_API_KEY if prov == "groq" else "")).strip()
    gemini_key = (settings.GEMINI_API_KEY or (settings.CHATBOT_API_KEY if prov == "gemini" else "")).strip()

    if (prov == "groq" or (not prov and groq_key)) and groq_key:
        model = settings.CHATBOT_MODEL or "llama-3.1-8b-instant"
        url = (settings.CHATBOT_BASE_URL or "https://api.groq.com/openai/v1").rstrip("/") + "/chat/completions"
        with httpx.Client(timeout=12) as client:
            r = client.post(
                url,
                headers={"Authorization": f"Bearer {groq_key}", "Content-Type": "application/json"},
                json={
                    "model": model,
                    "messages": [{"role": "system", "content": system}, {"role": "user", "content": user_msg}],
                    "temperature": 0.3,
                    "max_tokens": 260,
                },
            )
            if r.status_code < 400:
                txt = (r.json().get("choices") or [{}])[0].get("message", {}).get("content", "").strip()
                if txt:
                    return txt, "groq_free"

    if (prov == "gemini" or (not prov and gemini_key)) and gemini_key:
        model = settings.CHATBOT_MODEL or "gemini-2.0-flash"
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={gemini_key}"
        with httpx.Client(timeout=12) as client:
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

    return None


@router.post("/chat")
def public_chatbot(
    payload: ChatAssistRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> dict:
    """Public website assistant using DB-grounded catalog context and free-tier provider separation."""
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

    catalog_ctx, course_dicts = _live_catalog_context(db)
    system = (
        "You are Nitya CloudTech's concise website assistant. Answer ONLY using the verified "
        "Nitya CloudTech catalog context below. Never invent prices, batch start dates, or secrets. "
        "Keep answers short (2-4 sentences). If custom quotes or batch schedules are asked, direct "
        "the visitor to /courses or /contact.\n\n"
        f"{catalog_ctx}"
    )
    user_msg = f"Category: {payload.selected_interest or 'General'}\nQuestion: {q}"

    try:
        free_res = _call_free_chatbot_provider(system, user_msg)
        if free_res is not None:
            ans, mode = free_res
            return {"success": True, "answer": ans, "mode": mode}
    except Exception:
        pass

    # Deterministic DB-grounded fallback (zero paid Gemma token spend for public traffic)
    low = q.lower()
    q_tokens = [tok for tok in re.findall(r"[a-z0-9]+", low) if len(tok) > 3]
    scored = sorted(
        (
            (sum(1 for tok in q_tokens if tok in c["title"].lower()), c)
            for c in course_dicts
        ),
        key=lambda item: item[0],
        reverse=True,
    )
    matched = [c for score, c in scored if score > 0]
    if matched:
        top = matched[0]
        ans = (
            f"{top['title']} ({top['price']}"
            + (f", {top['duration']}" if top["duration"] else "")
            + f"). Visit /courses/{top['slug']} or /contact for upcoming schedule and enrollment."
        )
    elif "price" in low or "cost" in low or "fee" in low or "course" in low:
        listed = "; ".join(f"{c['title']} ({c['price']})" for c in course_dicts[:4])
        ans = (
            f"Currently published courses: {listed}." if listed else
            "Nitya CloudTech offers live Microsoft Fabric, Data Engineering, and Power BI programs. Visit /courses for details."
        )
    elif "intern" in low or "training" in low or "consult" in low:
        ans = (
            "Nitya CloudTech offers instructor-led training, internships, enterprise consulting, "
            "and talent solutions. Visit /contact or /consulting to connect with our team."
        )
    else:
        ans = (
            "Nitya CloudTech offers live Data Engineering, Microsoft Fabric, Power BI / Analytics, "
            "and enterprise training. Visit /courses or /contact for program details."
        )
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