"""Authenticated course-chat WebSocket.

Design notes
------------
* Authentication uses the same JWT as the REST API, passed as ``?token=``.
  A connection is accepted only for a course the user has an *active*
  enrollment for (or owns, for instructors/admins).
* Messages are written through SQLAlchemy before being broadcast, so a client
  can always recover state over HTTP (the polling fallback) if a frame is lost.
* The hub is in-process. That is correct for the single-VPS deployment; a
  second uvicorn worker would need Redis pub/sub, which is documented rather
  than silently assumed.
* Every connection has a small token bucket so one client cannot flood a room.
"""
from __future__ import annotations

import asyncio
import json
import logging
import time
from collections import defaultdict
from typing import Dict, Optional, Set

import jwt
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import select

from app.core.db import SessionLocal, utcnow
from app.core.security import decode_access_token, decode_ws_ticket
from app.models.catalog import Course
from app.models.commerce import Enrollment
from app.models.identity import ROLE_ADMIN, ROLE_INSTRUCTOR, ROLE_SUPER_ADMIN, User
from app.models.room import CourseMessage

logger = logging.getLogger("nitya.chat")

router = APIRouter(prefix="/ws", tags=["Course chat (WebSocket)"])

MAX_BODY = 2000
BURST = 20
WINDOW_SECONDS = 60
MAX_CONNECTIONS_PER_COURSE = 200


class Hub:
    """course_id -> live sockets."""

    def __init__(self) -> None:
        self._rooms: Dict[int, Set[WebSocket]] = defaultdict(set)
        self._lock = asyncio.Lock()

    async def join(self, course_id: int, socket: WebSocket) -> bool:
        async with self._lock:
            room = self._rooms[course_id]
            if len(room) >= MAX_CONNECTIONS_PER_COURSE:
                return False
            room.add(socket)
            return True

    async def leave(self, course_id: int, socket: WebSocket) -> None:
        async with self._lock:
            room = self._rooms.get(course_id)
            if room:
                room.discard(socket)
                if not room:
                    self._rooms.pop(course_id, None)

    async def broadcast(self, course_id: int, payload: dict) -> None:
        data = json.dumps(payload)
        async with self._lock:
            targets = list(self._rooms.get(course_id, ()))
        stale = []
        for socket in targets:
            try:
                await socket.send_text(data)
            except Exception:  # noqa: BLE001 - a dead socket must not break others
                stale.append(socket)
        for socket in stale:
            await self.leave(course_id, socket)

    def room_size(self, course_id: int) -> int:
        return len(self._rooms.get(course_id, ()))


hub = Hub()


class Bucket:
    """Per-connection message budget."""

    def __init__(self) -> None:
        self.events: list[float] = []

    def allow(self) -> bool:
        now = time.monotonic()
        self.events = [t for t in self.events if now - t < WINDOW_SECONDS]
        if len(self.events) >= BURST:
            return False
        self.events.append(now)
        return True


def _authenticate(db, token: str) -> Optional[User]:
    try:
        payload = decode_access_token(token)
    except (jwt.InvalidTokenError, jwt.ExpiredSignatureError):
        return None
    if payload.get("typ") != "access":
        return None
    try:
        user = db.get(User, int(payload.get("sub", 0)))
    except (TypeError, ValueError):
        return None
    if user is None or not user.is_active or user.deleted_at is not None:
        return None
    return user


def _course_by_slug(db, slug: str) -> Optional[Course]:
    return db.execute(
        select(Course).where(Course.slug == slug, Course.status != "archived")
    ).scalars().first()


