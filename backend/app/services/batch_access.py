"""Batch-scoped authorization helpers for Admins, Instructors, and Students."""
from __future__ import annotations

from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import utcnow
from app.core.deps import is_platform_admin
from app.core.errors import Forbidden, NotFound
from app.models.catalog import Course, CourseBatch
from app.models.commerce import Enrollment
from app.models.identity import ROLE_INSTRUCTOR, User
from app.models.room import (
    AUTHOR_ADMIN,
    AUTHOR_INSTRUCTOR,
    AUTHOR_STUDENT,
    ChatRoom,
)


def instructor_batch_ids(db: Session, user_id: int) -> set[int]:
    """Return batch IDs explicitly assigned to this instructor or inherited from owned courses."""
    direct = set(
        db.execute(
            select(CourseBatch.id).where(CourseBatch.instructor_user_id == user_id)
        ).scalars().all()
    )
    owned_course_ids = set(
        db.execute(
            select(Course.id).where(Course.instructor_user_id == user_id)
        ).scalars().all()
    )
    if owned_course_ids:
        inherited = db.execute(
            select(CourseBatch.id).where(
                CourseBatch.course_id.in_(owned_course_ids),
                CourseBatch.instructor_user_id.is_(None),
            )
        ).scalars().all()
        direct.update(inherited)
    return direct


def instructor_course_ids(db: Session, user_id: int) -> set[int]:
    owned = set(
        db.execute(select(Course.id).where(Course.instructor_user_id == user_id))
        .scalars()
        .all()
    )
    via_batch = set(
        db.execute(
            select(CourseBatch.course_id).where(CourseBatch.instructor_user_id == user_id)
        )
        .scalars()
        .all()
    )
    return owned | via_batch


def can_manage_course(db: Session, user: User, course: Course) -> bool:
    if is_platform_admin(user):
        return True
    if user.role_code != ROLE_INSTRUCTOR:
        return False
    if course.instructor_user_id == user.id:
        return True
    assigned = db.execute(
        select(CourseBatch.id).where(
            CourseBatch.course_id == course.id,
            CourseBatch.instructor_user_id == user.id,
        )
    ).first()
    return assigned is not None


def can_manage_batch(db: Session, user: User, course: Course, batch: Optional[CourseBatch]) -> bool:
    if is_platform_admin(user):
        return True
    if user.role_code != ROLE_INSTRUCTOR:
        return False
    if batch is None:
        return course.instructor_user_id == user.id
    if batch.instructor_user_id is not None:
        return batch.instructor_user_id == user.id
    return course.instructor_user_id == user.id


def active_student_enrollments(
    db: Session, user_id: int, course_id: Optional[int] = None
) -> list[Enrollment]:
    now = utcnow()
    q = select(Enrollment).where(
        Enrollment.user_id == user_id,
        Enrollment.status == "active",
        (Enrollment.access_expires_at.is_(None)) | (Enrollment.access_expires_at > now),
    )
    if course_id is not None:
        q = q.where(Enrollment.course_id == course_id)
    return list(db.execute(q).scalars().all())


def ensure_chat_room(
    db: Session, course: Course, batch: Optional[CourseBatch] = None
) -> ChatRoom:
    """Get or create the canonical batch-scoped (or course-default) chat room."""
    if batch is not None:
        slug = f"course-{course.id}-batch-{batch.id}"
        title = f"{course.title} — {batch.name}"
        room_type = "batch"
        batch_id = batch.id
    else:
        slug = f"course-{course.id}-general"
        title = f"{course.title} — Cohort Chat"
        room_type = "course"
        batch_id = None

    room = db.execute(select(ChatRoom).where(ChatRoom.slug == slug)).scalar_one_or_none()
    if room is not None:
        return room

    room = ChatRoom(
        course_id=course.id,
        batch_id=batch_id,
        slug=slug,
        title=title[:160],
        room_type=room_type,
    )
    db.add(room)
    db.commit()
    db.refresh(room)
    return room


