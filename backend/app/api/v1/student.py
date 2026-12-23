"""Student area: purchases, topic-wise classes with Drive resources, and chat.

Access rules enforced here (never in the browser):
* a course room, its classes, its resources and its messages require an active
  enrollment for *that* course;
* a resource is only serialised once its ``visibility_from`` has passed and its
  parent class is visible;
* a student may edit/delete only their own message, and only inside the edit
  window; instructors and admins may moderate any message in their course.
"""
from __future__ import annotations

from datetime import timedelta
from typing import Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.db import get_db, utcnow
from app.core.deps import get_current_user, is_platform_admin
from app.core.errors import Forbidden, NotFound, ValidationError
from app.models.catalog import CourseBatch
from app.models.commerce import Enrollment
from app.models.identity import ROLE_INSTRUCTOR, User
from app.models.room import (
    AUTHOR_ADMIN,
    AUTHOR_INSTRUCTOR,
    AUTHOR_STUDENT,
    CourseChatRead,
    CourseClass,
    CourseMessage,
)
from app.services import course_access as access
from app.services.course_access import class_is_visible, class_payload, find_class
from app.services.course_resources import SHARING_NOTE, normalize_url

router = APIRouter(prefix="/me", tags=["Student"])

EDIT_WINDOW_MINUTES = 15
MAX_PAGE = 100


