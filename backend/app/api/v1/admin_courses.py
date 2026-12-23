"""Course CMS (admin) and entitled material downloads."""
from __future__ import annotations

import re
import uuid
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.admin import _audit
from app.core.config import settings
from app.core.db import get_db, utcnow
from app.core.deps import (
    get_current_user,
    get_optional_user,
    is_platform_admin,
    require_course_manager,
    require_permission,
    require_staff,
)
from app.core.errors import Forbidden, NotFound, ValidationError
from app.models.catalog import Course, CourseBatch, CourseCategory, CourseMaterial, CourseSyllabusItem
from app.models.commerce import Enrollment
from app.models.identity import User
from app.models.room import (
    AUTHOR_ADMIN,
    RESOURCE_TYPES,
    ClassResource,
    CourseClass,
    CourseMessage,
)
from app.services import batch_access
from app.services.course_access import class_payload, find_class, set_drive_link
from app.services.course_resources import (
    SHARING_NOTE,
    is_known_type,
    normalize_url,
    resource_payload,
    store_url,
)

router = APIRouter(prefix="/admin/courses", tags=["Admin · Courses"])
public_router = APIRouter(prefix="/courses", tags=["Courses"])

ALLOWED_UPLOADS = {
    ".pdf": (b"%PDF-",),
    ".png": (b"\x89PNG\r\n\x1a\n",),
    ".jpg": (b"\xff\xd8\xff",),
    ".jpeg": (b"\xff\xd8\xff",),
    ".webp": (b"RIFF",),
}
UNSAFE_NAME = re.compile(r"[^a-zA-Z0-9._-]+")


def upload_root() -> Path:
    root = Path(settings.UPLOAD_DIR).resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root


def _manageable(db: Session, user: User, course_id: int) -> Course:
    """Admins reach every course; instructors only courses or batches they own."""
    course = db.get(Course, course_id)
    if course is None:
        raise NotFound("Course not found.")
    if not batch_access.can_manage_course(db, user, course):
        raise Forbidden("This course belongs to another instructor.")
    return course


class CourseUpsert(BaseModel):
    slug: Optional[str] = Field(default=None, max_length=80)
    title: Optional[str] = Field(default=None, max_length=180)
    short_description: Optional[str] = Field(default=None, max_length=300)
    description: Optional[str] = None
    type: Optional[str] = Field(default=None, pattern="^(live|recorded|workshop)$")
    category_id: Optional[int] = Field(default=None, ge=1)
    instructor_name: Optional[str] = Field(default=None, max_length=120)
    instructor_user_id: Optional[int] = Field(default=None, ge=1)
    duration_label: Optional[str] = Field(default=None, max_length=60)
    validity_days: Optional[int] = Field(default=None, ge=0, le=3650)
    validity_months: Optional[int] = Field(default=None, ge=0, le=120)
    level: Optional[str] = Field(default=None, max_length=60)
    price_inr: Optional[float] = Field(default=None, ge=0)
    discounted_price_inr: Optional[float] = Field(default=None, ge=0)
    sale_starts_at: Optional[datetime] = None
    sale_ends_at: Optional[datetime] = None
    overview: Optional[str] = None
    prerequisites: Optional[str] = None
    learning_objectives: Optional[List] = None
    tags: Optional[List[str]] = None
    is_featured: Optional[bool] = None
    visibility: Optional[str] = Field(default=None, pattern="^(public|unlisted|enrolled_only)$")
    thumbnail_path: Optional[str] = Field(default=None, max_length=255)
    logo_key: Optional[str] = Field(default=None, max_length=60)
    whatsapp_link: Optional[str] = Field(default=None, max_length=255)
    batch_whatsapp_link: Optional[str] = Field(default=None, max_length=255)
    zoom_meeting_link: Optional[str] = Field(default=None, max_length=255)
    # Google Drive folder holding the recordings (encrypted at rest)
    recording_drive_link: Optional[str] = Field(default=None, max_length=500)
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    enrollment_open: Optional[bool] = None
    seats_total: Optional[int] = Field(default=None, ge=0)
    seats_available: Optional[int] = Field(default=None, ge=0)
    status: Optional[str] = Field(default=None, pattern="^(draft|published|archived)$")
    seo_title: Optional[str] = Field(default=None, max_length=255)
    seo_description: Optional[str] = Field(default=None, max_length=255)
    curriculum: Optional[List] = None
    roadmap: Optional[List] = None
    highlights: Optional[List] = None
    outcomes: Optional[List] = None
    internship: Optional[List] = None
    career_support: Optional[List] = None
    features: Optional[List] = None


class CategoryUpsert(BaseModel):
    slug: Optional[str] = Field(default=None, min_length=2, max_length=60)
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    sort_order: Optional[int] = None
    is_active: Optional[bool] = None


class SyllabusItemUpsert(BaseModel):
    batch_id: Optional[int] = Field(default=None, ge=1)
    module_title: Optional[str] = Field(default=None, min_length=1, max_length=160)
    lesson_title: Optional[str] = Field(default=None, max_length=180)
    topic_title: Optional[str] = Field(default=None, max_length=200)
    description: Optional[str] = Field(default=None, max_length=4000)
    sort_order: Optional[int] = Field(default=None, ge=0)
    is_visible: Optional[bool] = None


class SyllabusReorderIn(BaseModel):
    item_ids: List[int] = Field(min_length=1, max_length=500)


def course_dict(course: Course, include_private: bool = False) -> dict:
    payload = {
        "id": course.id,
        "slug": course.slug,
        "title": course.title,
        "type": "recorded" if course.type == "self_paced" else course.type,
        "short_description": course.short_description,
        "duration": course.duration_label,
        "validity_days": course.validity_days,
        "validity_months": getattr(course, "validity_months", None),
        "level": course.level,
        "instructor": course.instructor_name,
        "price_inr": float(course.price_inr),
        "discounted_price_inr": float(course.discounted_price_inr)
        if course.discounted_price_inr is not None
        else None,
        "is_free_override": bool(getattr(course, "is_free_override", False)),
        "charge_price": float(course.charge_price),
        "thumbnail_path": course.thumbnail_path,
        "logo_key": course.logo_key,
        "start_date": course.start_date.isoformat() if course.start_date else None,
        "end_date": course.end_date.isoformat() if course.end_date else None,
        "enrollment_open": course.enrollment_open,
        "seats_total": course.seats_total,
        "seats_available": course.seats_available,
        "status": course.status or "published",
        "category_id": course.category_id,
        "is_featured": bool(course.is_featured),
        "visibility": course.visibility or "public",
        "tags": course.tags_json or [],
        "seo_title": course.seo_title,
        "seo_description": course.seo_description,
        "materials": [
            {
                "id": m.id,
                "title": m.title,
                "kind": m.kind,
                "description": m.description,
                "external_url": m.external_url,
                "has_file": bool(m.storage_path),
                "download_url": (
                    f"/api/user/proxy/courses/{course.slug}/materials/{m.id}"
                    if m.storage_path
                    else None
                ),
                "is_pinned": bool(m.is_pinned),
                "is_public": m.is_public,
                "sharing_note": SHARING_NOTE if m.external_url else None,
            }
            for m in sorted(course.materials, key=lambda x: (not bool(x.is_pinned), x.sort_order, x.id))
        ],
    }
    if include_private:
        payload.update(
            {
                "description": course.description,
                "overview": course.overview,
                "prerequisites": course.prerequisites,
                "learning_objectives": course.learning_objectives_json or [],
                "sale_starts_at": course.sale_starts_at.isoformat() + "Z" if course.sale_starts_at else None,
                "sale_ends_at": course.sale_ends_at.isoformat() + "Z" if course.sale_ends_at else None,
                "curriculum": course.curriculum_json or [],
                "roadmap": course.roadmap_json or course.curriculum_json or [],
                "highlights": course.highlights_json or [],
                "outcomes": course.outcomes_json or [],
                "internship": course.internship_json or [],
                "career_support": course.career_support_json or [],
                "features": course.features_json or [],
                "whatsapp_link": course.whatsapp_link,
                "batch_whatsapp_link": course.batch_whatsapp_link,
                "zoom_meeting_link": course.zoom_meeting_link,
                "syllabus_path": course.syllabus_path,
                "instructor_user_id": course.instructor_user_id,
            }
        )
    return payload