def _authorize(db, user: User, slug: str) -> Optional[Course]:
    course = db.execute(
        select(Course).where(Course.slug == slug, Course.status != "archived")
    ).scalars().first()
    if course is None:
        return None
    if user.role_code in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
        return course
    if user.role_code == ROLE_INSTRUCTOR and course.instructor_user_id == user.id:
        return course
    enrollment = db.execute(
        select(Enrollment).where(
            Enrollment.course_id == course.id,
            Enrollment.user_id == user.id,
            Enrollment.status == "active",
        )
    ).scalars().first()
    if enrollment is None:
        return None
    if enrollment.access_expires_at and enrollment.access_expires_at <= utcnow():
        return None
    return course


@router.websocket("/courses/{slug}")
async def course_chat_socket(
    websocket: WebSocket, slug: str, token: str = Query(default="")
):
    db = SessionLocal()
    course: Optional[Course] = None
    try:
        user = _authenticate(db, token)
        if user is None:
            # Browsers cannot read the httpOnly access cookie, so they present a
            # 90-second single-course ticket minted by POST /me/.../socket-ticket.
            candidate = _course_by_slug(db, slug)
            if candidate is not None:
                user_id = decode_ws_ticket(token, candidate.id)
                if user_id:
                    user = db.get(User, user_id)
                    if user is not None and (not user.is_active or user.deleted_at is not None):
                        user = None
        course = _authorize(db, user, slug) if user else None
        if user is None or course is None:
            # 4401 is an application close code the browser can distinguish.
            await websocket.close(code=4401)
            return

        await websocket.accept()
        if not await hub.join(course.id, websocket):
            await websocket.close(code=4429)
            return

        role = "student"
        if user.role_code in (ROLE_ADMIN, ROLE_SUPER_ADMIN):
            role = "admin"
        elif user.role_code == ROLE_INSTRUCTOR and course.instructor_user_id == user.id:
            role = "instructor"

        await websocket.send_text(
            json.dumps(
                {
                    "type": "ready",
                    "course": course.slug,
                    "user_id": user.id,
                    "role": role,
                    "online": hub.room_size(course.id),
                    "server_time": utcnow().isoformat() + "Z",
                }
            )
        )
        bucket = Bucket()

        while True:
            raw = await websocket.receive_text()
            try:
                frame = json.loads(raw)
            except json.JSONDecodeError:
                await websocket.send_text(
                    json.dumps({"type": "error", "error": "bad_json"})
                )
                continue

            kind = str(frame.get("type", ""))[:16]
            if kind == "ping":
                await websocket.send_text(json.dumps({"type": "pong"}))
                continue
            if kind != "message":
                await websocket.send_text(
                    json.dumps({"type": "error", "error": "unsupported_frame"})
                )
                continue
            if not bucket.allow():
                await websocket.send_text(
                    json.dumps(
                        {"type": "error", "error": "rate_limited", "retry_after": 30}
                    )
                )
                continue

            body = str(frame.get("body", "")).strip()
            if not body or len(body) > MAX_BODY:
                await websocket.send_text(
                    json.dumps(
                        {"type": "error", "error": "invalid_body", "max": MAX_BODY}
                    )
                )
                continue

            message = CourseMessage(
                course_id=course.id,
                author_user_id=user.id,
                author_name="Nitya CloudTech"
                if role == "admin"
                else (user.full_name or "Member"),
                author_role=role,
                body=body,
            )
            db.add(message)
            db.commit()
            db.refresh(message)

            await hub.broadcast(
                course.id,
                {
                    "type": "message",
                    "id": message.id,
                    "author": message.author_name,
                    "role": message.author_role,
                    "body": message.body,
                    "is_pinned": False,
                    "is_deleted": False,
                    "is_mine": False,
                    "created_at": message.created_at.isoformat() + "Z",
                    "author_user_id": message.author_user_id,
                },
            )
    except WebSocketDisconnect:
        pass
    except Exception:  # noqa: BLE001
        logger.exception("Course chat socket failed for slug=%s", slug)
        try:
            await websocket.close(code=1011)
        except Exception:  # noqa: BLE001
            pass
    finally:
        if course is not None:
            await hub.leave(course.id, websocket)
        db.close()
