"""Admin: popups, announcements and coupons (dynamic site content)."""
from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field
from sqlalchemy import delete, desc, func, select, update
from sqlalchemy.orm import Session

from app.api.v1.admin import _audit
from app.core.db import get_db
from app.core.deps import require_permission, require_staff
from app.core.errors import Conflict, NotFound, ValidationError
from app.models.commerce import ORDER_PAID, Order
from app.models.content import Announcement, Coupon, CouponRedemption, Popup
from app.models.identity import SystemSetting, User

router = APIRouter(prefix="/admin", tags=["Admin · Content"])


class HomepageBannerUpsert(BaseModel):
    enabled: bool = True
    badge_text: str = Field(default="Enrolment open", max_length=40)
    message: str = Field(min_length=3, max_length=280)
    secondary_cta_text: Optional[str] = Field(default="Browse programs", max_length=50)
    secondary_cta_url: Optional[str] = Field(default="/programs", max_length=255)
    primary_cta_text: Optional[str] = Field(default="Book Consultation →", max_length=50)
    primary_cta_url: Optional[str] = Field(default="/contact?type=consulting", max_length=255)


def _clean_banner_url(url: Optional[str], fallback: str) -> Optional[str]:
    if url is None or not url.strip():
        return None
    val = url.strip()
    if val.startswith("/") and not val.startswith("//"):
        return val
    if val.startswith("https://"):
        return val
    raise ValidationError("Banner CTA URLs must be a relative path (/...) or an https:// URL.")


@router.get("/homepage-banner")
def get_homepage_banner(
    admin: User = Depends(require_staff), db: Session = Depends(get_db)
) -> dict:
    from app.api.v1.public import _homepage_banner_payload

    row = db.execute(
        select(SystemSetting).where(SystemSetting.key == "homepage_banner")
    ).scalar_one_or_none()
    return _homepage_banner_payload(row.value_json if row else None)


@router.put("/homepage-banner")
def upsert_homepage_banner(
    payload: HomepageBannerUpsert,
    request: Request,
    admin: User = Depends(require_permission("popups.write")),
    db: Session = Depends(get_db),
) -> dict:
    sec_url = _clean_banner_url(payload.secondary_cta_url, "/programs")
    pri_url = _clean_banner_url(payload.primary_cta_url, "/contact?type=consulting")
    value = {
        "enabled": bool(payload.enabled),
        "badge_text": payload.badge_text.strip(),
        "message": payload.message.strip(),
        "secondary_cta_text": (payload.secondary_cta_text or "").strip() or None,
        "secondary_cta_url": sec_url,
        "primary_cta_text": (payload.primary_cta_text or "").strip() or None,
        "primary_cta_url": pri_url,
    }
    row = db.execute(
        select(SystemSetting).where(SystemSetting.key == "homepage_banner")
    ).scalar_one_or_none()
    before = row.value_json if row else None
    if row is None:
        row = SystemSetting(
            key="homepage_banner",
            group="homepage",
            value_json=value,
            is_secret=False,
            updated_by=admin.id,
        )
        db.add(row)
    else:
        row.group = "homepage"
        row.value_json = value
        row.is_secret = False
        row.updated_by = admin.id
    _audit(
        db,
        admin,
        request,
        "homepage_banner.update",
        "system_setting",
        "homepage_banner",
        before=before,
        after=value,
    )
    db.commit()
    return value


class PopupUpsert(BaseModel):
    title: Optional[str] = Field(default=None, max_length=160)
    description: Optional[str] = None
    image_path: Optional[str] = Field(default=None, max_length=255)
    button_text: Optional[str] = Field(default=None, max_length=60)
    button_url: Optional[str] = Field(default=None, max_length=500)
    target_audience: Optional[str] = Field(
        default=None, pattern="^(all|new_visitors|guests|logged_in)$"
    )
    pages: Optional[list] = None
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None
    frequency: Optional[str] = Field(
        default=None, pattern="^(once_per_session|once_per_day|always)$"
    )
    priority: Optional[int] = None
    is_active: Optional[bool] = None


