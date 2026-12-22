"""Batch-scoped Group Chat Rooms & Authorized Private Attachment API."""
from __future__ import annotations

import os
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Query, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1 import chat_ws
from app.core.db import get_db, utcnow
from app.core.deps import get_current_user, require_admin
from app.core.errors import Forbidden, NotFound
from app.models.catalog import Course, CourseBatch
from app.models.identity import User
from app.models.room import AUTHOR_ADMIN, AUTHOR_INSTRUCTOR, ChatRoom, CourseMessage
from app.services import batch_access, chat_service

router = APIRouter(prefix="/chat", tags=["Group Chat"])


class RoomMessageCreate(BaseModel):
    body: str = Field(default="", max_length=4000)
    attachment_ids: List[int] = Field(default_factory=list, max_length=10)
    reply_to_id: Optional[int] = Field(default=None, ge=1)
    is_pinned: bool = False
    message_type: str = Field(default="text", pattern="^(text|announcement)$")


class RoomMessageUpdate(BaseModel):
    body: Optional[str] = Field(default=None, min_length=1, max_length=4000)
    is_pinned: Optional[bool] = None


class ModerationDeleteBody(BaseModel):
    reason: Optional[str] = Field(default=None, max_length=255)


class RoomLockBody(BaseModel):
    is_locked: bool