class MessageCreate(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


class MessagePatch(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


class MarkRead(BaseModel):
    last_read_message_id: int = Field(ge=0)


def _author_role(user: User, course) -> str:
    """A course owner or any instructor speaking in their own course."""
    if is_platform_admin(user):
        return AUTHOR_ADMIN
    if course.instructor_user_id == user.id or user.role_code == ROLE_INSTRUCTOR:
        return AUTHOR_INSTRUCTOR
    return AUTHOR_STUDENT


def _read_count(db: Session, message: CourseMessage) -> int:
    """How many other members have read up to this message."""
    stmt = select(func.count(CourseChatRead.id)).where(
        CourseChatRead.course_id == message.course_id,
        CourseChatRead.last_read_message_id >= message.id,
    )
    if message.author_user_id:
        stmt = stmt.where(CourseChatRead.user_id != message.author_user_id)
    return int(db.execute(stmt).scalar() or 0)


def _batch_read_counts(
    db: Session, course_id: int, messages: list[CourseMessage]
) -> dict[int, int]:
    """Compute read_by counts for an entire message batch with one query (avoids N+1)."""
    if not messages:
        return {}
    reads = db.execute(
        select(CourseChatRead.user_id, CourseChatRead.last_read_message_id).where(
            CourseChatRead.course_id == course_id
        )
    ).all()
    counts: dict[int, int] = {}
    for m in messages:
        counts[m.id] = sum(
            1
            for uid, last_read in reads
            if last_read >= m.id and (m.author_user_id is None or uid != m.author_user_id)
        )
    return counts


def _message_dict(
    db: Session,
    message: CourseMessage,
    *,
    viewer_id: Optional[int] = None,
    read_counts: Optional[dict[int, int]] = None,
) -> dict:
    deleted = message.deleted_at is not None
    read_by = (
        read_counts[message.id]
        if read_counts is not None and message.id in read_counts
        else _read_count(db, message)
    )
    return {
        "id": message.id,
        "author": message.author_name,
        "role": message.author_role,
        "body": "" if deleted else message.body,
        "is_pinned": message.is_pinned,
        "is_deleted": deleted,
        "is_mine": viewer_id is not None and message.author_user_id == viewer_id,
        "edited_at": message.edited_at.isoformat() + "Z" if message.edited_at else None,
        "created_at": message.created_at.isoformat() + "Z",
        "read_by": read_by,
    }


def _safe_external_url(raw: Optional[str]) -> Optional[str]:
    if not raw:
        return None
    try:
        return normalize_url(raw, "recording")
    except ValidationError:
        return None


def _cursor_for(db: Session, course_id: int, user_id: int) -> int:
    row = db.execute(
        select(CourseChatRead).where(
            CourseChatRead.course_id == course_id, CourseChatRead.user_id == user_id
        )
    ).scalar_one_or_none()
    return row.last_read_message_id if row else 0


def _unread_count(db: Session, course_id: int, user_id: int, cursor: int) -> int:
    stmt = select(func.count(CourseMessage.id)).where(
        CourseMessage.course_id == course_id,
        CourseMessage.id > cursor,
        CourseMessage.deleted_at.is_(None),
    )
    stmt = stmt.where(
        (CourseMessage.author_user_id.is_(None))
        | (CourseMessage.author_user_id != user_id)
    )
    return int(db.execute(stmt).scalar() or 0)


@router.get("/enrollments")
def my_enrollments(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    """Everything the student bought, with the state of each access channel."""
    now = utcnow()
    rows = db.execute(
        select(Enrollment)
        .where(
            Enrollment.user_id == user.id,
            Enrollment.status == "active",
            (Enrollment.access_expires_at.is_(None)) | (Enrollment.access_expires_at > now),
        )
        .order_by(Enrollment.enrolled_at.desc())
    ).scalars().all()

    items = []
    for enrollment in rows:
        course = enrollment.course
        if course is None:
            continue
        batch = db.get(CourseBatch, enrollment.batch_id) if enrollment.batch_id else None
        upcoming = access.next_class(db, course.id)
        cursor = _cursor_for(db, course.id, user.id)
        items.append(
            {
                "enrollment_id": enrollment.id,
                "course_id": course.id,
                "batch_id": enrollment.batch_id,
                "batch_name": batch.name if batch else None,
                "slug": course.slug,
                "title": course.title,
                "type": course.type,
                "duration": course.duration_label,
                "thumbnail": course.thumbnail_path,
                "enrolled_at": enrollment.enrolled_at.isoformat() + "Z",
                "access_expires_at": enrollment.access_expires_at.isoformat() + "Z"
                if enrollment.access_expires_at
                else None,
                "has_recording": bool(course.recording_drive_link_enc),
                "unread_messages": _unread_count(db, course.id, user.id, cursor),
                "next_class": access.class_payload(upcoming, include_links=False)
                if upcoming
                else None,
            }
        )
    expired_rows = db.execute(
        select(Enrollment)
        .where(
            Enrollment.user_id == user.id,
            Enrollment.status == "active",
            Enrollment.access_expires_at.is_not(None),
            Enrollment.access_expires_at <= now,
        )
        .order_by(Enrollment.access_expires_at.desc())
    ).scalars().all()
    expired_items = [
        {
            "enrollment_id": enr.id,
            "course_id": enr.course.id,
            "slug": enr.course.slug,
            "title": enr.course.title,
            "type": enr.course.type,
            "enrolled_at": enr.enrolled_at.isoformat() + "Z",
            "access_expires_at": enr.access_expires_at.isoformat() + "Z"
            if enr.access_expires_at
            else None,
            "status": "expired",
        }
        for enr in expired_rows
        if enr.course is not None
    ]
    return {"items": items, "count": len(items), "expired_items": expired_items}


@router.get("/classes")
def my_upcoming_classes(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    now = utcnow()
    enrolled = db.execute(
        select(Enrollment.course_id).where(
            Enrollment.user_id == user.id,
            Enrollment.status == "active",
            (Enrollment.access_expires_at.is_(None)) | (Enrollment.access_expires_at > now),
        )
    ).scalars().all()
    if not enrolled:
        return {"items": []}

    rows = db.execute(
        select(CourseClass)
        .where(CourseClass.course_id.in_(enrolled), CourseClass.starts_at >= utcnow())
        .order_by(CourseClass.starts_at)
        .limit(30)
    ).scalars().all()

    return {
        "items": [
            {
                **class_payload(
                    row, include_links=True, include_resources=True, student_view=True
                ),
                "course": row.course.title if row.course else None,
            }
            for row in rows
        ]
    }



@router.get("/courses/{slug}")
def course_room(
    slug: str,
    after_id: Optional[int] = Query(default=None, ge=1),
    before_id: Optional[int] = Query(default=None, ge=1),
    limit: int = Query(default=50, ge=1, le=MAX_PAGE),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Access links + schedule + resources + wall, for a verified purchaser only."""
    course, enrollment = access.find_room_course(db, user, slug)

    classes = db.execute(
        select(CourseClass)
        .where(CourseClass.course_id == course.id)
        .order_by(CourseClass.starts_at)
        .limit(100)
    ).scalars().all()

    # Newest-first page, then reversed for display; `has_more` drives the
    # "load older" button without a second query.
    stmt = select(CourseMessage).where(CourseMessage.course_id == course.id, CourseMessage.deleted_at.is_(None))
    if after_id:
        stmt = stmt.where(CourseMessage.id > after_id).order_by(CourseMessage.id.asc())
    elif before_id:
        stmt = stmt.where(CourseMessage.id < before_id).order_by(CourseMessage.id.desc())
    else:
        stmt = stmt.order_by(CourseMessage.id.desc())
    messages = db.execute(stmt.limit(limit + 1)).scalars().all()
    has_more = len(messages) > limit
    messages = messages[:limit]
    if not after_id:
        messages = list(reversed(messages))

    pinned = db.execute(
        select(CourseMessage)
        .where(
            CourseMessage.course_id == course.id,
            CourseMessage.is_pinned.is_(True),
            CourseMessage.deleted_at.is_(None),
        )
        .order_by(CourseMessage.pinned_at.desc(), CourseMessage.id.desc())
        .limit(20)
    ).scalars().all()

    cursor = _cursor_for(db, course.id, user.id)
    upcoming = access.next_class(db, course.id)
    instructor_user = db.get(User, course.instructor_user_id) if course.instructor_user_id else None
    msg_reads = _batch_read_counts(db, course.id, messages)
    pin_reads = _batch_read_counts(db, course.id, pinned)

    is_recorded = course.type == "recorded"

    course_materials = []
    for mat in sorted(
        course.materials, key=lambda x: (not bool(x.is_pinned), x.sort_order, x.id)
    ):
        if mat.kind == "recording" and not is_recorded:
            continue
        ext = _safe_external_url(mat.external_url)
        download_url = (
            f"/api/v1/courses/{course.slug}/materials/{mat.id}?type={course.type}"
            if mat.storage_path
            else None
        )
        course_materials.append(
            {
                "id": mat.id,
                "title": mat.title,
                "kind": mat.kind,
                "description": mat.description,
                "external_url": ext,
                "download_url": download_url,
                "is_pinned": bool(mat.is_pinned),
                "sharing_note": SHARING_NOTE if ext else None,
            }
        )

    serialized_classes = []
    for row in classes:
        cp = class_payload(row, include_links=True, include_resources=True, student_view=True)
        if not is_recorded and isinstance(cp.get("resources"), list):
            cp["resources"] = [r for r in cp["resources"] if r.get("type") != "recording"]
        serialized_classes.append(cp)

    return {
        "course": {
            "slug": course.slug,
            "title": course.title,
            "type": "recorded" if course.type == "self_paced" else course.type,
            "duration": course.duration_label,
            "thumbnail": course.thumbnail_path,
            "overview": course.overview,
            "curriculum": course.curriculum_json or [],
            "lms_video_enabled": is_recorded,
            "group_chat_enabled": True,
            "instructor_name": course.instructor_name
            or (instructor_user.full_name if instructor_user else "Nitya CloudTech Faculty"),
        },
        "access": {
            "recording_drive_link": access.drive_link_for(course) if is_recorded else None,
            "whatsapp_link": access.whatsapp_link_for(db, course, enrollment)
            if enrollment is not None
            else (course.batch_whatsapp_link or course.whatsapp_link),
            "next_meet_link": upcoming.meet_link if upcoming else None,
            "sharing_note": SHARING_NOTE,
        },
        "course_materials": course_materials,
        "classes": serialized_classes,
        "messages": [
            _message_dict(db, m, viewer_id=user.id, read_counts=msg_reads) for m in messages
        ],
        "pinned": [
            _message_dict(db, m, viewer_id=user.id, read_counts=pin_reads) for m in pinned
        ],
        "seen_through": cursor,
        "unread": _unread_count(db, course.id, user.id, cursor),
        "has_more": has_more,
        "viewer": {"id": user.id, "role": _author_role(user, course)},
    }



@router.get("/courses/{slug}/classes/{class_id}")
def class_detail(
    slug: str,
    class_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """One topic-wise class with every resource the student is allowed to see."""
    course, _ = access.find_room_course(db, user, slug)
    course_class = find_class(db, course.id, class_id)
    if not class_is_visible(course_class):
        raise NotFound("Class not found.")

    payload = class_payload(
        course_class, include_links=True, include_resources=True, student_view=True
    )
    payload["course"] = {"slug": course.slug, "title": course.title}
    return payload


@router.post("/courses/{slug}/messages", status_code=201)
def post_message(
    slug: str,
    payload: MessageCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    course, _ = access.find_room_course(db, user, slug)
    body = payload.body.strip()
    if not body:
        raise ValidationError("Write a message first.")

    role = _author_role(user, course)
    message = CourseMessage(
        course_id=course.id,
        author_user_id=user.id,
        author_name="Nitya CloudTech"
        if role == AUTHOR_ADMIN
        else (user.full_name or "Member"),
        author_role=role,
        body=body,
    )
    db.add(message)
    db.commit()
    db.refresh(message)
    return _message_dict(db, message, viewer_id=user.id)


@router.patch("/courses/{slug}/messages/{message_id}")
def edit_message(
    slug: str,
    message_id: int,
    payload: MessagePatch,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    course, _ = access.find_room_course(db, user, slug)
    message = db.execute(
        select(CourseMessage).where(
            CourseMessage.id == message_id, CourseMessage.course_id == course.id
        )
    ).scalar_one_or_none()
    if message is None or message.deleted_at is not None:
        raise NotFound("Message not found.")

    moderator = is_platform_admin(user) or course.instructor_user_id == user.id
    if message.author_user_id != user.id and not moderator:
        raise Forbidden("You can only edit your own messages.")
    if (
        message.author_user_id == user.id
        and not moderator
        and message.created_at < utcnow() - timedelta(minutes=EDIT_WINDOW_MINUTES)
    ):
        raise Forbidden(
            f"Messages can only be edited within {EDIT_WINDOW_MINUTES} minutes."
        )

    body = payload.body.strip()
    if not body:
        raise ValidationError("Write a message first.")
    message.body = body
    message.edited_at = utcnow()
    db.commit()
    db.refresh(message)
    return _message_dict(db, message, viewer_id=user.id)



@router.delete("/courses/{slug}/messages/{message_id}")
def delete_message(
    slug: str,
    message_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Soft delete: the row stays for moderation and audit purposes."""
    course, _ = access.find_room_course(db, user, slug)
    message = db.execute(
        select(CourseMessage).where(
            CourseMessage.id == message_id, CourseMessage.course_id == course.id
        )
    ).scalar_one_or_none()
    if message is None or message.deleted_at is not None:
        raise NotFound("Message not found.")

    moderator = is_platform_admin(user) or course.instructor_user_id == user.id
    if message.author_user_id != user.id and not moderator:
        raise Forbidden("You can only delete your own messages.")
    if (
        message.author_user_id == user.id
        and not moderator
        and message.created_at < utcnow() - timedelta(minutes=EDIT_WINDOW_MINUTES)
    ):
        raise Forbidden(
            f"Messages can only be deleted within {EDIT_WINDOW_MINUTES} minutes."
        )

    from app.services import chat_service

    chat_service.permanently_delete_message(db, message)
    db.commit()
    return {"success": True, "deleted_id": message_id}


@router.post("/courses/{slug}/read")
def mark_read(
    slug: str,
    payload: MarkRead,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Advance this member's read cursor (never moves backwards)."""
    course, _ = access.find_room_course(db, user, slug)
    row = db.execute(
        select(CourseChatRead).where(
            CourseChatRead.course_id == course.id, CourseChatRead.user_id == user.id
        )
    ).scalar_one_or_none()

    if row is None:
        row = CourseChatRead(
            course_id=course.id,
            user_id=user.id,
            last_read_message_id=payload.last_read_message_id,
        )
        db.add(row)
    elif payload.last_read_message_id > row.last_read_message_id:
        row.last_read_message_id = payload.last_read_message_id
    db.commit()

    return {
        "seen_through": row.last_read_message_id,
        "unread": _unread_count(db, course.id, user.id, row.last_read_message_id),
    }


@router.get("/courses/{slug}/messages")
def list_messages(
    slug: str,
    after_id: Optional[int] = Query(default=None, ge=1),
    before_id: Optional[int] = Query(default=None, ge=1),
    limit: int = Query(default=50, ge=1, le=MAX_PAGE),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Polling fallback when the WebSocket is unavailable, and load-older pages."""
    course, _ = access.find_room_course(db, user, slug)

    stmt = select(CourseMessage).where(CourseMessage.course_id == course.id, CourseMessage.deleted_at.is_(None))
    if after_id:
        stmt = stmt.where(CourseMessage.id > after_id).order_by(CourseMessage.id.asc())
    elif before_id:
        stmt = stmt.where(CourseMessage.id < before_id).order_by(CourseMessage.id.desc())
    else:
        stmt = stmt.order_by(CourseMessage.id.desc())
    rows = db.execute(stmt.limit(limit + 1)).scalars().all()
    has_more = len(rows) > limit
    rows = rows[:limit]
    if not after_id:
        rows = list(reversed(rows))

    cursor = _cursor_for(db, course.id, user.id)
    batch_reads = _batch_read_counts(db, course.id, rows)
    return {
        "items": [
            _message_dict(db, row, viewer_id=user.id, read_counts=batch_reads)
            for row in rows
        ],
        "has_more": has_more,
        "unread": _unread_count(db, course.id, user.id, cursor),
        "server_time": utcnow().isoformat() + "Z",
    }



@router.post("/courses/{slug}/socket-ticket")
def socket_ticket(
    slug: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Mint a 90-second ticket the browser uses to open the chat WebSocket.

    The access token lives in an httpOnly cookie, so JavaScript cannot read it.
    This ticket is scoped to one course and cannot be used on the REST API.
    """
    from app.core.security import create_ws_ticket

    course, _ = access.find_room_course(db, user, slug)
    return {
        "ticket": create_ws_ticket(user.id, course.id, ttl_seconds=90),
        "expires_in": 90,
        "course_slug": course.slug,
        "socket_path": f"/api/v1/ws/courses/{course.slug}",
    }