def _popup_dict(popup: Popup) -> dict:
    return {
        "id": popup.id,
        "title": popup.title,
        "description": popup.description,
        "image_path": popup.image_path,
        "button_text": popup.button_text,
        "button_url": popup.button_url,
        "target_audience": popup.target_audience,
        "pages": popup.pages_json or ["*"],
        "starts_at": popup.starts_at.isoformat() + "Z" if popup.starts_at else None,
        "ends_at": popup.ends_at.isoformat() + "Z" if popup.ends_at else None,
        "frequency": popup.frequency,
        "priority": popup.priority,
        "is_active": popup.is_active,
    }


@router.get("/popups")
def list_popups(
    admin: User = Depends(require_staff), db: Session = Depends(get_db)
) -> dict:
    rows = db.execute(
        select(Popup).order_by(Popup.priority.desc(), Popup.id.desc())
    ).scalars().all()
    return {"items": [_popup_dict(p) for p in rows]}


@router.post("/popups", status_code=201)
def create_popup(
    payload: PopupUpsert,
    request: Request,
    admin: User = Depends(require_permission("popups.write")),
    db: Session = Depends(get_db),
) -> dict:
    if not payload.title:
        raise ValidationError("A popup needs a title.")
    if payload.starts_at and payload.ends_at and payload.ends_at <= payload.starts_at:
        raise ValidationError("The end date must be after the start date.")

    popup = Popup(
        title=payload.title,
        description=payload.description,
        image_path=payload.image_path,
        button_text=payload.button_text,
        button_url=payload.button_url,
        target_audience=payload.target_audience or "all",
        pages_json=payload.pages or ["*"],
        starts_at=payload.starts_at,
        ends_at=payload.ends_at,
        frequency=payload.frequency or "once_per_day",
        priority=payload.priority or 0,
        is_active=True if payload.is_active is None else payload.is_active,
    )
    db.add(popup)
    db.flush()
    _audit(db, admin, request, "popup.create", "popup", popup.id,
           after={"title": popup.title, "is_active": popup.is_active})
    db.commit()
    db.refresh(popup)
    return _popup_dict(popup)


@router.patch("/popups/{popup_id}")
def update_popup(
    popup_id: int,
    payload: PopupUpsert,
    request: Request,
    admin: User = Depends(require_permission("popups.write")),
    db: Session = Depends(get_db),
) -> dict:
    popup = db.get(Popup, popup_id)
    if popup is None:
        raise NotFound("Popup not found.")
    for field in (
        "title", "description", "image_path", "button_text", "button_url",
        "target_audience", "starts_at", "ends_at", "frequency", "priority", "is_active",
    ):
        value = getattr(payload, field, None)
        if value is not None:
            setattr(popup, field, value)
    if payload.pages is not None:
        popup.pages_json = payload.pages
    _audit(db, admin, request, "popup.update", "popup", popup.id,
           after={"title": popup.title, "is_active": popup.is_active})
    db.commit()
    db.refresh(popup)
    return _popup_dict(popup)


@router.delete("/popups/{popup_id}")
def delete_popup(
    popup_id: int,
    request: Request,
    admin: User = Depends(require_permission("popups.write")),
    db: Session = Depends(get_db),
) -> dict:
    popup = db.get(Popup, popup_id)
    if popup is None:
        raise NotFound("Popup not found.")
    db.delete(popup)
    _audit(db, admin, request, "popup.delete", "popup", popup_id)
    db.commit()
    return {"success": True}


# ------------------------------------------------------------------ announcements
class AnnouncementUpsert(BaseModel):
    title: Optional[str] = Field(default=None, max_length=160)
    message: Optional[str] = None
    kind: Optional[str] = Field(default=None, pattern="^(info|sale|launch|maintenance)$")
    target_audience: Optional[str] = Field(
        default=None, pattern="^(everyone|students|instructors|course|batch|users)$"
    )
    course_id: Optional[int] = Field(default=None, ge=1)
    batch_id: Optional[int] = Field(default=None, ge=1)
    target_user_ids: Optional[list[int]] = None
    priority: Optional[int] = None
    cta_text: Optional[str] = Field(default=None, max_length=60)
    cta_url: Optional[str] = Field(default=None, max_length=255)
    is_published: Optional[bool] = None
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None
    is_active: Optional[bool] = None