@router.get("/batches")
def list_batches_for_admin(
    admin: User = Depends(require_course_manager), db: Session = Depends(get_db)
) -> dict:
    """List batches visible to the current admin or instructor for dropdown filters."""
    stmt = select(CourseBatch).order_by(CourseBatch.course_id, CourseBatch.id)
    if not is_platform_admin(admin):
        stmt = stmt.where(CourseBatch.instructor_user_id == admin.id)
    rows = db.execute(stmt).scalars().all()
    return {
        "items": [
            {
                "id": b.id,
                "course_id": b.course_id,
                "name": b.name,
            }
            for b in rows
        ]
    }


@router.get("/categories")
def list_categories(
    admin: User = Depends(require_course_manager), db: Session = Depends(get_db)
) -> dict:
    rows = db.execute(
        select(CourseCategory).order_by(CourseCategory.sort_order, CourseCategory.name)
    ).scalars().all()
    return {
        "items": [
            {
                "id": c.id,
                "slug": c.slug,
                "name": c.name,
                "sort_order": c.sort_order,
                "is_active": c.is_active,
            }
            for c in rows
        ]
    }


@router.post("/categories", status_code=201)
def create_category(
    payload: CategoryUpsert,
    request: Request,
    admin: User = Depends(require_permission("courses.write")),
    db: Session = Depends(get_db),
) -> dict:
    if not payload.slug or not payload.name:
        raise ValidationError("Category needs a slug and name.")
    slug = payload.slug.strip().lower()
    if db.execute(select(CourseCategory).where(CourseCategory.slug == slug)).scalar_one_or_none():
        raise ValidationError("Category slug already exists.")
    cat = CourseCategory(
        slug=slug,
        name=payload.name.strip(),
        sort_order=payload.sort_order or 0,
        is_active=True if payload.is_active is None else payload.is_active,
    )
    db.add(cat)
    db.flush()
    _audit(db, admin, request, "category.create", "course_category", cat.id, after={"slug": cat.slug})
    db.commit()
    db.refresh(cat)
    return {"id": cat.id, "slug": cat.slug, "name": cat.name, "is_active": cat.is_active}


@router.patch("/categories/{cat_id}")
def update_category(
    cat_id: int,
    payload: CategoryUpsert,
    request: Request,
    admin: User = Depends(require_permission("courses.write")),
    db: Session = Depends(get_db),
) -> dict:
    cat = db.get(CourseCategory, cat_id)
    if cat is None:
        raise NotFound("Category not found.")
    if payload.name is not None:
        cat.name = payload.name.strip()
    if payload.sort_order is not None:
        cat.sort_order = payload.sort_order
    if payload.is_active is not None:
        cat.is_active = payload.is_active
    _audit(db, admin, request, "category.update", "course_category", cat.id)
    db.commit()
    return {"id": cat.id, "slug": cat.slug, "name": cat.name, "is_active": cat.is_active}


@router.get("")
def list_courses(
    admin: User = Depends(require_course_manager), db: Session = Depends(get_db)
) -> dict:
    stmt = select(Course).order_by(Course.type, Course.title)
    if not is_platform_admin(admin):
        cids = batch_access.instructor_course_ids(db, admin.id)
        if not cids:
            return {"items": []}
        stmt = stmt.where(Course.id.in_(cids))
    rows = db.execute(stmt).scalars().all()
    course_ids = [c.id for c in rows]
    counts: dict[int, int] = {}
    if course_ids:
        from sqlalchemy import func as sa_func
        for cid, cnt in db.execute(
            select(Enrollment.course_id, sa_func.count(sa_func.distinct(Enrollment.user_id)))
            .where(Enrollment.course_id.in_(course_ids), Enrollment.status == "active")
            .group_by(Enrollment.course_id)
        ).all():
            counts[int(cid)] = int(cnt or 0)
    items = []
    for c in rows:
        item = course_dict(c, include_private=True)
        item["enrolled_students"] = counts.get(c.id, 0)
        items.append(item)
    return {"items": items}


@router.post("", status_code=201)
def create_course(
    payload: CourseUpsert,
    request: Request,
    admin: User = Depends(require_permission("courses.write")),
    db: Session = Depends(get_db),
) -> dict:
    if not payload.slug or not payload.title:
        raise ValidationError("A course needs a slug and a title.")
    clean_slug = re.sub(r"[^a-z0-9-]+", "-", payload.slug.strip().lower()).strip("-")
    if not clean_slug:
        raise ValidationError("Course slug must contain letters or numbers.")
    course_type = payload.type or "recorded"
    exists = db.execute(
        select(Course).where(Course.slug == clean_slug, Course.type == course_type)
    ).scalar_one_or_none()
    if exists is not None:
        raise ValidationError("A course with that slug and type already exists.")

    owner_id = admin.id
    if is_platform_admin(admin) and payload.instructor_user_id is not None:
        owner = db.get(User, payload.instructor_user_id)
        if owner is None or owner.deleted_at is not None:
            raise ValidationError("Assigned instructor account not found.")
        owner_id = owner.id

    course = Course(
        slug=clean_slug,
        title=payload.title,
        type=course_type,
        category_id=payload.category_id,
        instructor_user_id=owner_id,
        short_description=payload.short_description,
        description=payload.description,
        instructor_name=payload.instructor_name,
        duration_label=payload.duration_label,
        validity_days=(
            payload.validity_days
            if payload.validity_days is not None and payload.validity_days > 0
            else None
        ),
        validity_months=(
            payload.validity_months
            if payload.validity_months is not None and payload.validity_months > 0
            else None
        ),
        level=payload.level,
        price_inr=Decimal(str(payload.price_inr or 0)),
        discounted_price_inr=Decimal(str(payload.discounted_price_inr))
        if payload.discounted_price_inr is not None
        else None,
        sale_starts_at=payload.sale_starts_at,
        sale_ends_at=payload.sale_ends_at,
        overview=payload.overview,
        prerequisites=payload.prerequisites,
        learning_objectives_json=payload.learning_objectives,
        tags_json=payload.tags,
        is_featured=bool(payload.is_featured),
        visibility=payload.visibility or "public",
        thumbnail_path=payload.thumbnail_path,
        logo_key=payload.logo_key,
        whatsapp_link=payload.whatsapp_link,
        batch_whatsapp_link=payload.batch_whatsapp_link,
        zoom_meeting_link=payload.zoom_meeting_link,
        start_date=payload.start_date,
        end_date=payload.end_date,
        enrollment_open=True if payload.enrollment_open is None else payload.enrollment_open,
        seats_total=payload.seats_total,
        seats_available=payload.seats_available,
        status=payload.status or "draft",
        seo_title=payload.seo_title,
        seo_description=payload.seo_description,
        curriculum_json=payload.curriculum,
        roadmap_json=payload.roadmap,
        highlights_json=payload.highlights,
        outcomes_json=payload.outcomes,
        internship_json=payload.internship,
        career_support_json=payload.career_support,
        features_json=payload.features,
    )
    db.add(course)
    db.flush()
    _audit(
        db, admin, request, "course.create", "course", course.id,
        after={"slug": course.slug, "title": course.title, "type": course.type},
    )
    db.commit()
    db.refresh(course)
    return course_dict(course, include_private=True)


