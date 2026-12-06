"""Course room: live class schedule and the discussion wall.

There is no video hosting here by design. Recordings are delivered as a Google
Drive link stored (encrypted) on the course and released only to verified
purchasers; the room carries the class meeting links, the pinned WhatsApp
group and the conversation.
"""
from __future__ import annotations

from datetime import datetime
from typing import Optional

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base, utcnow

CLASS_PLANNED = "planned"
CLASS_LIVE = "live"
CLASS_DONE = "done"

AUTHOR_ADMIN = "admin"
AUTHOR_INSTRUCTOR = "instructor"
AUTHOR_STUDENT = "student"

RESOURCE_RECORDING = "recording"
RESOURCE_PDF = "pdf"
RESOURCE_DOCUMENT = "document"
RESOURCE_NOTES = "notes"
RESOURCE_LINK = "link"
RESOURCE_ASSIGNMENT = "assignment"
RESOURCE_TYPES = (
    RESOURCE_RECORDING,
    RESOURCE_PDF,
    RESOURCE_DOCUMENT,
    RESOURCE_NOTES,
    RESOURCE_LINK,
    RESOURCE_ASSIGNMENT,
)


class CourseClass(Base):
    """A scheduled session. The meet link is student-visible only."""

    __tablename__ = "course_classes"
    __table_args__ = (Index("ix_class_course_start", "course_id", "starts_at"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), nullable=False
    )
    batch_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("course_batches.id", ondelete="SET NULL")
    )
    # Which instructor teaches it (null = whoever owns the course).
    instructor_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text)
    starts_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, default=60, nullable=False)
    meet_link: Mapped[Optional[str]] = mapped_column(String(500))
    recording_link_enc: Mapped[Optional[str]] = mapped_column(Text)
    # Resources (and this class itself) stay hidden from students until then.
    visibility_from: Mapped[Optional[datetime]] = mapped_column(DateTime)
    status: Mapped[str] = mapped_column(String(16), default=CLASS_PLANNED, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utcnow, onupdate=utcnow, nullable=False
    )

    course = relationship("Course", lazy="joined")
    resources: Mapped[list["ClassResource"]] = relationship(
        back_populates="course_class",
        cascade="all, delete-orphan",
        order_by="ClassResource.sort_order",
        lazy="selectin",
    )


class ClassResource(Base):
    """A topic-wise class resource: Drive recording, PDF, notes or a link.

    The URL is encrypted at rest (Fernet, key derived from SECRET_KEY) exactly
    like ``courses.recording_drive_link_enc`` so a database dump never leaks a
    private Drive folder.
    """

    __tablename__ = "class_resources"
    __table_args__ = (
        Index("ix_resource_class_order", "class_id", "sort_order"),
        Index("ix_resource_visibility", "class_id", "visibility_from"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    class_id: Mapped[int] = mapped_column(
        ForeignKey("course_classes.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    resource_type: Mapped[str] = mapped_column(
        String(24), default=RESOURCE_LINK, nullable=False
    )
    url_enc: Mapped[Optional[str]] = mapped_column(Text)
    description: Mapped[Optional[str]] = mapped_column(Text)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    visibility_from: Mapped[Optional[datetime]] = mapped_column(DateTime)
    created_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utcnow, onupdate=utcnow, nullable=False
    )

    course_class: Mapped[CourseClass] = relationship(back_populates="resources")



class ChatRoom(Base):
    """Batch-scoped (or course-default) group chat room."""

    __tablename__ = "chat_rooms"
    __table_args__ = (
        Index("ix_chat_room_course_batch", "course_id", "batch_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), nullable=False
    )
    batch_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("course_batches.id", ondelete="CASCADE")
    )
    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    room_type: Mapped[str] = mapped_column(String(24), default="batch", nullable=False)
    is_locked: Mapped[bool] = mapped_column(default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utcnow, onupdate=utcnow, nullable=False
    )


class CourseMessage(Base):
    """Batch-scoped group discussion, admin announcements and pinned items."""

    __tablename__ = "course_messages"
    __table_args__ = (
        Index("ix_message_course_created", "course_id", "created_at"),
        Index("ix_message_room_created", "room_id", "created_at"),
        Index("ix_message_batch_created", "batch_id", "created_at"),
        Index("ix_message_pinned", "course_id", "is_pinned"),
        Index("ix_room_msg_pinned", "course_id", "is_pinned", "deleted_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), nullable=False
    )
    room_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("chat_rooms.id", ondelete="CASCADE")
    )
    batch_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("course_batches.id", ondelete="SET NULL")
    )
    reply_to_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("course_messages.id", ondelete="SET NULL")
    )
    author_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    author_name: Mapped[str] = mapped_column(String(120), nullable=False)
    author_role: Mapped[str] = mapped_column(String(16), default=AUTHOR_STUDENT, nullable=False)
    message_type: Mapped[str] = mapped_column(String(24), default="text", nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    is_pinned: Mapped[bool] = mapped_column(default=False, nullable=False)
    pinned_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    moderated_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    moderation_reason: Mapped[Optional[str]] = mapped_column(String(255))
    edited_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)


class ChatAttachment(Base):
    """Authorized private file or image attachment on a group chat message."""

    __tablename__ = "chat_attachments"
    __table_args__ = (
        Index("ix_chat_att_message", "message_id"),
        Index("ix_chat_att_room", "room_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    message_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("course_messages.id", ondelete="CASCADE")
    )
    room_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("chat_rooms.id", ondelete="CASCADE")
    )
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), nullable=False
    )
    batch_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("course_batches.id", ondelete="SET NULL")
    )
    uploader_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    stored_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    storage_path: Mapped[str] = mapped_column(String(512), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(120), nullable=False)
    extension: Mapped[str] = mapped_column(String(16), nullable=False)
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    file_kind: Mapped[str] = mapped_column(String(16), default="document", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)


class ChatRoomRead(Base):
    """Per-room per-member read cursor for batch-scoped group chat."""

    __tablename__ = "chat_room_reads"
    __table_args__ = (
        UniqueConstraint("room_id", "user_id", name="uq_room_read_member"),
        Index("ix_room_read_room", "room_id", "last_read_message_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    room_id: Mapped[int] = mapped_column(
        ForeignKey("chat_rooms.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    last_read_message_id: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utcnow, onupdate=utcnow, nullable=False
    )


class CourseChatRead(Base):
    """Per-member read cursor. Drives unread counts and read receipts."""

    __tablename__ = "course_chat_reads"
    __table_args__ = (
        UniqueConstraint("course_id", "user_id", name="uq_chat_read_member"),
        Index("ix_chat_read_course", "course_id", "last_read_message_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    last_read_message_id: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utcnow, onupdate=utcnow, nullable=False
    )
