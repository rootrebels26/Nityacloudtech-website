"""Secure batch group chat & magic-byte validated attachment storage."""
from __future__ import annotations

import hashlib
import io
import os
import re
import uuid
import zipfile
from pathlib import Path
from typing import Optional

from fastapi import UploadFile
from sqlalchemy import delete, desc, func, or_, select, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import utcnow
from app.core.errors import Forbidden, NotFound, ValidationError
from app.models.catalog import Course, CourseBatch
from app.models.commerce import Enrollment
from app.models.identity import User
from app.models.lms import StudentNotification
from app.models.room import (
    AUTHOR_ADMIN,
    AUTHOR_INSTRUCTOR,
    ChatAttachment,
    ChatRoom,
    ChatRoomRead,
    CourseMessage,
)
from app.services.batch_access import (
    can_manage_batch,
    derive_author_role,
    user_can_access_room,
)

BLOCKED_EXTENSIONS = {
    ".exe",
    ".bat",
    ".cmd",
    ".com",
    ".msi",
    ".scr",
    ".ps1",
    ".sh",
    ".js",
    ".mjs",
    ".cjs",
    ".html",
    ".htm",
    ".svg",
    ".php",
    ".py",
    ".rb",
    ".pl",
    ".jar",
    ".dll",
    ".so",
}

ALLOWED_CHAT_TYPES = {
    ".png": ("image/png", "image"),
    ".jpg": ("image/jpeg", "image"),
    ".jpeg": ("image/jpeg", "image"),
    ".webp": ("image/webp", "image"),
    ".pdf": ("application/pdf", "document"),
    ".docx": (
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "document",
    ),
    ".pptx": (
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "document",
    ),
    ".xlsx": (
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "document",
    ),
}

UNSAFE_CHARS = re.compile(r"[^a-zA-Z0-9._-]+")


def _attachments_dir() -> Path:
    root = Path(settings.UPLOAD_DIR).resolve() / "chat_attachments"
    root.mkdir(parents=True, exist_ok=True)
    return root


def sanitize_attachment_name(filename: str) -> str:
    base = Path(filename or "attachment").name.strip()
    cleaned = UNSAFE_CHARS.sub("_", base).strip("._")
    return cleaned[:120] or "attachment"


def _inspect_signature(ext: str, content: bytes) -> bool:
    if ext == ".png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if ext in (".jpg", ".jpeg"):
        return content.startswith(b"\xff\xd8\xff")
    if ext == ".webp":
        return len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP"
    if ext == ".pdf":
        return content.startswith(b"%PDF-")
    if ext in (".docx", ".pptx", ".xlsx"):
        if not content.startswith(b"PK\x03\x04"):
            return False
        try:
            with zipfile.ZipFile(io.BytesIO(content)) as zf:
                names = set(zf.namelist())
                if "[Content_Types].xml" not in names:
                    return False
                prefix = {".docx": "word/", ".pptx": "ppt/", ".xlsx": "xl/"}[ext]
                return any(n.startswith(prefix) for n in names)
        except Exception:
            return False
    return False


def validate_and_store_attachment(
    db: Session,
    user: User,
    room: ChatRoom,
    upload: UploadFile,
    content: bytes,
) -> ChatAttachment:
    """Strictly verify extension, block executables/SVG/HTML, check magic bytes, and save privately."""
    if not content:
        raise ValidationError("Uploaded attachment is empty.")
    max_bytes = max(1, settings.MAX_UPLOAD_MB) * 1024 * 1024
    if len(content) > max_bytes:
        raise ValidationError(f"Attachment exceeds {settings.MAX_UPLOAD_MB} MB limit.")

    raw_name = Path(upload.filename or "file").name
    ext = os.path.splitext(raw_name)[1].lower()
    if not ext or ext in BLOCKED_EXTENSIONS:
        raise ValidationError(
            "Unsupported or unsafe file type. Allowed: PNG, JPG, WebP, PDF, DOCX, PPTX, XLSX."
        )
    if ext not in ALLOWED_CHAT_TYPES:
        raise ValidationError(
            "Unsupported file extension. Allowed: PNG, JPG, WebP, PDF, DOCX, PPTX, XLSX."
        )
    if not _inspect_signature(ext, content):
        raise ValidationError(
            f"File signature does not match extension {ext}. Spoofed files are rejected."
        )

    canonical_mime, file_kind = ALLOWED_CHAT_TYPES[ext]
    safe_original = sanitize_attachment_name(raw_name)
    stored_name = f"{uuid.uuid4().hex}{ext}"
    target = (_attachments_dir() / stored_name).resolve()
    if _attachments_dir() not in target.parents:
        raise ValidationError("Invalid attachment storage path.")

    target.write_bytes(content)
    digest = hashlib.sha256(content).hexdigest()

    att = ChatAttachment(
        room_id=room.id,
        course_id=room.course_id,
        batch_id=room.batch_id,
        uploader_user_id=user.id,
        original_filename=safe_original,
        stored_filename=stored_name,
        storage_path=str(target),
        mime_type=canonical_mime,
        extension=ext,
        size_bytes=len(content),
        sha256=digest,
        file_kind=file_kind,
    )
    db.add(att)
    db.commit()
    db.refresh(att)
    return att