def _ann_dict(a: Announcement) -> dict:
    return {
        "id": a.id,
        "title": a.title,
        "message": a.message,
        "kind": a.kind,
        "target_audience": a.target_audience,
        "course_id": a.course_id,
        "batch_id": a.batch_id,
        "target_user_ids": a.target_user_ids_json or [],
        "priority": a.priority,
        "cta_text": a.cta_text,
        "cta_url": a.cta_url,
        "is_published": a.is_published,
        "starts_at": a.starts_at.isoformat() + "Z" if a.starts_at else None,
        "ends_at": a.ends_at.isoformat() + "Z" if a.ends_at else None,
        "is_active": a.is_active,
        "created_at": a.created_at.isoformat() + "Z",
    }


@router.get("/announcements")
def list_announcements(
    admin: User = Depends(require_staff), db: Session = Depends(get_db)
) -> dict:
    rows = db.execute(
        select(Announcement).order_by(desc(Announcement.priority), Announcement.id.desc())
    ).scalars().all()
    return {"items": [_ann_dict(a) for a in rows]}


@router.post("/announcements", status_code=201)
def create_announcement(
    payload: AnnouncementUpsert,
    request: Request,
    admin: User = Depends(require_permission("popups.write")),
    db: Session = Depends(get_db),
) -> dict:
    if not payload.title:
        raise ValidationError("An announcement needs a title.")
    if payload.starts_at and payload.ends_at and payload.ends_at <= payload.starts_at:
        raise ValidationError("Announcement end date must be after start date.")
    item = Announcement(
        title=payload.title,
        message=payload.message,
        kind=payload.kind or "info",
        target_audience=payload.target_audience or "everyone",
        course_id=payload.course_id,
        batch_id=payload.batch_id,
        target_user_ids_json=payload.target_user_ids,
        priority=payload.priority or 0,
        cta_text=payload.cta_text,
        cta_url=payload.cta_url,
        is_published=True if payload.is_published is None else payload.is_published,
        starts_at=payload.starts_at,
        ends_at=payload.ends_at,
        is_active=True if payload.is_active is None else payload.is_active,
    )
    db.add(item)
    db.flush()
    _audit(
        db,
        admin,
        request,
        "announcement.create",
        "announcement",
        item.id,
        after={"title": item.title, "audience": item.target_audience, "published": item.is_published},
    )
    db.commit()
    db.refresh(item)
    return _ann_dict(item)


@router.patch("/announcements/{announcement_id}")
def update_announcement(
    announcement_id: int,
    payload: AnnouncementUpsert,
    request: Request,
    admin: User = Depends(require_permission("popups.write")),
    db: Session = Depends(get_db),
) -> dict:
    item = db.get(Announcement, announcement_id)
    if item is None:
        raise NotFound("Announcement not found.")
    for field in (
        "title", "message", "kind", "target_audience", "course_id", "batch_id",
        "priority", "cta_text", "cta_url", "is_published", "starts_at", "ends_at", "is_active",
    ):
        val = getattr(payload, field, None)
        if val is not None:
            setattr(item, field, val)
    if payload.target_user_ids is not None:
        item.target_user_ids_json = payload.target_user_ids
    _audit(
        db,
        admin,
        request,
        "announcement.update",
        "announcement",
        item.id,
        after={"published": item.is_published, "is_active": item.is_active},
    )
    db.commit()
    db.refresh(item)
    return _ann_dict(item)