@router.patch("/{course_id}")
def update_course(
    course_id: int,
    payload: CourseUpsert,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    course = _manageable(db, admin, course_id)
    if course is None:
        raise NotFound("Course not found.")
    before = {"title": course.title, "price": float(course.price_inr), "status": course.status}

    if payload.type is not None and payload.type != course.type:
        has_active = db.execute(
            select(Enrollment.id)
            .where(Enrollment.course_id == course.id, Enrollment.status == "active")
            .limit(1)
        ).scalar_one_or_none()
        if has_active is not None:
            raise ValidationError("Cannot change course type while active enrollments exist.")

    nullable_simple = {
        "short_description", "description", "category_id", "instructor_name",
        "duration_label", "level", "overview", "prerequisites",
        "thumbnail_path", "logo_key", "whatsapp_link", "batch_whatsapp_link", "zoom_meeting_link",
        "start_date", "end_date", "sale_starts_at", "sale_ends_at",
        "seats_total", "seats_available", "seo_title", "seo_description",
    }
    simple = (
        "slug", "title", "short_description", "description", "type", "category_id",
        "instructor_name", "duration_label", "level", "overview", "prerequisites",
        "thumbnail_path", "logo_key", "whatsapp_link", "batch_whatsapp_link", "zoom_meeting_link",
        "start_date", "end_date", "sale_starts_at", "sale_ends_at",
        "enrollment_open", "seats_total", "seats_available", "status",
        "is_featured", "visibility", "seo_title", "seo_description",
    )
    for field in simple:
        value = getattr(payload, field, None)
        if value is not None:
            setattr(course, field, value)
        elif field in nullable_simple and field in payload.model_fields_set:
            setattr(course, field, None)
    if payload.price_inr is not None:
        course.price_inr = Decimal(str(payload.price_inr))
    if "discounted_price_inr" in payload.model_fields_set:
        if payload.discounted_price_inr is None or payload.discounted_price_inr <= 0:
            course.discounted_price_inr = None
        else:
            course.discounted_price_inr = Decimal(str(payload.discounted_price_inr))
    if (
        course.discounted_price_inr is not None
        and course.price_inr is not None
        and course.discounted_price_inr > course.price_inr
    ):
        raise ValidationError("Discounted price cannot exceed standard price.")
    if payload.validity_days is not None:
        course.validity_days = payload.validity_days if payload.validity_days > 0 else None
    if payload.validity_months is not None:
        course.validity_months = payload.validity_months if payload.validity_months > 0 else None
    if payload.curriculum is not None:
        course.curriculum_json = payload.curriculum
    if payload.roadmap is not None:
        course.roadmap_json = payload.roadmap
    if payload.highlights is not None:
        course.highlights_json = payload.highlights
    if payload.outcomes is not None:
        course.outcomes_json = payload.outcomes
    if payload.internship is not None:
        course.internship_json = payload.internship
    if payload.career_support is not None:
        course.career_support_json = payload.career_support
    if payload.features is not None:
        course.features_json = payload.features
    if payload.learning_objectives is not None:
        course.learning_objectives_json = payload.learning_objectives
    if payload.tags is not None:
        course.tags_json = payload.tags
    if payload.recording_drive_link is not None:
        set_drive_link(course, payload.recording_drive_link.strip() or None)
    if is_platform_admin(admin) and payload.instructor_user_id is not None:
        owner = db.get(User, payload.instructor_user_id)
        if owner is None or owner.deleted_at is not None:
            raise ValidationError("Assigned instructor account not found.")
        changed_owner = course.instructor_user_id != owner.id
        course.instructor_user_id = owner.id
        if payload.instructor_name:
            course.instructor_name = payload.instructor_name
        elif changed_owner or not course.instructor_name:
            course.instructor_name = owner.full_name

    _audit(
        db, admin, request, "course.update", "course", course.id, before=before,
        after={"title": course.title, "price": float(course.price_inr), "status": course.status},
    )
    db.commit()
    db.refresh(course)
    return course_dict(course, include_private=True)


@router.post("/{course_id}/archive")
def archive_course(
    course_id: int,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    course = _manageable(db, admin, course_id)
    if course is None:
        raise NotFound("Course not found.")
    course.status = "archived"
    _audit(db, admin, request, "course.archive", "course", course.id)
    db.commit()
    return {"success": True, "id": course.id, "status": course.status}


@router.delete("/{course_id}")
def delete_course(
    course_id: int,
    request: Request,
    admin: User = Depends(require_permission("courses.write")),
    db: Session = Depends(get_db),
) -> dict:
    course = db.get(Course, course_id)
    if course is None:
        raise NotFound("Course not found.")
    has_enrollments = db.execute(
        select(Enrollment.id).where(Enrollment.course_id == course.id).limit(1)
    ).scalar_one_or_none()
    if has_enrollments is not None:
        raise ValidationError(
            "This course has existing enrollments. Archive it instead of deleting."
        )
    _audit(
        db,
        admin,
        request,
        "course.delete",
        "course",
        course.id,
        before={"slug": course.slug, "title": course.title},
    )
    db.delete(course)
    db.commit()
    return {"success": True, "deleted_id": course_id}


@router.post("/{course_id}/make-free")
def make_course_free(
    course_id: int,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    """Non-destructively make a course free while preserving configured paid pricing."""
    course = _manageable(db, admin, course_id)
    before = {
        "price_inr": float(course.price_inr),
        "discounted_price_inr": float(course.discounted_price_inr)
        if course.discounted_price_inr is not None
        else None,
        "is_free_override": bool(course.is_free_override),
        "charge_price": float(course.charge_price),
    }
    course.is_free_override = True
    _audit(
        db,
        admin,
        request,
        "course.make_free",
        "course",
        course.id,
        before=before,
        after={
            "price_inr": float(course.price_inr),
            "discounted_price_inr": float(course.discounted_price_inr)
            if course.discounted_price_inr is not None
            else None,
            "is_free_override": True,
            "charge_price": 0.0,
        },
    )
    db.commit()
    db.refresh(course)
    return course_dict(course, include_private=True)


@router.post("/{course_id}/restore-price")
def restore_course_price(
    course_id: int,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    """Disable free override so the course's preserved paid price takes effect again."""
    course = _manageable(db, admin, course_id)
    before = {
        "is_free_override": bool(course.is_free_override),
        "charge_price": float(course.charge_price),
    }
    course.is_free_override = False
    _audit(
        db,
        admin,
        request,
        "course.restore_price",
        "course",
        course.id,
        before=before,
        after={
            "price_inr": float(course.price_inr),
            "discounted_price_inr": float(course.discounted_price_inr)
            if course.discounted_price_inr is not None
            else None,
            "is_free_override": False,
            "charge_price": float(course.charge_price),
        },
    )
    db.commit()
    db.refresh(course)
    return course_dict(course, include_private=True)


# ------------------------------------------------------------------ uploads
def _validate_upload(filename: str, content: bytes) -> str:
    suffix = Path(filename or "").suffix.lower()
    if suffix not in ALLOWED_UPLOADS:
        raise ValidationError(
            "Only PDF, PNG, JPG and WebP files are allowed.",
            details={"allowed": sorted(ALLOWED_UPLOADS)},
        )
    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    if not content:
        raise ValidationError("The uploaded file is empty.")
    if len(content) > max_bytes:
        raise ValidationError(f"File exceeds the {settings.MAX_UPLOAD_MB} MB limit.")
    if not any(content.startswith(sig) for sig in ALLOWED_UPLOADS[suffix]):
        raise ValidationError("The file content does not match its extension.")
    return suffix


@router.post("/{course_id}/syllabus", status_code=201)
def upload_syllabus_pdf(
    course_id: int,
    request: Request,
    file: UploadFile = File(...),
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    course = _manageable(db, admin, course_id)
    content = file.file.read()
    suffix = Path(file.filename or "").suffix.lower()
    max_bytes = max(1, settings.MAX_UPLOAD_MB) * 1024 * 1024
    if suffix != ".pdf" or not content or len(content) > max_bytes or not content.startswith(b"%PDF-"):
        raise ValidationError("Only valid PDF syllabus documents up to MAX_UPLOAD_MB are allowed.")

    safe_stem = UNSAFE_NAME.sub("_", Path(file.filename or "syllabus").stem)[:60] or "syllabus"
    stored_name = f"{uuid.uuid4().hex}_{safe_stem}.pdf"
    target_dir = upload_root() / "syllabi"
    target_dir.mkdir(parents=True, exist_ok=True)
    if course.syllabus_path:
        old = (upload_root() / course.syllabus_path).resolve()
        if upload_root() in old.parents and old.exists():
            old.unlink()
    (target_dir / stored_name).write_bytes(content)
    course.syllabus_path = f"syllabi/{stored_name}"

    _audit(
        db,
        admin,
        request,
        "course.syllabus.upload",
        "course",
        course.id,
        after={"bytes": len(content), "filename": safe_stem},
    )
    db.commit()
    return {
        "course_id": course.id,
        "syllabus_path": course.syllabus_path,
        "download_url": f"/api/v1/admin/courses/{course.id}/syllabus",
    }


@router.get("/{course_id}/syllabus")
def download_admin_syllabus_pdf(
    course_id: int,
    inline: bool = False,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    course = db.get(Course, course_id)
    if course is None or not course.syllabus_path:
        raise NotFound("Course syllabus PDF not uploaded.")
    if not batch_access.can_manage_course(db, user, course):
        enr = db.execute(
            select(Enrollment).where(
                Enrollment.course_id == course.id,
                Enrollment.user_id == user.id,
                Enrollment.status == "active",
            )
        ).first()
        if enr is None:
            raise Forbidden("You do not have permission to access this syllabus PDF.")
    path = (upload_root() / course.syllabus_path).resolve()
    if upload_root() not in path.parents or not path.exists():
        raise NotFound("Syllabus PDF file missing.")
    disp = "inline" if inline else "attachment"
    return FileResponse(
        path,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'{disp}; filename="{course.slug}_syllabus.pdf"',
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.post("/{course_id}/syllabus/parse")
def assisted_parse_syllabus_pdf(
    course_id: int,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    """Extract module/lesson headings from uploaded syllabus PDF for Admin review (no overwrite)."""
    course = _manageable(db, admin, course_id)
    if not course.syllabus_path:
        raise NotFound("Upload a syllabus PDF first.")
    path = (upload_root() / course.syllabus_path).resolve()
    if not path.exists():
        raise NotFound("Syllabus PDF file missing.")
    lines: list[str] = []
    try:
        import fitz  # PyMuPDF

        with fitz.open(str(path)) as doc:
            for page in doc:
                lines.extend(page.get_text("text").splitlines())
    except Exception:
        lines = []
    suggestions = []
    for raw in lines:
        s = raw.strip()
        if len(s) >= 4 and len(s) <= 140 and any(
            k in s.lower() for k in ("module", "unit", "week", "lesson", "chapter", "topic")
        ):
            suggestions.append({"module_title": s[:160], "lesson_title": None, "topic_title": None})
        if len(suggestions) >= 25:
            break
    return {"course_id": course.id, "suggested_items": suggestions}


@router.get("/{course_id}/syllabus/items")
def list_syllabus_items(
    course_id: int,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    rows = db.execute(
        select(CourseSyllabusItem)
        .where(CourseSyllabusItem.course_id == course_id)
        .order_by(CourseSyllabusItem.sort_order, CourseSyllabusItem.id)
    ).scalars().all()
    return {
        "items": [
            {
                "id": r.id,
                "course_id": r.course_id,
                "batch_id": r.batch_id,
                "module_title": r.module_title,
                "lesson_title": r.lesson_title,
                "topic_title": r.topic_title,
                "description": r.description,
                "sort_order": r.sort_order,
                "is_visible": r.is_visible,
            }
            for r in rows
        ]
    }


@router.post("/{course_id}/syllabus/items", status_code=201)
def add_syllabus_item(
    course_id: int,
    payload: SyllabusItemUpsert,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    if not payload.module_title:
        raise ValidationError("module_title is required.")
    item = CourseSyllabusItem(
        course_id=course_id,
        batch_id=payload.batch_id,
        module_title=payload.module_title.strip(),
        lesson_title=payload.lesson_title.strip() if payload.lesson_title else None,
        topic_title=payload.topic_title.strip() if payload.topic_title else None,
        description=payload.description.strip() if payload.description else None,
        sort_order=payload.sort_order or 0,
        is_visible=True if payload.is_visible is None else payload.is_visible,
    )
    db.add(item)
    db.flush()
    _audit(db, admin, request, "syllabus_item.create", "course_syllabus_item", item.id)
    db.commit()
    db.refresh(item)
    return {"id": item.id, "module_title": item.module_title}


@router.patch("/{course_id}/syllabus/items/{item_id}")
def update_syllabus_item(
    course_id: int,
    item_id: int,
    payload: SyllabusItemUpsert,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    item = db.execute(
        select(CourseSyllabusItem).where(
            CourseSyllabusItem.id == item_id, CourseSyllabusItem.course_id == course_id
        )
    ).scalar_one_or_none()
    if item is None:
        raise NotFound("Syllabus item not found.")

    before = {
        "module_title": item.module_title,
        "lesson_title": item.lesson_title,
        "topic_title": item.topic_title,
        "sort_order": item.sort_order,
        "is_visible": item.is_visible,
    }
    if payload.module_title is not None:
        item.module_title = payload.module_title.strip()
    if payload.lesson_title is not None:
        item.lesson_title = payload.lesson_title.strip() or None
    if payload.topic_title is not None:
        item.topic_title = payload.topic_title.strip() or None
    if payload.description is not None:
        item.description = payload.description.strip() or None
    if payload.sort_order is not None:
        item.sort_order = payload.sort_order
    if payload.is_visible is not None:
        item.is_visible = payload.is_visible
    if payload.batch_id is not None:
        item.batch_id = payload.batch_id

    _audit(
        db,
        admin,
        request,
        "syllabus_item.update",
        "course_syllabus_item",
        item.id,
        before=before,
        after={
            "module_title": item.module_title,
            "lesson_title": item.lesson_title,
            "topic_title": item.topic_title,
            "sort_order": item.sort_order,
            "is_visible": item.is_visible,
        },
    )
    db.commit()
    db.refresh(item)
    return {
        "id": item.id,
        "course_id": item.course_id,
        "batch_id": item.batch_id,
        "module_title": item.module_title,
        "lesson_title": item.lesson_title,
        "topic_title": item.topic_title,
        "description": item.description,
        "sort_order": item.sort_order,
        "is_visible": item.is_visible,
    }


@router.post("/{course_id}/syllabus/items/reorder")
def reorder_syllabus_items(
    course_id: int,
    payload: SyllabusReorderIn,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    rows = db.execute(
        select(CourseSyllabusItem).where(CourseSyllabusItem.course_id == course_id)
    ).scalars().all()
    by_id = {r.id: r for r in rows}
    pos = 0
    for item_id in payload.item_ids:
        if item_id in by_id:
            by_id[item_id].sort_order = pos
            pos += 1
    _audit(
        db,
        admin,
        request,
        "syllabus_item.reorder",
        "course",
        course_id,
        after={"ordered_ids": [i for i in payload.item_ids if i in by_id]},
    )
    db.commit()
    return {"success": True, "reordered": pos}


@router.delete("/{course_id}/syllabus/items/{item_id}")
def delete_syllabus_item(
    course_id: int,
    item_id: int,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    item = db.execute(
        select(CourseSyllabusItem).where(
            CourseSyllabusItem.id == item_id, CourseSyllabusItem.course_id == course_id
        )
    ).scalar_one_or_none()
    if item is None:
        raise NotFound("Syllabus item not found.")
    db.delete(item)
    _audit(db, admin, request, "syllabus_item.delete", "course_syllabus_item", item_id)
    db.commit()
    return {"success": True}


class MaterialPatchIn(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=180)
    description: Optional[str] = Field(default=None, max_length=2000)
    is_public: Optional[bool] = None
    sort_order: Optional[int] = Field(default=None, ge=0, le=10000)


@router.patch("/{course_id}/materials/{material_id}")
def update_material(
    course_id: int,
    material_id: int,
    payload: MaterialPatchIn,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    material = db.execute(
        select(CourseMaterial).where(
            CourseMaterial.id == material_id, CourseMaterial.course_id == course_id
        )
    ).scalar_one_or_none()
    if material is None:
        raise NotFound("Material not found.")
    if payload.title is not None:
        material.title = payload.title.strip()
    if payload.description is not None:
        material.description = payload.description.strip() or None
    if payload.is_public is not None:
        material.is_public = payload.is_public
    if payload.sort_order is not None:
        material.sort_order = payload.sort_order
    _audit(
        db,
        admin,
        request,
        "material.update",
        "course_material",
        material.id,
        after={"title": material.title, "is_public": material.is_public},
    )
    db.commit()
    db.refresh(material)
    return {
        "id": material.id,
        "title": material.title,
        "description": material.description,
        "kind": material.kind,
        "is_public": material.is_public,
        "sort_order": material.sort_order,
    }


class BunnyInitIn(BaseModel):
    title: str = Field(min_length=2, max_length=180)
    collection_id: Optional[str] = Field(default=None, max_length=64)


@router.post("/{course_id}/videos/bunny/init", status_code=201)
def init_bunny_video_upload(
    course_id: int,
    payload: BunnyInitIn,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    """Create a Bunny Stream video slot when credentials are configured."""
    import httpx
    from app.core.errors import ProviderUnavailable

    _manageable(db, admin, course_id)
    if not settings.BUNNY_STREAM_LIBRARY_ID or not settings.BUNNY_STREAM_API_KEY:
        raise ProviderUnavailable("Bunny Stream credentials are not configured.")

    lib_id = settings.BUNNY_STREAM_LIBRARY_ID.strip()
    body = {"title": payload.title.strip()}
    if payload.collection_id:
        body["collectionId"] = payload.collection_id.strip()

    try:
        with httpx.Client(timeout=15.0) as client:
            resp = client.post(
                f"https://video.bunnycdn.com/library/{lib_id}/videos",
                json=body,
                headers={"AccessKey": settings.BUNNY_STREAM_API_KEY},
            )
    except httpx.HTTPError as exc:
        raise ProviderUnavailable(f"Bunny Stream unreachable: {exc.__class__.__name__}")
    if resp.status_code >= 400:
        raise ProviderUnavailable("Bunny Stream rejected video creation.")
    data = resp.json()
    vid = data.get("guid") or data.get("id")
    if not vid:
        raise ProviderUnavailable("Bunny Stream returned no video ID.")
    _audit(db, admin, request, "bunny_video.init", "course", course_id, after={"video_id": vid})
    db.commit()
    return {
        "video_id": vid,
        "library_id": lib_id,
        "embed_url": f"https://iframe.mediadelivery.net/embed/{lib_id}/{vid}",
        "upload_url": f"https://video.bunnycdn.com/library/{lib_id}/videos/{vid}",
        "status": data.get("status", 0),
    }


@router.get("/{course_id}/videos/bunny/{video_id}")
def get_bunny_video_status(
    course_id: int,
    video_id: str,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    """Fetch encoding/processing status from Bunny Stream."""
    import httpx
    from app.core.errors import ProviderUnavailable

    _manageable(db, admin, course_id)
    if not settings.BUNNY_STREAM_LIBRARY_ID or not settings.BUNNY_STREAM_API_KEY:
        raise ProviderUnavailable("Bunny Stream credentials are not configured.")
    lib_id = settings.BUNNY_STREAM_LIBRARY_ID.strip()
    try:
        with httpx.Client(timeout=15.0) as client:
            resp = client.get(
                f"https://video.bunnycdn.com/library/{lib_id}/videos/{video_id.strip()}",
                headers={"AccessKey": settings.BUNNY_STREAM_API_KEY},
            )
    except httpx.HTTPError as exc:
        raise ProviderUnavailable(f"Bunny Stream unreachable: {exc.__class__.__name__}")
    if resp.status_code == 404:
        raise NotFound("Bunny Stream video not found.")
    if resp.status_code >= 400:
        raise ProviderUnavailable("Bunny Stream status check failed.")
    data = resp.json()
    return {
        "video_id": data.get("guid") or video_id,
        "title": data.get("title"),
        "status": data.get("status"),
        "encode_progress": data.get("encodeProgress"),
        "embed_url": f"https://iframe.mediadelivery.net/embed/{lib_id}/{video_id.strip()}",
    }


@router.post("/{course_id}/materials", status_code=201)
def upload_material(
    course_id: int,
    request: Request,
    title: str = Form(..., min_length=1, max_length=180),
    kind: str = Form("pdf"),
    is_public: bool = Form(False),
    file: UploadFile = File(...),
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    course = _manageable(db, admin, course_id)
    if course is None:
        raise NotFound("Course not found.")

    normalized_kind = (kind or "pdf").strip().lower()
    if normalized_kind == "video":
        raise ValidationError(
            "Direct video file uploads are disabled. Share recordings via Google Drive links instead."
        )

    content = file.file.read()
    suffix = _validate_upload(file.filename or "", content)

    safe_stem = UNSAFE_NAME.sub("_", Path(file.filename or "file").stem)[:60] or "file"
    stored_name = f"{uuid.uuid4().hex}_{safe_stem}{suffix}"
    target_dir = upload_root() / "materials"
    target_dir.mkdir(parents=True, exist_ok=True)
    (target_dir / stored_name).write_bytes(content)

    material = CourseMaterial(
        course_id=course.id,
        title=title.strip(),
        kind=normalized_kind if normalized_kind in {"pdf", "assignment", "syllabus"} else "pdf",
        storage_path=f"materials/{stored_name}",
        is_public=bool(is_public),
    )
    db.add(material)
    db.flush()
    _audit(
        db, admin, request, "material.upload", "course_material", material.id,
        after={"course_id": course.id, "title": material.title, "bytes": len(content)},
    )
    db.commit()
    db.refresh(material)

    return {
        "id": material.id,
        "title": material.title,
        "kind": material.kind,
        "is_public": material.is_public,
        "download_url": (
            f"/api/v1/courses/{course.slug}/materials/{material.id}?type={course.type}"
        ),
    }


@router.delete("/{course_id}/materials/{material_id}")
def delete_material(
    course_id: int,
    material_id: int,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    material = db.execute(
        select(CourseMaterial).where(
            CourseMaterial.id == material_id, CourseMaterial.course_id == course_id
        )
    ).scalar_one_or_none()
    if material is None:
        raise NotFound("Material not found.")

    if material.storage_path:
        path = (upload_root() / material.storage_path).resolve()
        if upload_root() in path.parents and path.exists():
            path.unlink()

    db.delete(material)
    _audit(db, admin, request, "material.delete", "course_material", material_id)
    db.commit()
    return {"success": True}


class MaterialPatchIn(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=180)
    description: Optional[str] = Field(default=None, max_length=2000)
    is_public: Optional[bool] = None
    sort_order: Optional[int] = Field(default=None, ge=0, le=10000)


@router.patch("/{course_id}/materials/{material_id}")
def update_material(
    course_id: int,
    material_id: int,
    payload: MaterialPatchIn,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    material = db.execute(
        select(CourseMaterial).where(
            CourseMaterial.id == material_id, CourseMaterial.course_id == course_id
        )
    ).scalar_one_or_none()
    if material is None:
        raise NotFound("Material not found.")
    if payload.title is not None:
        material.title = payload.title.strip()
    if payload.description is not None:
        material.description = payload.description.strip() or None
    if payload.is_public is not None:
        material.is_public = payload.is_public
    if payload.sort_order is not None:
        material.sort_order = payload.sort_order
    _audit(
        db,
        admin,
        request,
        "material.update",
        "course_material",
        material.id,
        after={"title": material.title, "is_public": material.is_public},
    )
    db.commit()
    db.refresh(material)
    return {
        "id": material.id,
        "title": material.title,
        "description": material.description,
        "kind": material.kind,
        "is_public": material.is_public,
        "sort_order": material.sort_order,
    }


class BunnyInitIn(BaseModel):
    title: str = Field(min_length=2, max_length=180)
    collection_id: Optional[str] = Field(default=None, max_length=64)


@router.post("/{course_id}/videos/bunny/init", status_code=201)
def init_bunny_video_upload(
    course_id: int,
    payload: BunnyInitIn,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    """Create a Bunny Stream video slot when credentials are configured."""
    import httpx
    from app.core.errors import ProviderUnavailable

    _manageable(db, admin, course_id)
    if not settings.BUNNY_STREAM_LIBRARY_ID or not settings.BUNNY_STREAM_API_KEY:
        raise ProviderUnavailable("Bunny Stream credentials are not configured.")

    lib_id = settings.BUNNY_STREAM_LIBRARY_ID.strip()
    body = {"title": payload.title.strip()}
    if payload.collection_id:
        body["collectionId"] = payload.collection_id.strip()

    try:
        with httpx.Client(timeout=15.0) as client:
            resp = client.post(
                f"https://video.bunnycdn.com/library/{lib_id}/videos",
                json=body,
                headers={"AccessKey": settings.BUNNY_STREAM_API_KEY},
            )
    except httpx.HTTPError as exc:
        raise ProviderUnavailable(f"Bunny Stream unreachable: {exc.__class__.__name__}")
    if resp.status_code >= 400:
        raise ProviderUnavailable("Bunny Stream rejected video creation.")
    data = resp.json()
    vid = data.get("guid") or data.get("id")
    if not vid:
        raise ProviderUnavailable("Bunny Stream returned no video ID.")
    _audit(db, admin, request, "bunny_video.init", "course", course_id, after={"video_id": vid})
    db.commit()
    return {
        "video_id": vid,
        "library_id": lib_id,
        "embed_url": f"https://iframe.mediadelivery.net/embed/{lib_id}/{vid}",
        "upload_url": f"https://video.bunnycdn.com/library/{lib_id}/videos/{vid}",
        "status": data.get("status", 0),
    }


@router.get("/{course_id}/videos/bunny/{video_id}")
def get_bunny_video_status(
    course_id: int,
    video_id: str,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    """Fetch encoding/processing status from Bunny Stream."""
    import httpx
    from app.core.errors import ProviderUnavailable

    _manageable(db, admin, course_id)
    if not settings.BUNNY_STREAM_LIBRARY_ID or not settings.BUNNY_STREAM_API_KEY:
        raise ProviderUnavailable("Bunny Stream credentials are not configured.")
    lib_id = settings.BUNNY_STREAM_LIBRARY_ID.strip()
    try:
        with httpx.Client(timeout=15.0) as client:
            resp = client.get(
                f"https://video.bunnycdn.com/library/{lib_id}/videos/{video_id.strip()}",
                headers={"AccessKey": settings.BUNNY_STREAM_API_KEY},
            )
    except httpx.HTTPError as exc:
        raise ProviderUnavailable(f"Bunny Stream unreachable: {exc.__class__.__name__}")
    if resp.status_code == 404:
        raise NotFound("Bunny Stream video not found.")
    if resp.status_code >= 400:
        raise ProviderUnavailable("Bunny Stream status check failed.")
    data = resp.json()
    return {
        "video_id": data.get("guid") or video_id,
        "title": data.get("title"),
        "status": data.get("status"),
        "encode_progress": data.get("encodeProgress"),
        "embed_url": f"https://iframe.mediadelivery.net/embed/{lib_id}/{video_id.strip()}",
    }


class MaterialLinkIn(BaseModel):
    title: str = Field(min_length=1, max_length=180)
    external_url: str = Field(min_length=8, max_length=500)
    description: Optional[str] = Field(default=None, max_length=2000)
    kind: str = Field(default="link", pattern="^(link|recording|pdf|assignment|syllabus)$")
    is_pinned: bool = False
    is_public: bool = False


@router.post("/{course_id}/materials/link", status_code=201)
def create_material_link(
    course_id: int,
    payload: MaterialLinkIn,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    """Attach a validated HTTPS Google Drive / external material link without copying files."""
    course = _manageable(db, admin, course_id)
    canonical = normalize_url(payload.external_url, "recording")

    material = CourseMaterial(
        course_id=course.id,
        title=payload.title.strip(),
        kind=payload.kind,
        description=(payload.description or "").strip() or None,
        external_url=canonical,
        is_pinned=bool(payload.is_pinned),
        is_public=bool(payload.is_public),
    )
    db.add(material)
    db.flush()
    _audit(
        db,
        admin,
        request,
        "material.link",
        "course_material",
        material.id,
        after={"course_id": course.id, "title": material.title, "pinned": material.is_pinned},
    )
    db.commit()
    db.refresh(material)
    return {
        "id": material.id,
        "title": material.title,
        "kind": material.kind,
        "description": material.description,
        "external_url": material.external_url,
        "is_pinned": material.is_pinned,
        "is_public": material.is_public,
        "sharing_note": SHARING_NOTE,
    }


@router.post("/{course_id}/materials/{material_id}/pin")
def toggle_material_pin(
    course_id: int,
    material_id: int,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    material = db.execute(
        select(CourseMaterial).where(
            CourseMaterial.id == material_id, CourseMaterial.course_id == course_id
        )
    ).scalar_one_or_none()
    if material is None:
        raise NotFound("Material not found.")
    material.is_pinned = not bool(material.is_pinned)
    _audit(
        db,
        admin,
        request,
        "material.pin",
        "course_material",
        material.id,
        after={"pinned": material.is_pinned},
    )
    db.commit()
    return {"id": material.id, "is_pinned": material.is_pinned}


# ------------------------------------------------------------------ live classes
class ClassUpsert(BaseModel):
    title: str = Field(min_length=2, max_length=180)
    description: Optional[str] = Field(default=None, max_length=5000)
    starts_at: datetime
    duration_minutes: int = Field(default=60, ge=5, le=600)
    meet_link: Optional[str] = Field(default=None, max_length=500)
    recording_link: Optional[str] = Field(default=None, max_length=500)
    status: Optional[str] = Field(default=None, pattern="^(planned|live|done)$")
    batch_id: Optional[int] = Field(default=None, ge=1)
    visibility_from: Optional[datetime] = None


class ClassPatch(BaseModel):
    """Every field optional: an instructor edits one thing at a time."""

    title: Optional[str] = Field(default=None, min_length=2, max_length=180)
    description: Optional[str] = Field(default=None, max_length=5000)
    starts_at: Optional[datetime] = None
    duration_minutes: Optional[int] = Field(default=None, ge=5, le=600)
    meet_link: Optional[str] = Field(default=None, max_length=500)
    recording_link: Optional[str] = Field(default=None, max_length=500)
    status: Optional[str] = Field(default=None, pattern="^(planned|live|done)$")
    batch_id: Optional[int] = Field(default=None, ge=1)
    visibility_from: Optional[datetime] = None


class ResourceUpsert(BaseModel):
    title: str = Field(min_length=1, max_length=180)
    resource_type: str = Field(default="link", max_length=24)
    url: Optional[str] = Field(default=None, max_length=500)
    description: Optional[str] = Field(default=None, max_length=2000)
    sort_order: int = Field(default=0, ge=0, le=1000)
    visibility_from: Optional[datetime] = None


class ResourcePatch(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=180)
    resource_type: Optional[str] = Field(default=None, max_length=24)
    url: Optional[str] = Field(default=None, max_length=500)
    description: Optional[str] = Field(default=None, max_length=2000)
    sort_order: Optional[int] = Field(default=None, ge=0, le=1000)
    visibility_from: Optional[datetime] = None


@router.get("/{course_id}/classes")
def list_classes(
    course_id: int,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    rows = db.execute(
        select(CourseClass)
        .where(CourseClass.course_id == course_id)
        .order_by(CourseClass.starts_at)
    ).scalars().all()
    return {
        "items": [
            class_payload(row, include_links=True, include_resources=True) for row in rows
        ]
    }


@router.post("/{course_id}/classes", status_code=201)
def create_class(
    course_id: int,
    payload: ClassUpsert,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)

    from app.core.security import encrypt_field

    course_class = CourseClass(
        course_id=course_id,
        title=payload.title.strip(),
        description=payload.description,
        starts_at=payload.starts_at.replace(tzinfo=None),
        duration_minutes=payload.duration_minutes,
        meet_link=payload.meet_link,
        recording_link_enc=encrypt_field(payload.recording_link),
        status=payload.status or "planned",
        batch_id=payload.batch_id,
        instructor_user_id=admin.id,
        visibility_from=payload.visibility_from.replace(tzinfo=None)
        if payload.visibility_from
        else None,
    )
    db.add(course_class)
    db.flush()
    _audit(db, admin, request, "class.create", "course_class", course_class.id,
           after={"course_id": course_id, "title": course_class.title})
    db.commit()
    db.refresh(course_class)
    return class_payload(course_class, include_links=True, include_resources=True)


@router.patch("/{course_id}/classes/{class_id}")
def update_class(
    course_id: int,
    class_id: int,
    payload: ClassPatch,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    """Edit one class. An instructor may only edit classes of owned courses."""
    _manageable(db, admin, course_id)
    course_class = find_class(db, course_id, class_id)

    if payload.title is not None:
        course_class.title = payload.title.strip()
    if payload.description is not None:
        course_class.description = payload.description
    if payload.starts_at is not None:
        course_class.starts_at = payload.starts_at.replace(tzinfo=None)
    if payload.duration_minutes is not None:
        course_class.duration_minutes = payload.duration_minutes
    if payload.meet_link is not None:
        course_class.meet_link = payload.meet_link.strip() or None
    if payload.recording_link is not None:
        from app.core.security import encrypt_field

        value = payload.recording_link.strip()
        if value:
            value = normalize_url(value, "recording")
        course_class.recording_link_enc = encrypt_field(value or None)
    if payload.status is not None:
        course_class.status = payload.status
    if payload.batch_id is not None:
        course_class.batch_id = payload.batch_id
    if payload.visibility_from is not None:
        course_class.visibility_from = payload.visibility_from.replace(tzinfo=None)

    _audit(
        db, admin, request, "class.update", "course_class", course_class.id,
        after={"title": course_class.title, "status": course_class.status},
    )
    db.commit()
    db.refresh(course_class)
    return class_payload(course_class, include_links=True, include_resources=True)


@router.delete("/{course_id}/classes/{class_id}")
def delete_class(
    course_id: int,
    class_id: int,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    row = find_class(db, course_id, class_id)
    db.delete(row)
    _audit(db, admin, request, "class.delete", "course_class", class_id)
    db.commit()
    return {"success": True}


class MaterialPatchIn(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=180)
    description: Optional[str] = Field(default=None, max_length=2000)
    is_public: Optional[bool] = None
    sort_order: Optional[int] = Field(default=None, ge=0, le=10000)


@router.patch("/{course_id}/materials/{material_id}")
def update_material(
    course_id: int,
    material_id: int,
    payload: MaterialPatchIn,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    material = db.execute(
        select(CourseMaterial).where(
            CourseMaterial.id == material_id, CourseMaterial.course_id == course_id
        )
    ).scalar_one_or_none()
    if material is None:
        raise NotFound("Material not found.")
    if payload.title is not None:
        material.title = payload.title.strip()
    if payload.description is not None:
        material.description = payload.description.strip() or None
    if payload.is_public is not None:
        material.is_public = payload.is_public
    if payload.sort_order is not None:
        material.sort_order = payload.sort_order
    _audit(
        db,
        admin,
        request,
        "material.update",
        "course_material",
        material.id,
        after={"title": material.title, "is_public": material.is_public},
    )
    db.commit()
    db.refresh(material)
    return {
        "id": material.id,
        "title": material.title,
        "description": material.description,
        "kind": material.kind,
        "is_public": material.is_public,
        "sort_order": material.sort_order,
    }


class BunnyInitIn(BaseModel):
    title: str = Field(min_length=2, max_length=180)
    collection_id: Optional[str] = Field(default=None, max_length=64)


@router.post("/{course_id}/videos/bunny/init", status_code=201)
def init_bunny_video_upload(
    course_id: int,
    payload: BunnyInitIn,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    """Create a Bunny Stream video slot when credentials are configured."""
    import httpx
    from app.core.errors import ProviderUnavailable

    _manageable(db, admin, course_id)
    if not settings.BUNNY_STREAM_LIBRARY_ID or not settings.BUNNY_STREAM_API_KEY:
        raise ProviderUnavailable("Bunny Stream credentials are not configured.")

    lib_id = settings.BUNNY_STREAM_LIBRARY_ID.strip()
    body = {"title": payload.title.strip()}
    if payload.collection_id:
        body["collectionId"] = payload.collection_id.strip()

    try:
        with httpx.Client(timeout=15.0) as client:
            resp = client.post(
                f"https://video.bunnycdn.com/library/{lib_id}/videos",
                json=body,
                headers={"AccessKey": settings.BUNNY_STREAM_API_KEY},
            )
    except httpx.HTTPError as exc:
        raise ProviderUnavailable(f"Bunny Stream unreachable: {exc.__class__.__name__}")
    if resp.status_code >= 400:
        raise ProviderUnavailable("Bunny Stream rejected video creation.")
    data = resp.json()
    vid = data.get("guid") or data.get("id")
    if not vid:
        raise ProviderUnavailable("Bunny Stream returned no video ID.")
    _audit(db, admin, request, "bunny_video.init", "course", course_id, after={"video_id": vid})
    db.commit()
    return {
        "video_id": vid,
        "library_id": lib_id,
        "embed_url": f"https://iframe.mediadelivery.net/embed/{lib_id}/{vid}",
        "upload_url": f"https://video.bunnycdn.com/library/{lib_id}/videos/{vid}",
        "status": data.get("status", 0),
    }


@router.get("/{course_id}/videos/bunny/{video_id}")
def get_bunny_video_status(
    course_id: int,
    video_id: str,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    """Fetch encoding/processing status from Bunny Stream."""
    import httpx
    from app.core.errors import ProviderUnavailable

    _manageable(db, admin, course_id)
    if not settings.BUNNY_STREAM_LIBRARY_ID or not settings.BUNNY_STREAM_API_KEY:
        raise ProviderUnavailable("Bunny Stream credentials are not configured.")
    lib_id = settings.BUNNY_STREAM_LIBRARY_ID.strip()
    try:
        with httpx.Client(timeout=15.0) as client:
            resp = client.get(
                f"https://video.bunnycdn.com/library/{lib_id}/videos/{video_id.strip()}",
                headers={"AccessKey": settings.BUNNY_STREAM_API_KEY},
            )
    except httpx.HTTPError as exc:
        raise ProviderUnavailable(f"Bunny Stream unreachable: {exc.__class__.__name__}")
    if resp.status_code == 404:
        raise NotFound("Bunny Stream video not found.")
    if resp.status_code >= 400:
        raise ProviderUnavailable("Bunny Stream status check failed.")
    data = resp.json()
    return {
        "video_id": data.get("guid") or video_id,
        "title": data.get("title"),
        "status": data.get("status"),
        "encode_progress": data.get("encodeProgress"),
        "embed_url": f"https://iframe.mediadelivery.net/embed/{lib_id}/{video_id.strip()}",
    }


# ------------------------------------------------------------------ resources
def _resource_row(db: Session, course_id: int, class_id: int, resource_id: int):
    find_class(db, course_id, class_id)
    resource = db.execute(
        select(ClassResource).where(
            ClassResource.id == resource_id, ClassResource.class_id == class_id
        )
    ).scalar_one_or_none()
    if resource is None:
        raise NotFound("Resource not found.")
    return resource


@router.get("/{course_id}/classes/{class_id}/resources")
def list_resources(
    course_id: int,
    class_id: int,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    course_class = find_class(db, course_id, class_id)
    return {
        "items": [resource_payload(item) for item in course_class.resources],
        "sharing_note": SHARING_NOTE,
    }


@router.post("/{course_id}/classes/{class_id}/resources", status_code=201)
def create_resource(
    course_id: int,
    class_id: int,
    payload: ResourceUpsert,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    find_class(db, course_id, class_id)
    if not is_known_type(payload.resource_type):
        raise ValidationError(
            "Unknown resource type.", details={"allowed": sorted(RESOURCE_TYPES)}
        )
    if not payload.url and payload.resource_type != "notes":
        raise ValidationError("A resource needs a URL.")

    resource = ClassResource(
        class_id=class_id,
        title=payload.title.strip(),
        resource_type=payload.resource_type,
        description=payload.description,
        sort_order=payload.sort_order,
        visibility_from=payload.visibility_from.replace(tzinfo=None)
        if payload.visibility_from
        else None,
        created_by_user_id=admin.id,
    )
    store_url(resource, payload.url)
    db.add(resource)
    db.flush()
    _audit(
        db, admin, request, "class_resource.create", "class_resource", resource.id,
        after={"class_id": class_id, "type": resource.resource_type},
    )
    db.commit()
    db.refresh(resource)
    return resource_payload(resource)


@router.patch("/{course_id}/classes/{class_id}/resources/{resource_id}")
def update_resource(
    course_id: int,
    class_id: int,
    resource_id: int,
    payload: ResourcePatch,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    resource = _resource_row(db, course_id, class_id, resource_id)

    if payload.resource_type is not None:
        if not is_known_type(payload.resource_type):
            raise ValidationError(
                "Unknown resource type.", details={"allowed": sorted(RESOURCE_TYPES)}
            )
        resource.resource_type = payload.resource_type
    if payload.title is not None:
        resource.title = payload.title.strip()
    if payload.description is not None:
        resource.description = payload.description
    if payload.sort_order is not None:
        resource.sort_order = payload.sort_order
    if payload.visibility_from is not None:
        resource.visibility_from = payload.visibility_from.replace(tzinfo=None)
    if payload.url is not None:
        store_url(resource, payload.url)

    _audit(
        db, admin, request, "class_resource.update", "class_resource", resource.id,
        after={"title": resource.title},
    )
    db.commit()
    db.refresh(resource)
    return resource_payload(resource)


@router.delete("/{course_id}/classes/{class_id}/resources/{resource_id}")
def delete_resource(
    course_id: int,
    class_id: int,
    resource_id: int,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    resource = _resource_row(db, course_id, class_id, resource_id)
    db.delete(resource)
    _audit(db, admin, request, "class_resource.delete", "class_resource", resource_id)
    db.commit()
    return {"success": True, "deleted_id": resource_id}


# ------------------------------------------------------------------ wall / pinned
class AdminMessageIn(BaseModel):
    body: str = Field(min_length=1, max_length=2000)
    is_pinned: bool = False


@router.get("/{course_id}/messages")
def list_messages(
    course_id: int,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    rows = db.execute(
        select(CourseMessage)
        .where(CourseMessage.course_id == course_id)
        .order_by(CourseMessage.id.desc())
        .limit(100)
    ).scalars().all()
    return {
        "items": [
            {
                "id": row.id,
                "author": row.author_name,
                "role": row.author_role,
                "body": row.body,
                "is_pinned": row.is_pinned,
                "created_at": row.created_at.isoformat() + "Z",
            }
            for row in rows
        ]
    }


@router.post("/{course_id}/messages", status_code=201)
def post_announcement(
    course_id: int,
    payload: AdminMessageIn,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)

    from app.core.deps import is_platform_admin
    from app.models.room import AUTHOR_INSTRUCTOR

    is_admin = is_platform_admin(admin)
    message = CourseMessage(
        course_id=course_id,
        author_user_id=admin.id,
        author_name="Nitya CloudTech" if is_admin else (admin.full_name or "Instructor"),
        author_role=AUTHOR_ADMIN if is_admin else AUTHOR_INSTRUCTOR,
        body=payload.body.strip(),
        is_pinned=payload.is_pinned,
        pinned_at=utcnow() if payload.is_pinned else None,
    )
    db.add(message)
    db.flush()
    _audit(db, admin, request, "message.post", "course_message", message.id,
           after={"course_id": course_id, "pinned": message.is_pinned})
    db.commit()
    return {"id": message.id, "is_pinned": message.is_pinned}


@router.post("/{course_id}/messages/{message_id}/pin")
def toggle_pin(
    course_id: int,
    message_id: int,
    request: Request,
    admin: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    _manageable(db, admin, course_id)
    message = db.execute(
        select(CourseMessage).where(
            CourseMessage.id == message_id, CourseMessage.course_id == course_id
        )
    ).scalar_one_or_none()
    if message is None:
        raise NotFound("Message not found.")

    message.is_pinned = not message.is_pinned
    message.pinned_at = utcnow() if message.is_pinned else None
    _audit(db, admin, request, "message.pin", "course_message", message_id,
           after={"pinned": message.is_pinned})
    db.commit()
    return {"id": message.id, "is_pinned": message.is_pinned}


# ------------------------------------------------------------------ download
@public_router.get("/{slug}/materials/{material_id}")
def download_material(
    slug: str,
    material_id: int,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """Streams a private file only to an entitled caller."""
    material = db.execute(
        select(CourseMaterial)
        .join(Course, Course.id == CourseMaterial.course_id)
        .where(CourseMaterial.id == material_id, Course.slug == slug)
    ).scalars().first()
    if material is None or not material.storage_path:
        raise NotFound("Material not found.")

    if not material.is_public:
        if user is None:
            raise Forbidden("Sign in with the account that purchased this course.")
        now = utcnow()
        enrolled = db.execute(
            select(Enrollment).where(
                Enrollment.course_id == material.course_id,
                Enrollment.status == "active",
                Enrollment.user_id == user.id,
                (Enrollment.access_expires_at.is_(None)) | (Enrollment.access_expires_at > now),
            )
        ).scalars().first()
        if enrolled is None and not user.is_admin and (
            material.course is None or material.course.instructor_user_id != user.id
        ):
            raise Forbidden("You do not have access to this material.")

    path = (upload_root() / material.storage_path).resolve()
    if upload_root() not in path.parents or not path.exists():
        raise NotFound("The file is no longer available.")

    media = {
        ".pdf": "application/pdf",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webp": "image/webp",
    }.get(path.suffix.lower(), "application/octet-stream")

    return FileResponse(
        path,
        media_type=media,
        filename=f"{UNSAFE_NAME.sub('_', material.title)[:60]}{path.suffix}",
        headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=0"},
    )