@router.get("/rooms")
def list_my_chat_rooms(
    course_slug: Optional[str] = Query(default=None, max_length=120),
    batch_id: Optional[int] = Query(default=None, ge=1),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    rooms = batch_access.sync_user_rooms(db, user)
    items = []
    for room in rooms:
        if batch_id is not None and room.batch_id != batch_id:
            continue
        summary = chat_service.room_summary(db, user, room)
        if course_slug and summary.get("course_slug") != course_slug:
            continue
        items.append(summary)
    return {"items": items}


@router.get("/rooms/{room_id}/messages")
def get_room_messages(
    room_id: int,
    before_id: Optional[int] = Query(default=None, ge=1),
    q: Optional[str] = Query(default=None, max_length=120),
    limit: int = Query(default=50, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    room = batch_access.authorize_room(db, user, room_id)
    return chat_service.list_room_messages(
        db, user, room, before_id=before_id, query_text=q, limit=limit
    )


@router.post("/rooms/{room_id}/messages", status_code=201)
async def post_room_message(
    room_id: int,
    payload: RoomMessageCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    room = batch_access.authorize_room(db, user, room_id)
    msg = chat_service.create_room_message(
        db,
        user,
        room,
        body=payload.body,
        attachment_ids=payload.attachment_ids,
        reply_to_id=payload.reply_to_id,
        is_pinned=payload.is_pinned,
        message_type=payload.message_type,
    )
    # Broadcast live to any connected course/room WebSocket clients without failing REST on empty hub.
    try:
        await chat_ws.hub.broadcast(
            room.course_id,
            {"type": "message", "room_id": room.id, **msg, "is_mine": False},
        )
    except Exception:  # noqa: BLE001
        pass
    return {"message": msg}


@router.post("/rooms/{room_id}/attachments", status_code=201)
async def upload_room_attachment(
    room_id: int,
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    room = batch_access.authorize_room(db, user, room_id)
    author_role = batch_access.derive_author_role(db, user, room)
    if room.is_locked and author_role not in (AUTHOR_ADMIN, AUTHOR_INSTRUCTOR):
        raise Forbidden("This chat room is locked.")
    content = await file.read()
    att = chat_service.validate_and_store_attachment(db, user, room, file, content)
    return {"attachment": chat_service.attachment_payload(att)}


@router.get("/attachments/{attachment_id}/download")
def download_chat_attachment(
    attachment_id: int,
    inline: bool = Query(default=False),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    att = chat_service.authorize_attachment_download(db, user, attachment_id)
    disposition = "inline" if (inline and att.file_kind == "image") else "attachment"
    return FileResponse(
        path=Path(att.storage_path),
        media_type=att.mime_type,
        filename=att.original_filename,
        headers={
            "Content-Disposition": f'{disposition}; filename="{att.original_filename}"',
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "sandbox",
        },
    )


@router.patch("/messages/{message_id}")
def update_room_message(
    message_id: int,
    payload: RoomMessageUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    msg = db.get(CourseMessage, message_id)
    if msg is None or msg.deleted_at is not None:
        raise NotFound("Message not found.")

    if msg.room_id:
        room = batch_access.authorize_room(db, user, msg.room_id)
    else:
        course = db.get(Course, msg.course_id)
        if course is None:
            raise NotFound("Course not found.")
        room = batch_access.ensure_chat_room(db, course, None)
        batch_access.authorize_room(db, user, room.id)

    role = batch_access.derive_author_role(db, user, room)
    is_mod = role in (AUTHOR_ADMIN, AUTHOR_INSTRUCTOR)

    if payload.body is not None:
        if msg.author_user_id != user.id and not is_mod:
            raise Forbidden("You can only edit your own messages.")
        msg.body = payload.body.strip()[:4000]
        msg.edited_at = utcnow()

    if payload.is_pinned is not None:
        if not is_mod:
            raise Forbidden("Only admins and instructors can pin messages.")
        msg.is_pinned = bool(payload.is_pinned)
        msg.pinned_at = utcnow() if msg.is_pinned else None

    db.commit()
    db.refresh(msg)
    return {"message": chat_service.message_payload(msg, user.id)}


@router.delete("/messages/{message_id}")
def delete_room_message(
    message_id: int,
    reason: Optional[str] = Query(default=None, max_length=255),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    msg = db.get(CourseMessage, message_id)
    if msg is None:
        raise NotFound("Message not found.")

    if msg.room_id:
        room = batch_access.authorize_room(db, user, msg.room_id)
    else:
        course = db.get(Course, msg.course_id)
        if course is None:
            raise NotFound("Course not found.")
        room = batch_access.ensure_chat_room(db, course, None)
        batch_access.authorize_room(db, user, room.id)

    role = batch_access.derive_author_role(db, user, room)
    is_mod = role in (AUTHOR_ADMIN, AUTHOR_INSTRUCTOR)
    if msg.author_user_id != user.id and not is_mod:
        raise Forbidden("You can only delete your own messages.")

    deleted_id = msg.id
    chat_service.permanently_delete_message(db, msg)
    db.commit()
    return {"success": True, "deleted_id": deleted_id}


@router.delete("/rooms/{room_id}/messages")
def admin_clear_room_messages(
    room_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    """Admin-only: permanently delete all messages in a group chat for everyone."""
    room = db.get(ChatRoom, room_id)
    if room is None:
        raise NotFound("Chat room not found.")
    deleted_count = chat_service.permanently_clear_room_messages(db, room)
    db.commit()
    return {"success": True, "room_id": room_id, "deleted_count": deleted_count}


@router.delete("/rooms/{room_id}")
def admin_delete_room(
    room_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    """Admin-only: completely delete a group chat room and all its messages."""
    room = db.get(ChatRoom, room_id)
    if room is None:
        raise NotFound("Chat room not found.")
    chat_service.permanently_delete_room(db, room)
    db.commit()
    return {"success": True, "deleted_room_id": room_id}


@router.patch("/rooms/{room_id}/lock")
def toggle_room_lock(
    room_id: int,
    payload: RoomLockBody,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    room = batch_access.authorize_room(db, user, room_id)
    role = batch_access.derive_author_role(db, user, room)
    if role not in (AUTHOR_ADMIN, AUTHOR_INSTRUCTOR):
        raise Forbidden("Only admins and assigned instructors can lock chat rooms.")
    room.is_locked = payload.is_locked
    db.commit()
    return {"room": chat_service.room_summary(db, user, room)}