@router.delete("/announcements/{announcement_id}")
def delete_announcement(
    announcement_id: int,
    request: Request,
    admin: User = Depends(require_permission("popups.write")),
    db: Session = Depends(get_db),
) -> dict:
    item = db.get(Announcement, announcement_id)
    if item is None:
        raise NotFound("Announcement not found.")
    db.delete(item)
    _audit(db, admin, request, "announcement.delete", "announcement", announcement_id)
    db.commit()
    return {"success": True}


# ------------------------------------------------------------------ coupons
class CouponUpsert(BaseModel):
    code: Optional[str] = Field(default=None, max_length=40)
    scope: Optional[str] = Field(default=None, pattern="^(all|course|plan)$")
    course_id: Optional[int] = None
    plan_id: Optional[int] = None
    product_code: Optional[str] = Field(default=None, max_length=40)
    eligible_user_ids: Optional[list[int]] = None
    discount_type: Optional[str] = Field(default=None, pattern="^(percent|fixed)$")
    discount_value: Optional[float] = Field(default=None, ge=0)
    max_discount_inr: Optional[float] = Field(default=None, ge=0)
    min_order_inr: Optional[float] = Field(default=None, ge=0)
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None
    usage_limit: Optional[int] = Field(default=None, ge=0)
    per_user_limit: Optional[int] = Field(default=None, ge=1)
    is_active: Optional[bool] = None


def _coupon_dict(coupon: Coupon) -> dict:
    return {
        "id": coupon.id,
        "code": coupon.code,
        "scope": coupon.scope,
        "course_id": coupon.course_id,
        "plan_id": coupon.plan_id,
        "product_code": coupon.product_code,
        "eligible_user_ids": coupon.eligible_user_ids_json or [],
        "discount_type": coupon.discount_type,
        "discount_value": float(coupon.discount_value),
        "max_discount_inr": float(coupon.max_discount_inr) if coupon.max_discount_inr else None,
        "min_order_inr": float(coupon.min_order_inr) if coupon.min_order_inr else None,
        "starts_at": coupon.starts_at.isoformat() + "Z" if coupon.starts_at else None,
        "ends_at": coupon.ends_at.isoformat() + "Z" if coupon.ends_at else None,
        "usage_limit": coupon.usage_limit,
        "per_user_limit": coupon.per_user_limit,
        "used_count": coupon.used_count,
        "is_active": coupon.is_active,
    }


@router.get("/coupons")
def list_coupons(
    admin: User = Depends(require_staff), db: Session = Depends(get_db)
) -> dict:
    rows = db.execute(select(Coupon).order_by(Coupon.id.desc())).scalars().all()
    return {"items": [_coupon_dict(c) for c in rows]}


@router.post("/coupons", status_code=201)
def create_coupon(
    payload: CouponUpsert,
    request: Request,
    admin: User = Depends(require_permission("plans.write")),
    db: Session = Depends(get_db),
) -> dict:
    if not payload.code or payload.discount_value is None:
        raise ValidationError("A coupon needs a code and a discount value.")
    code = payload.code.strip().upper()
    exists = db.execute(select(Coupon).where(Coupon.code == code)).scalar_one_or_none()
    if exists is not None:
        raise Conflict("That coupon code already exists.")

    coupon = Coupon(
        code=code,
        scope=payload.scope or "all",
        course_id=payload.course_id,
        plan_id=payload.plan_id,
        product_code=payload.product_code,
        eligible_user_ids_json=payload.eligible_user_ids,
        discount_type=payload.discount_type or "percent",
        discount_value=Decimal(str(payload.discount_value)),
        max_discount_inr=Decimal(str(payload.max_discount_inr))
        if payload.max_discount_inr is not None
        else None,
        min_order_inr=Decimal(str(payload.min_order_inr))
        if payload.min_order_inr is not None
        else None,
        starts_at=payload.starts_at,
        ends_at=payload.ends_at,
        usage_limit=payload.usage_limit,
        per_user_limit=payload.per_user_limit or 1,
        is_active=True if payload.is_active is None else payload.is_active,
    )
    db.add(coupon)
    db.flush()
    _audit(db, admin, request, "coupon.create", "coupon", coupon.id,
           after={"code": coupon.code, "value": float(coupon.discount_value)})
    db.commit()
    return _coupon_dict(coupon)


