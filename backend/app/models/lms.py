"""Batch-scoped LMS assignments, submissions, attendance, notifications, and certificates."""
from __future__ import annotations

from datetime import datetime
from typing import Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, utcnow

SUBMISSION_SUBMITTED = "submitted"
SUBMISSION_REVIEWED = "reviewed"
SUBMISSION_GRADED = "graded"
SUBMISSION_RETURNED = "returned"

ATTENDANCE_PRESENT = "present"
ATTENDANCE_ABSENT = "absent"
ATTENDANCE_LATE = "late"
ATTENDANCE_EXCUSED = "excused"
ATTENDANCE_STATUSES = (
    ATTENDANCE_PRESENT,
    ATTENDANCE_ABSENT,
    ATTENDANCE_LATE,
    ATTENDANCE_EXCUSED,
)


class Assignment(Base):
    """Instructor/Admin assignment scoped to a course and optionally a specific batch."""

    __tablename__ = "assignments"
    __table_args__ = (
        Index("ix_assignments_course_batch", "course_id", "batch_id"),
        Index("ix_assignments_due", "due_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), nullable=False
    )
    batch_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("course_batches.id", ondelete="CASCADE")
    )
    instructor_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text)
    due_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    max_score: Mapped[int] = mapped_column(Integer, default=100, nullable=False)
    attachment_url: Mapped[Optional[str]] = mapped_column(String(512))
    is_published: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utcnow, onupdate=utcnow, nullable=False
    )


class AssignmentSubmission(Base):
    """Student submission and instructor feedback/grade for an assignment."""

    __tablename__ = "assignment_submissions"
    __table_args__ = (
        UniqueConstraint("assignment_id", "student_user_id", name="uq_assignment_student"),
        Index("ix_submissions_student", "student_user_id", "submitted_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    assignment_id: Mapped[int] = mapped_column(
        ForeignKey("assignments.id", ondelete="CASCADE"), nullable=False
    )
    student_user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    batch_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("course_batches.id", ondelete="SET NULL")
    )
    submission_text: Mapped[Optional[str]] = mapped_column(Text)
    submission_url: Mapped[Optional[str]] = mapped_column(String(512))
    storage_path: Mapped[Optional[str]] = mapped_column(String(512))
    original_filename: Mapped[Optional[str]] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(24), default=SUBMISSION_SUBMITTED, nullable=False)
    score: Mapped[Optional[int]] = mapped_column(Integer)
    feedback: Mapped[Optional[str]] = mapped_column(Text)
    graded_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    submitted_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    graded_at: Mapped[Optional[datetime]] = mapped_column(DateTime)


class AttendanceRecord(Base):
    """Batch/class attendance record marked by instructor or admin."""

    __tablename__ = "attendance_records"
    __table_args__ = (
        Index("ix_attendance_course_batch_student", "course_id", "batch_id", "student_user_id"),
        Index("ix_attendance_student_date", "student_user_id", "session_date"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), nullable=False
    )
    batch_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("course_batches.id", ondelete="CASCADE")
    )
    class_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("course_classes.id", ondelete="SET NULL")
    )
    student_user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    marked_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    session_date: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    status: Mapped[str] = mapped_column(String(16), default=ATTENDANCE_PRESENT, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utcnow, onupdate=utcnow, nullable=False
    )


class StudentNotification(Base):
    """Real notifications for students: grants, assignments, classes, announcements."""

    __tablename__ = "student_notifications"
    __table_args__ = (
        Index("ix_notifications_user_read", "user_id", "is_read", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    kind: Mapped[str] = mapped_column(String(24), default="system", nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    link_url: Mapped[Optional[str]] = mapped_column(String(255))
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)


class CourseCertificate(Base):
    """Issued completion certificates verifiable by certificate code."""

    __tablename__ = "course_certificates"
    __table_args__ = (
        UniqueConstraint("user_id", "course_id", name="uq_certificate_user_course"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), nullable=False
    )
    batch_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("course_batches.id", ondelete="SET NULL")
    )
    certificate_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    issued_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    notes: Mapped[Optional[str]] = mapped_column(String(255))
    file_path: Mapped[Optional[str]] = mapped_column(String(255))
    issued_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