def sync_user_rooms(db: Session, user: User) -> list[ChatRoom]:
    """Ensure rooms exist for all courses/batches visible to this user and return them."""
    if is_platform_admin(user):
        courses = db.execute(select(Course).where(Course.status != "archived")).scalars().all()
        batches = db.execute(select(CourseBatch)).scalars().all()
        course_map = {c.id: c for c in courses}
        for course in courses:
            ensure_chat_room(db, course, None)
        for batch in batches:
            if batch.course_id in course_map:
                ensure_chat_room(db, course_map[batch.course_id], batch)
        return list(
            db.execute(select(ChatRoom).order_by(ChatRoom.course_id, ChatRoom.batch_id.is_(None).desc(), ChatRoom.id))
            .scalars()
            .all()
        )

    if user.role_code == ROLE_INSTRUCTOR:
        rooms: list[ChatRoom] = []
        seen: set[int] = set()
        owned_courses = db.execute(
            select(Course).where(Course.instructor_user_id == user.id, Course.status != "archived")
        ).scalars().all()
        for c in owned_courses:
            r = ensure_chat_room(db, c, None)
            if r.id not in seen:
                rooms.append(r)
                seen.add(r.id)
            batches = db.execute(
                select(CourseBatch).where(
                    CourseBatch.course_id == c.id,
                    (CourseBatch.instructor_user_id.is_(None))
                    | (CourseBatch.instructor_user_id == user.id),
                )
            ).scalars().all()
            for b in batches:
                rb = ensure_chat_room(db, c, b)
                if rb.id not in seen:
                    rooms.append(rb)
                    seen.add(rb.id)

        assigned_batches = db.execute(
            select(CourseBatch).where(CourseBatch.instructor_user_id == user.id)
        ).scalars().all()
        for b in assigned_batches:
            c = db.get(Course, b.course_id)
            if c and c.status != "archived":
                rb = ensure_chat_room(db, c, b)
                if rb.id not in seen:
                    rooms.append(rb)
                    seen.add(rb.id)
        return rooms

    # Student: strictly scoped to active enrollments and their exact batch_id (if assigned).
    enrollments = active_student_enrollments(db, user.id)
    rooms = []
    seen = set()
    for enr in enrollments:
        course = db.get(Course, enr.course_id)
        if course is None or course.status == "archived":
            continue
        batch = db.get(CourseBatch, enr.batch_id) if enr.batch_id else None
        room = ensure_chat_room(db, course, batch)
        if room.id not in seen:
            rooms.append(room)
            seen.add(room.id)
    return rooms


def user_can_access_room(db: Session, user: User, room: ChatRoom) -> bool:
    course = db.get(Course, room.course_id)
    if course is None or course.status == "archived":
        return False
    if is_platform_admin(user):
        return True
    batch = db.get(CourseBatch, room.batch_id) if room.batch_id else None
    if user.role_code == ROLE_INSTRUCTOR:
        return can_manage_batch(db, user, course, batch)

    enrollments = active_student_enrollments(db, user.id, course_id=course.id)
    if not enrollments:
        return False
    if room.batch_id is None:
        return any(e.batch_id is None for e in enrollments)
    return any(e.batch_id == room.batch_id for e in enrollments)


def authorize_room(db: Session, user: User, room_id: int) -> ChatRoom:
    room = db.get(ChatRoom, room_id)
    if room is None:
        raise NotFound("Chat room not found.")
    if not user_can_access_room(db, user, room):
        raise Forbidden("You do not have access to this batch chat room.")
    return room


def derive_author_role(db: Session, user: User, room: ChatRoom) -> str:
    """Strictly derive sender badge role on the server — never trust client input."""
    if is_platform_admin(user):
        return AUTHOR_ADMIN
    if user.role_code == ROLE_INSTRUCTOR:
        course = db.get(Course, room.course_id)
        batch = db.get(CourseBatch, room.batch_id) if room.batch_id else None
        if course and can_manage_batch(db, user, course, batch):
            return AUTHOR_INSTRUCTOR
    return AUTHOR_STUDENT