@router.patch("/coupons/{coupon_id}")
def update_coupon(
    coupon_id: int,
    payload: CouponUpsert,
    request: Request,
    admin: User = Depends(require_permission("plans.write")),
    db: Session = Depends(get_db),
) -> dict:
    coupon = db.get(Coupon, coupon_id)
    if coupon is None:
        raise NotFound("Coupon not found.")
    if payload.scope is not None:
        coupon.scope = payload.scope
    if payload.course_id is not None:
        coupon.course_id = payload.course_id
    if payload.plan_id is not None:
        coupon.plan_id = payload.plan_id
    if payload.product_code is not None:
        coupon.product_code = payload.product_code
    if payload.eligible_user_ids is not None:
        coupon.eligible_user_ids_json = payload.eligible_user_ids
    if payload.discount_type is not None:
        coupon.discount_type = payload.discount_type
    if payload.discount_value is not None:
        coupon.discount_value = Decimal(str(payload.discount_value))
    if payload.max_discount_inr is not None:
        coupon.max_discount_inr = Decimal(str(payload.max_discount_inr))
    if payload.min_order_inr is not None:
        coupon.min_order_inr = Decimal(str(payload.min_order_inr))
    if payload.starts_at is not None:
        coupon.starts_at = payload.starts_at
    if payload.per_user_limit is not None:
        coupon.per_user_limit = payload.per_user_limit
    if payload.usage_limit is not None:
        coupon.usage_limit = payload.usage_limit
    if payload.ends_at is not None:
        coupon.ends_at = payload.ends_at
    if payload.is_active is not None:
        coupon.is_active = payload.is_active
    _audit(db, admin, request, "coupon.update", "coupon", coupon.id)
    db.commit()
    return _coupon_dict(coupon)


@router.get("/coupons/{coupon_id}/analytics")
def coupon_analytics(
    coupon_id: int,
    admin: User = Depends(require_staff),
    db: Session = Depends(get_db),
) -> dict:
    coupon = db.get(Coupon, coupon_id)
    if coupon is None:
        raise NotFound("Coupon not found.")
    orders = db.execute(
        select(Order).where(Order.coupon_id == coupon.id).order_by(desc(Order.created_at)).limit(100)
    ).scalars().all()
    paid_orders = [o for o in orders if o.status == ORDER_PAID]
    return {
        "coupon": _coupon_dict(coupon),
        "metrics": {
            "total_redemptions": coupon.used_count,
            "paid_orders": len(paid_orders),
            "discount_impact_inr": round(sum(float(o.discount_inr) for o in paid_orders), 2),
            "revenue_generated_inr": round(sum(float(o.total_inr) for o in paid_orders), 2),
        },
        "redemptions": [
            {
                "order_ref": o.order_ref,
                "status": o.status,
                "subtotal_inr": float(o.subtotal_inr),
                "discount_inr": float(o.discount_inr),
                "total_inr": float(o.total_inr),
                "created_at": o.created_at.isoformat() + "Z",
            }
            for o in orders
        ],
    }


@router.delete("/coupons/{coupon_id}")
def delete_coupon(
    coupon_id: int,
    request: Request,
    admin: User = Depends(require_permission("plans.write")),
    db: Session = Depends(get_db),
) -> dict:
    """Permanently delete a coupon while preserving historical orders."""
    coupon = db.get(Coupon, coupon_id)
    if coupon is None:
        raise NotFound("Coupon not found.")
    code = coupon.code
    db.execute(update(Order).where(Order.coupon_id == coupon.id).values(coupon_id=None))
    db.execute(delete(CouponRedemption).where(CouponRedemption.coupon_id == coupon.id))
    db.delete(coupon)
    _audit(db, admin, request, "coupon.delete", "coupon", coupon_id, after={"code": code})
    db.commit()
    return {"success": True, "id": coupon_id}