def attachment_payload(att: ChatAttachment) -> dict:
    return {
        "id": att.id,
        "original_filename": att.original_filename,
        "mime_type": att.mime_type,
        "extension": att.extension,
        "size_bytes": att.size_bytes,
        "file_kind": att.file_kind,
        "download_url": f"/chat/attachments/{att.id}/download",
        "created_at": att.created_at.isoformat() + "Z",
    }


def message_payload(
    msg: CourseMessage,
    viewer_id: int,
    attachments: Optional[list[ChatAttachment]] = None,
    seen_max: int = 0,
) -> dict:
    deleted = msg.deleted_at is not None
    return {
        "id": msg.id,
        "room_id": msg.room_id,
        "course_id": msg.course_id,
        "batch_id": msg.batch_id,
        "reply_to_id": msg.reply_to_id,
        "author": msg.author_name,
        "role": msg.author_role,
        "message_type": msg.message_type,
        "body": "Message removed by moderator." if (deleted and msg.moderated_by_user_id) else ("Message removed." if deleted else msg.body),
        "is_pinned": msg.is_pinned and not deleted,
        "is_deleted": deleted,
        "moderated": bool(msg.moderated_by_user_id),
        "is_mine": msg.author_user_id == viewer_id,
        "attachments": [] if deleted else [attachment_payload(a) for a in (attachments or [])],
        "edited_at": msg.edited_at.isoformat() + "Z" if msg.edited_at else None,
        "created_at": msg.created_at.isoformat() + "Z",
        "read_by": 1 if (not deleted and seen_max >= msg.id) else 0,
    }


def list_room_messages(
    db: Session,
    user: User,
    room: ChatRoom,
    *,
    before_id: Optional[int] = None,
    query_text: Optional[str] = None,
    limit: int = 50,
) -> dict:
    base_filter = [
        (CourseMessage.room_id == room.id)
        if room.batch_id is not None
        else or_(
            CourseMessage.room_id == room.id,
            (CourseMessage.course_id == room.course_id) & (CourseMessage.room_id.is_(None)),
        ),
        CourseMessage.deleted_at.is_(None),
    ]

    stmt = select(CourseMessage).where(*base_filter)
    if before_id:
        stmt = stmt.where(CourseMessage.id < before_id)
    if query_text and query_text.strip():
        needle = f"%{query_text.strip()}%"
        stmt = stmt.where(CourseMessage.deleted_at.is_(None), CourseMessage.body.ilike(needle))

    rows = db.execute(
        stmt.order_by(desc(CourseMessage.id)).limit(limit + 1)
    ).scalars().all()
    has_more = len(rows) > limit
    rows = list(reversed(rows[:limit]))

    pinned_rows = db.execute(
        select(CourseMessage)
        .where(*base_filter, CourseMessage.is_pinned.is_(True), CourseMessage.deleted_at.is_(None))
        .order_by(desc(CourseMessage.pinned_at), desc(CourseMessage.id))
        .limit(10)
    ).scalars().all()

    all_ids = {m.id for m in rows} | {m.id for m in pinned_rows}
    att_map: dict[int, list[ChatAttachment]] = {}
    if all_ids:
        atts = db.execute(
            select(ChatAttachment).where(ChatAttachment.message_id.in_(all_ids))
        ).scalars().all()
        for a in atts:
            if a.message_id:
                att_map.setdefault(a.message_id, []).append(a)

    # Read receipts: max cursor of OTHER members in this room.
    seen_max = (
        db.execute(
            select(func.coalesce(func.max(ChatRoomRead.last_read_message_id), 0)).where(
                ChatRoomRead.room_id == room.id,
                ChatRoomRead.user_id != user.id,
            )
        ).scalar_one()
        or 0
    )

    latest_id = rows[-1].id if rows else 0
    if latest_id > 0:
        mark_room_read(db, room.id, user.id, latest_id)

    return {
        "room": room_summary(db, user, room),
        "messages": [
            message_payload(m, user.id, att_map.get(m.id), seen_max=int(seen_max))
            for m in rows
        ],
        "pinned": [
            message_payload(m, user.id, att_map.get(m.id), seen_max=int(seen_max))
            for m in pinned_rows
        ],
        "has_more": has_more,
        "seen_through": int(seen_max),
    }


