"""Course catalogue: categories, courses, batches, materials, videos."""
from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Optional

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base, utcnow

COURSE_LIVE = "live"
COURSE_RECORDED = "recorded"
COURSE_WORKSHOP = "workshop"


class CourseCategory(Base):
    __tablename__ = "course_categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(60), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class Course(Base):
    """Replaces the TypeScript catalogues while keeping every existing slug.

    Slugs are unique per (type, slug): the legacy data legitimately uses
    ``microsoft-fabric`` for both a recorded course and a workshop, which live
    under different URL prefixes (/recorded/... vs /workshops/...).
    """

    __tablename__ = "courses"
    __table_args__ = (
        UniqueConstraint("type", "slug", name="uq_course_type_slug"),
        Index("ix_courses_slug", "slug"),
        Index("ix_courses_type_status", "type", "status"),
        Index("ix_courses_start", "start_date"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(80), nullable=False)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    short_description: Mapped[Optional[str]] = mapped_column(String(300))
    description: Mapped[Optional[str]] = mapped_column(Text)
    type: Mapped[str] = mapped_column(String(16), default=COURSE_LIVE, nullable=False)
    category_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("course_categories.id", ondelete="SET NULL")
    )
    instructor_name: Mapped[Optional[str]] = mapped_column(String(120))
    # Owning instructor account (NULL = managed by the platform)
    instructor_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    duration_label: Mapped[Optional[str]] = mapped_column(String(60))
    validity_days: Mapped[Optional[int]] = mapped_column(Integer)
    validity_months: Mapped[Optional[int]] = mapped_column(Integer)
    level: Mapped[Optional[str]] = mapped_column(String(60))

    # Money: the only authority used when charging
    price_inr: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0"), nullable=False)
    discounted_price_inr: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 2))
    is_free_override: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    thumbnail_path: Mapped[Optional[str]] = mapped_column(String(255))
    logo_key: Mapped[Optional[str]] = mapped_column(String(60))
    syllabus_path: Mapped[Optional[str]] = mapped_column(String(255))
    overview: Mapped[Optional[str]] = mapped_column(Text)
    prerequisites: Mapped[Optional[str]] = mapped_column(Text)
    learning_objectives_json: Mapped[Optional[list]] = mapped_column(JSON)
    tags_json: Mapped[Optional[list]] = mapped_column(JSON)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    visibility: Mapped[str] = mapped_column(String(24), default="public", nullable=False)
    sale_starts_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    sale_ends_at: Mapped[Optional[datetime]] = mapped_column(DateTime)

    curriculum_json: Mapped[Optional[list]] = mapped_column(JSON)
    roadmap_json: Mapped[Optional[list]] = mapped_column(JSON)
    highlights_json: Mapped[Optional[list]] = mapped_column(JSON)
    outcomes_json: Mapped[Optional[list]] = mapped_column(JSON)
    internship_json: Mapped[Optional[list]] = mapped_column(JSON)
    career_support_json: Mapped[Optional[list]] = mapped_column(JSON)
    features_json: Mapped[Optional[list]] = mapped_column(JSON)

    # Server-only columns: never serialised to a public payload
    whatsapp_link: Mapped[Optional[str]] = mapped_column(String(255))
    batch_whatsapp_link: Mapped[Optional[str]] = mapped_column(String(255))
    zoom_meeting_link: Mapped[Optional[str]] = mapped_column(String(255))
    # Google Drive folder with the class recordings, encrypted at rest and
    # released only to verified purchasers (no LMS, no video hosting).
    recording_drive_link_enc: Mapped[Optional[str]] = mapped_column(Text)

    start_date: Mapped[Optional[date]] = mapped_column(Date)
    end_date: Mapped[Optional[date]] = mapped_column(Date)
    enrollment_open: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    seats_total: Mapped[Optional[int]] = mapped_column(Integer)
    seats_available: Mapped[Optional[int]] = mapped_column(Integer)

    status: Mapped[str] = mapped_column(String(16), default="published", nullable=False)
    seo_title: Mapped[Optional[str]] = mapped_column(String(255))
    seo_description: Mapped[Optional[str]] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utcnow, onupdate=utcnow, nullable=False
    )

    batches: Mapped[list["CourseBatch"]] = relationship(
        back_populates="course", cascade="all, delete-orphan"
    )
    materials: Mapped[list["CourseMaterial"]] = relationship(
        back_populates="course", cascade="all, delete-orphan"
    )
    videos: Mapped[list["CourseVideo"]] = relationship(
        back_populates="course", cascade="all, delete-orphan"
    )

    @property
    def charge_price(self) -> Decimal:
        """What the customer actually pays, decided by the server."""
        if getattr(self, "is_free_override", False):
            return Decimal("0")
        if self.discounted_price_inr is not None and Decimal(self.discounted_price_inr) > 0:
            return Decimal(self.discounted_price_inr)
        return Decimal(self.price_inr)


class CourseBatch(Base):
    __tablename__ = "course_batches"
    __table_args__ = (
        Index("ix_batches_course", "course_id", "status"),
        Index("ix_batches_instructor", "instructor_user_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), nullable=False
    )
    instructor_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    start_date: Mapped[Optional[date]] = mapped_column(Date)
    end_date: Mapped[Optional[date]] = mapped_column(Date)
    seats_total: Mapped[Optional[int]] = mapped_column(Integer)
    seats_available: Mapped[Optional[int]] = mapped_column(Integer)
    whatsapp_link: Mapped[Optional[str]] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(16), default="open", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)

    course: Mapped[Course] = relationship(back_populates="batches")


class CourseMaterial(Base):
    """Private study material: storage_path is never a public URL."""

    __tablename__ = "course_materials"
    __table_args__ = (
        Index("ix_materials_course", "course_id"),
        Index("ix_materials_course_pinned", "course_id", "is_pinned"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), nullable=False
    )
    batch_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("course_batches.id", ondelete="SET NULL")
    )
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    kind: Mapped[str] = mapped_column(String(16), default="pdf", nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text)
    storage_path: Mapped[Optional[str]] = mapped_column(String(255))
    external_url: Mapped[Optional[str]] = mapped_column(String(500))
    is_pinned: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_public: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)

    course: Mapped[Course] = relationship(back_populates="materials")


class CourseVideo(Base):
    __tablename__ = "course_videos"
    __table_args__ = (Index("ix_videos_course", "course_id", "sort_order"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    vdocipher_video_id: Mapped[Optional[str]] = mapped_column(String(64))
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)

    course: Mapped[Course] = relationship(back_populates="videos")


class CourseSyllabusItem(Base):
    """Structured Module -> Lesson -> Topic syllabus items scoped to course & optional batch."""

    __tablename__ = "course_syllabus_items"
    __table_args__ = (Index("ix_syllabus_course_order", "course_id", "sort_order"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), nullable=False
    )
    batch_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("course_batches.id", ondelete="CASCADE")
    )
    module_title: Mapped[str] = mapped_column(String(160), nullable=False)
    lesson_title: Mapped[Optional[str]] = mapped_column(String(180))
    topic_title: Mapped[Optional[str]] = mapped_column(String(200))
    description: Mapped[Optional[str]] = mapped_column(Text)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_visible: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)