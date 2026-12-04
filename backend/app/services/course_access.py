"""Entitlement checks and access-link release for purchased courses."""
from __future__ import annotations

from datetime import datetime
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import utcnow
from app.core.errors import Forbidden, NotFound
from app.core.security import decrypt_field, encrypt_field
from app.models.catalog import Course
from app.models.commerce import Enrollment, WhatsAppAccess
from app.models.identity import User
from app.models.room import CLASS_PLANNED, CourseClass


def find_purchased_course(
    db: Session, user: User, slug: str
) -> tuple[Course, Enrollment]:
    """Return the course + active enrollment, or raise (403/404).

    Guests have no `users` row, so they are handled by the order-reference
    lookup instead — this path is only for signed-in students.
    """
    course = db.execute(
        select(Course).where(Course.slug == slug, Course.status != "archived")
    ).scalars().first()
    if course is None:
        raise NotFound("Course not found.")

    enrollment = db.execute(
        select(Enrollment).where(
            Enrollment.course_id == course.id,
            Enrollment.user_id == user.id,
            Enrollment.status == "active",
        )
    ).scalars().first()
    if enrollment is None:
        raise Forbidden("You have not purchased this course.")
    if enrollment.access_expires_at and enrollment.access_expires_at <= utcnow():
        raise Forbidden("Access to this course has expired.")
    return course, enrollment


def find_room_course(
    db: Session, user: User, slug: str
) -> tuple[Course, Optional[Enrollment]]:
    """Course room access for a purchaser, the owning instructor or an admin.

    Returns ``(course, enrollment_or_None)``. A student must have an active,
    unexpired enrollment; instructors/admins reach their own courses without
    buying them (they need to post announcements and answer questions).
    """
    from app.core.deps import is_platform_admin

    course = db.execute(
        select(Course).where(Course.slug == slug, Course.status != "archived")
    ).scalars().first()
    if course is None:
        raise NotFound("Course not found.")

    if is_platform_admin(user) or course.instructor_user_id == user.id:
        return course, None

    enrollment = db.execute(
        select(Enrollment).where(
            Enrollment.course_id == course.id,
            Enrollment.user_id == user.id,
            Enrollment.status == "active",
        )
    ).scalars().first()
    if enrollment is None:
        raise Forbidden("You have not purchased this course.")
    if enrollment.access_expires_at and enrollment.access_expires_at <= utcnow():
        raise Forbidden("Access to this course has expired.")
    return course, enrollment


def whatsapp_link_for(db: Session, course: Course, enrollment: Enrollment) -> Optional[str]:
    """Per-enrollment link first (revocable), then the course default."""
    access = db.execute(
        select(WhatsAppAccess).where(WhatsAppAccess.enrollment_id == enrollment.id)
    ).scalar_one_or_none()
    if access and access.revoked_at is None and access.link_ciphertext:
        decrypted = decrypt_field(access.link_ciphertext)
        if decrypted:
            return decrypted
    return course.batch_whatsapp_link or course.whatsapp_link


def drive_link_for(course: Course) -> Optional[str]:
    return decrypt_field(course.recording_drive_link_enc)


def set_drive_link(course: Course, plaintext: Optional[str]) -> None:
    course.recording_drive_link_enc = encrypt_field(plaintext)


def next_class(db: Session, course_id: int) -> Optional[CourseClass]:
    return db.execute(
        select(CourseClass)
        .where(CourseClass.course_id == course_id, CourseClass.starts_at >= utcnow())
        .order_by(CourseClass.starts_at)
        .limit(1)
    ).scalars().first()


def class_payload(
    course_class: CourseClass,
    *,
    include_links: bool,
    include_resources: bool = False,
    student_view: bool = False,
) -> dict:
    payload = {
        "id": course_class.id,
        "title": course_class.title,
        "description": course_class.description,
        "starts_at": course_class.starts_at.isoformat() + "Z",
        "duration_minutes": course_class.duration_minutes,
        "status": course_class.status or CLASS_PLANNED,
        "batch_id": course_class.batch_id,
        "instructor_user_id": course_class.instructor_user_id,
        "visibility_from": course_class.visibility_from.isoformat() + "Z"
        if course_class.visibility_from
        else None,
        "is_visible": class_is_visible(course_class),
    }
    if include_links:
        payload["meet_link"] = course_class.meet_link
        payload["recording_link"] = decrypt_field(course_class.recording_link_enc)
    if include_resources:
        from app.services.course_resources import resource_payload, visible_payloads

        # A student only ever receives resources whose visibility date has passed
        # AND whose parent class is visible.
        if student_view and not class_is_visible(course_class):
            payload["resources"] = []
        elif student_view:
            payload["resources"] = visible_payloads(course_class.resources)
        else:
            payload["resources"] = [
                resource_payload(item) for item in course_class.resources
            ]
    return payload


def class_is_visible(course_class: CourseClass, now: Optional[datetime] = None) -> bool:
    moment = now or utcnow()
    return course_class.visibility_from is None or course_class.visibility_from <= moment


def find_class(db: Session, course_id: int, class_id: int) -> CourseClass:
    row = db.execute(
        select(CourseClass).where(
            CourseClass.id == class_id, CourseClass.course_id == course_id
        )
    ).scalar_one_or_none()
    if row is None:
        raise NotFound("Class not found.")
    return row