def mark_room_read(db: Session, room_id: int, user_id: int, up_to_id: int) -> None:
    row = db.execute(
        select(ChatRoomRead).where(
            ChatRoomRead.room_id == room_id,
            ChatRoomRead.user_id == user_id,
        )
    ).scalar_one_or_none()
    if row is None:
        db.add(ChatRoomRead(room_id=room_id, user_id=user_id, last_read_message_id=up_to_id))
        db.commit()
    elif up_to_id > row.last_read_message_id:
        row.last_read_message_id = up_to_id
        db.commit()


def create_room_message(
    db: Session,
    user: User,
    room: ChatRoom,
    *,
    body: str,
    attachment_ids: Optional[list[int]] = None,
    reply_to_id: Optional[int] = None,
    is_pinned: bool = False,
    message_type: str = "text",
) -> dict:
    clean_body = (body or "").strip()
    att_ids = [int(a) for a in (attachment_ids or []) if int(a) > 0]
    if not clean_body and not att_ids:
        raise ValidationError("Enter a message or attach a file.")

    author_role = derive_author_role(db, user, room)
    is_mod = author_role in (AUTHOR_ADMIN, AUTHOR_INSTRUCTOR)

    if room.is_locked and not is_mod:
        raise Forbidden("This chat room is locked for announcements by instructors/admins.")
    if (is_pinned or message_type == "announcement") and not is_mod:
        raise Forbidden("Only admins and assigned instructors can pin or post announcements.")

    attached: list[ChatAttachment] = []
    if att_ids:
        attached = db.execute(
            select(ChatAttachment).where(
                ChatAttachment.id.in_(att_ids),
                ChatAttachment.room_id == room.id,
                ChatAttachment.uploader_user_id == user.id,
                ChatAttachment.message_id.is_(None),
            )
        ).scalars().all()
        if len(attached) != len(set(att_ids)):
            raise ValidationError("One or more attachments are invalid or already linked.")
        if not clean_body:
            clean_body = f"Shared {len(attached)} attachment(s)"

    msg = CourseMessage(
        course_id=room.course_id,
        room_id=room.id,
        batch_id=room.batch_id,
        reply_to_id=reply_to_id,
        author_user_id=user.id,
        author_name=user.full_name,
        author_role=author_role,
        message_type="announcement" if (message_type == "announcement" and is_mod) else ("attachment" if attached else "text"),
        body=clean_body[:4000],
        is_pinned=bool(is_pinned and is_mod),
        pinned_at=utcnow() if (is_pinned and is_mod) else None,
    )
    db.add(msg)
    db.flush()

    for att in attached:
        att.message_id = msg.id

    course = db.get(Course, room.course_id)
    batch = db.get(CourseBatch, room.batch_id) if room.batch_id else None
    room_label = (
        f"{course.title} · {batch.name}"
        if course and batch
        else (batch.name if batch else (course.title if course else "Batch chat"))
    )
    enroll_stmt = select(Enrollment.user_id).where(
        Enrollment.course_id == room.course_id,
        Enrollment.status == "active",
        Enrollment.user_id != user.id,
    )
    if room.batch_id is not None:
        enroll_stmt = enroll_stmt.where(Enrollment.batch_id == room.batch_id)
    recipient_ids = set(db.execute(enroll_stmt).scalars().all())
    sender_name = (user.full_name or user.email or "Someone").strip()
    for uid in recipient_ids:
        db.add(
            StudentNotification(
                user_id=uid,
                kind="chat",
                title=f"New message in {room_label}"[:160],
                body=f"{sender_name}: {clean_body[:140]}",
                link_url="/dashboard/chat",
            )
        )

    db.commit()
    db.refresh(msg)
    mark_room_read(db, room.id, user.id, msg.id)
    return message_payload(msg, user.id, attached, seen_max=0)


def room_summary(db: Session, user: User, room: ChatRoom) -> dict:
    course = db.get(Course, room.course_id)
    batch = db.get(CourseBatch, room.batch_id) if room.batch_id else None
    base_filter = [
        (CourseMessage.room_id == room.id)
        if room.batch_id is not None
        else or_(
            CourseMessage.room_id == room.id,
            (CourseMessage.course_id == room.course_id) & (CourseMessage.room_id.is_(None)),
        ),
        CourseMessage.deleted_at.is_(None),
    ]
    last_msg = db.execute(
        select(CourseMessage).where(*base_filter).order_by(desc(CourseMessage.id)).limit(1)
    ).scalar_one_or_none()

    cursor = db.execute(
        select(ChatRoomRead.last_read_message_id).where(
            ChatRoomRead.room_id == room.id,
            ChatRoomRead.user_id == user.id,
        )
    ).scalar_one_or_none() or 0

    unread = db.execute(
        select(func.count(CourseMessage.id)).where(
            *base_filter,
            CourseMessage.id > cursor,
            CourseMessage.author_user_id != user.id,
        )
    ).scalar_one()

    can_mod = bool(
        course
        and (
            user.role_code in ("SUPER_ADMIN", "ADMIN")
            or can_manage_batch(db, user, course, batch)
        )
    )
    return {
        "id": room.id,
        "slug": room.slug,
        "title": room.title,
        "room_type": room.room_type,
        "course_id": room.course_id,
        "course_slug": course.slug if course else None,
        "course_title": course.title if course else None,
        "batch_id": room.batch_id,
        "batch_name": batch.name if batch else None,
        "is_locked": room.is_locked,
        "can_moderate": can_mod,
        "is_admin": user.role_code in ("SUPER_ADMIN", "ADMIN"),
        "unread": int(unread or 0),
        "last_message": {
            "id": last_msg.id,
            "author": last_msg.author_name,
            "role": last_msg.author_role,
            "body": last_msg.body[:120],
            "created_at": last_msg.created_at.isoformat() + "Z",
        }
        if last_msg
        else None,
    }


def authorize_attachment_download(db: Session, user: User, attachment_id: int) -> ChatAttachment:
    att = db.get(ChatAttachment, attachment_id)
    if att is None:
        raise NotFound("Attachment not found.")
    if att.room_id:
        room = db.get(ChatRoom, att.room_id)
        if room is None or not user_can_access_room(db, user, room):
            raise Forbidden("You do not have permission to download this attachment.")
    else:
        # Legacy fallback check
        enr = db.execute(
            select(Enrollment).where(
                Enrollment.course_id == att.course_id,
                Enrollment.user_id == user.id,
                Enrollment.status == "active",
            )
        ).first()
        if enr is None and user.role_code not in ("SUPER_ADMIN", "ADMIN"):
            raise Forbidden("You do not have permission to download this attachment.")
    if not os.path.isfile(att.storage_path):
        raise NotFound("Attachment file missing from storage.")
    return att


def _unlink_attachments(attachments: list[ChatAttachment]) -> None:
    root = _attachments_dir().resolve()
    for att in attachments:
        if not att.storage_path:
            continue
        p = Path(att.storage_path).resolve()
        if root in p.parents or p.parent == root:
            p.unlink(missing_ok=True)


def permanently_delete_message(db: Session, msg: CourseMessage) -> None:
    """Permanently delete a chat message and its attachments from the database."""
    db.execute(
        update(CourseMessage).where(CourseMessage.reply_to_id == msg.id).values(reply_to_id=None)
    )
    atts = db.execute(select(ChatAttachment).where(ChatAttachment.message_id == msg.id)).scalars().all()
    _unlink_attachments(atts)
    db.execute(delete(ChatAttachment).where(ChatAttachment.message_id == msg.id))
    db.delete(msg)


def permanently_clear_room_messages(db: Session, room: ChatRoom) -> int:
    """Admin-only: permanently delete all messages & attachments in a chat room."""
    msg_filter = (
        (CourseMessage.room_id == room.id)
        if room.batch_id is not None
        else or_(
            CourseMessage.room_id == room.id,
            (CourseMessage.course_id == room.course_id) & (CourseMessage.room_id.is_(None)),
        )
    )
    msg_ids = db.execute(select(CourseMessage.id).where(msg_filter)).scalars().all()
    att_filter = (
        or_(ChatAttachment.room_id == room.id, ChatAttachment.message_id.in_(msg_ids))
        if msg_ids
        else (ChatAttachment.room_id == room.id)
    )
    atts = db.execute(select(ChatAttachment).where(att_filter)).scalars().all()
    _unlink_attachments(atts)
    db.execute(delete(ChatAttachment).where(att_filter))
    if msg_ids:
        db.execute(
            update(CourseMessage).where(CourseMessage.reply_to_id.in_(msg_ids)).values(reply_to_id=None)
        )
    res = db.execute(delete(CourseMessage).where(msg_filter))
    db.execute(update(ChatRoomRead).where(ChatRoomRead.room_id == room.id).values(last_read_message_id=0))
    return int(res.rowcount or 0)


def permanently_delete_room(db: Session, room: ChatRoom) -> None:
    """Admin-only: permanently delete a chat room along with all its messages & attachments."""
    permanently_clear_room_messages(db, room)
    db.execute(delete(ChatRoomRead).where(ChatRoomRead.room_id == room.id))
    db.delete(room)
