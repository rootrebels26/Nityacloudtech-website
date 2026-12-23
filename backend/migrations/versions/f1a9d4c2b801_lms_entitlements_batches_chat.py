"""LMS batch ownership, unified product policies, entitlement grants, reservations, assignments, attendance, notifications, certificates, and batch chat rooms/attachments.

Additive only: preserves all existing rows, balances, orders, users, and sessions.

Revision ID: f1a9d4c2b801
Revises: e7a1c5b3d804
Create Date: 2026-12-06
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "f1a9d4c2b801"
down_revision: Union[str, None] = "e7a1c5b3d804"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Batch-level instructor assignment
    with op.batch_alter_table("course_batches") as batch:
        batch.add_column(sa.Column("instructor_user_id", sa.Integer(), nullable=True))
        batch.create_foreign_key(
            "fk_batches_instructor", "users", ["instructor_user_id"], ["id"], ondelete="SET NULL"
        )
    op.create_index("ix_batches_instructor", "course_batches", ["instructor_user_id"])

    # 2. Extend existing trials, usage_records, and usage_counters additively
    with op.batch_alter_table("trials") as batch:
        batch.add_column(sa.Column("downloads_granted", sa.Integer(), nullable=True))
        batch.add_column(
            sa.Column("downloads_used", sa.Integer(), nullable=False, server_default=sa.text("0"))
        )
        batch.add_column(sa.Column("granted_by_user_id", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("revoked_at", sa.DateTime(), nullable=True))
        batch.add_column(sa.Column("revoke_reason", sa.String(length=255), nullable=True))

    with op.batch_alter_table("usage_records") as batch:
        batch.add_column(
            sa.Column(
                "event_type",
                sa.String(length=32),
                nullable=False,
                server_default="usage_deduction",
            )
        )
        batch.add_column(sa.Column("source", sa.String(length=32), nullable=True))
        batch.add_column(sa.Column("reason", sa.String(length=255), nullable=True))
        batch.add_column(sa.Column("created_by_user_id", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("idempotency_key", sa.String(length=80), nullable=True))
        batch.add_column(sa.Column("expires_at", sa.DateTime(), nullable=True))
        batch.create_unique_constraint(
            "uq_usage_user_idempotency", ["user_id", "idempotency_key"]
        )

    with op.batch_alter_table("usage_counters") as batch:
        batch.add_column(
            sa.Column("downloads_used", sa.Integer(), nullable=False, server_default=sa.text("0"))
        )
        batch.add_column(
            sa.Column(
                "optimizations_used", sa.Integer(), nullable=False, server_default=sa.text("0")
            )
        )

    # 3. Unified ProductPolicy, EntitlementGrant, and UsageReservation tables
    op.create_table(
        "product_policies",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("product_code", sa.String(length=40), nullable=False, unique=True),
        sa.Column("access_mode", sa.String(length=32), nullable=False, server_default="free_trial"),
        sa.Column("previous_access_mode", sa.String(length=32), nullable=True),
        sa.Column("free_starts_at", sa.DateTime(), nullable=True),
        sa.Column("free_ends_at", sa.DateTime(), nullable=True),
        sa.Column("trial_enabled", sa.Boolean(), nullable=False, server_default=sa.text("1")),
        sa.Column("trial_paused", sa.Boolean(), nullable=False, server_default=sa.text("0")),
        sa.Column("trial_duration_days", sa.Integer(), nullable=False, server_default=sa.text("7")),
        sa.Column("trial_resume_limit", sa.Integer(), nullable=True),
        sa.Column("trial_resume_downloads_limit", sa.Integer(), nullable=True),
        sa.Column("trial_interview_minutes", sa.Integer(), nullable=True),
        sa.Column("trial_once_per_user", sa.Boolean(), nullable=False, server_default=sa.text("1")),
        sa.Column("eligible_rule", sa.JSON(), nullable=True),
        sa.Column("note", sa.String(length=255), nullable=True),
        sa.Column(
            "updated_by_user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )

    op.create_table(
        "entitlement_grants",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("product_code", sa.String(length=40), nullable=False),
        sa.Column("metric", sa.String(length=32), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("remaining", sa.Integer(), nullable=False),
        sa.Column("grant_type", sa.String(length=32), nullable=False, server_default="admin_grant"),
        sa.Column("reason", sa.String(length=255), nullable=False),
        sa.Column(
            "granted_by_user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("starts_at", sa.DateTime(), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=True),
        sa.Column("revocable", sa.Boolean(), nullable=False, server_default=sa.text("1")),
        sa.Column("revoked_at", sa.DateTime(), nullable=True),
        sa.Column(
            "revoked_by_user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("revoke_reason", sa.String(length=255), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index(
        "ix_grant_user_product_metric", "entitlement_grants", ["user_id", "product_code", "metric"]
    )
    op.create_index("ix_grant_expiry", "entitlement_grants", ["expires_at", "revoked_at"])

    op.create_table(
        "usage_reservations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("idempotency_key", sa.String(length=80), nullable=False, unique=True),
        sa.Column(
            "user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("product_code", sa.String(length=40), nullable=False),
        sa.Column("metric", sa.String(length=32), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False, server_default=sa.text("1")),
        sa.Column("source", sa.String(length=32), nullable=False),
        sa.Column(
            "grant_id",
            sa.Integer(),
            sa.ForeignKey("entitlement_grants.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("status", sa.String(length=16), nullable=False, server_default="reserved"),
        sa.Column("reference_type", sa.String(length=40), nullable=True),
        sa.Column("reference_id", sa.Integer(), nullable=True),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("finalized_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_usage_res_user_status", "usage_reservations", ["user_id", "status"])

    # 4. Batch-scoped Chat Rooms, Attachments, Room Reads & CourseMessage extension
    op.create_table(
        "chat_rooms",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "course_id",
            sa.Integer(),
            sa.ForeignKey("courses.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "batch_id",
            sa.Integer(),
            sa.ForeignKey("course_batches.id", ondelete="CASCADE"),
            nullable=True,
        ),
        sa.Column("slug", sa.String(length=120), nullable=False, unique=True),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("room_type", sa.String(length=24), nullable=False, server_default="batch"),
        sa.Column("is_locked", sa.Boolean(), nullable=False, server_default=sa.text("0")),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_chat_room_course_batch", "chat_rooms", ["course_id", "batch_id"])

    with op.batch_alter_table("course_messages") as batch:
        batch.add_column(sa.Column("room_id", sa.Integer(), nullable=True))
        if "batch_id" not in {c["name"] for c in sa.inspect(op.get_bind()).get_columns("course_messages")}:
            batch.add_column(sa.Column("batch_id", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("reply_to_id", sa.Integer(), nullable=True))
        batch.add_column(
            sa.Column("message_type", sa.String(length=24), nullable=False, server_default="text")
        )
        batch.add_column(sa.Column("moderated_by_user_id", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("moderation_reason", sa.String(length=255), nullable=True))
    op.create_index("ix_message_room_created", "course_messages", ["room_id", "created_at"])
    op.create_index("ix_message_batch_created", "course_messages", ["batch_id", "created_at"])

    op.create_table(
        "chat_attachments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "message_id",
            sa.Integer(),
            sa.ForeignKey("course_messages.id", ondelete="CASCADE"),
            nullable=True,
        ),
        sa.Column(
            "room_id",
            sa.Integer(),
            sa.ForeignKey("chat_rooms.id", ondelete="CASCADE"),
            nullable=True,
        ),
        sa.Column(
            "course_id",
            sa.Integer(),
            sa.ForeignKey("courses.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "batch_id",
            sa.Integer(),
            sa.ForeignKey("course_batches.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "uploader_user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("original_filename", sa.String(length=255), nullable=False),
        sa.Column("stored_filename", sa.String(length=255), nullable=False),
        sa.Column("storage_path", sa.String(length=512), nullable=False),
        sa.Column("mime_type", sa.String(length=120), nullable=False),
        sa.Column("extension", sa.String(length=16), nullable=False),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("sha256", sa.String(length=64), nullable=False),
        sa.Column("file_kind", sa.String(length=16), nullable=False, server_default="document"),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_chat_att_message", "chat_attachments", ["message_id"])
    op.create_index("ix_chat_att_room", "chat_attachments", ["room_id", "created_at"])

    op.create_table(
        "chat_room_reads",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "room_id",
            sa.Integer(),
            sa.ForeignKey("chat_rooms.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("last_read_message_id", sa.Integer(), nullable=False, server_default=sa.text("0")),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.UniqueConstraint("room_id", "user_id", name="uq_room_read_member"),
    )
    op.create_index("ix_room_read_room", "chat_room_reads", ["room_id", "last_read_message_id"])

    # 5. LMS Assignments, Submissions, Attendance, Notifications, Certificates
    op.create_table(
        "assignments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "course_id",
            sa.Integer(),
            sa.ForeignKey("courses.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "batch_id",
            sa.Integer(),
            sa.ForeignKey("course_batches.id", ondelete="CASCADE"),
            nullable=True,
        ),
        sa.Column(
            "instructor_user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("due_at", sa.DateTime(), nullable=True),
        sa.Column("max_score", sa.Integer(), nullable=False, server_default=sa.text("100")),
        sa.Column("attachment_url", sa.String(length=512), nullable=True),
        sa.Column("is_published", sa.Boolean(), nullable=False, server_default=sa.text("1")),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_assignments_course_batch", "assignments", ["course_id", "batch_id"])
    op.create_index("ix_assignments_due", "assignments", ["due_at"])

    op.create_table(
        "assignment_submissions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "assignment_id",
            sa.Integer(),
            sa.ForeignKey("assignments.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "student_user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "batch_id",
            sa.Integer(),
            sa.ForeignKey("course_batches.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("submission_text", sa.Text(), nullable=True),
        sa.Column("submission_url", sa.String(length=512), nullable=True),
        sa.Column("storage_path", sa.String(length=512), nullable=True),
        sa.Column("original_filename", sa.String(length=255), nullable=True),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="submitted"),
        sa.Column("score", sa.Integer(), nullable=True),
        sa.Column("feedback", sa.Text(), nullable=True),
        sa.Column(
            "graded_by_user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("submitted_at", sa.DateTime(), nullable=False),
        sa.Column("graded_at", sa.DateTime(), nullable=True),
        sa.UniqueConstraint("assignment_id", "student_user_id", name="uq_assignment_student"),
    )
    op.create_index(
        "ix_submissions_student", "assignment_submissions", ["student_user_id", "submitted_at"]
    )

    op.create_table(
        "attendance_records",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "course_id",
            sa.Integer(),
            sa.ForeignKey("courses.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "batch_id",
            sa.Integer(),
            sa.ForeignKey("course_batches.id", ondelete="CASCADE"),
            nullable=True,
        ),
        sa.Column(
            "class_id",
            sa.Integer(),
            sa.ForeignKey("course_classes.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "student_user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "marked_by_user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("session_date", sa.DateTime(), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False, server_default="present"),
        sa.Column("notes", sa.String(length=255), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_index(
        "ix_attendance_course_batch_student",
        "attendance_records",
        ["course_id", "batch_id", "student_user_id"],
    )
    op.create_index(
        "ix_attendance_student_date", "attendance_records", ["student_user_id", "session_date"]
    )

    op.create_table(
        "student_notifications",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("kind", sa.String(length=24), nullable=False, server_default="system"),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("link_url", sa.String(length=255), nullable=True),
        sa.Column("is_read", sa.Boolean(), nullable=False, server_default=sa.text("0")),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index(
        "ix_notifications_user_read", "student_notifications", ["user_id", "is_read", "created_at"]
    )

    op.create_table(
        "course_certificates",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column(
            "course_id",
            sa.Integer(),
            sa.ForeignKey("courses.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "batch_id",
            sa.Integer(),
            sa.ForeignKey("course_batches.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("certificate_code", sa.String(length=64), nullable=False, unique=True),
        sa.Column(
            "issued_by_user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("notes", sa.String(length=255), nullable=True),
        sa.Column("issued_at", sa.DateTime(), nullable=False),
        sa.UniqueConstraint("user_id", "course_id", name="uq_certificate_user_course"),
    )


def downgrade() -> None:
    op.drop_table("course_certificates")
    op.drop_index("ix_notifications_user_read", table_name="student_notifications")
    op.drop_table("student_notifications")
    op.drop_index("ix_attendance_student_date", table_name="attendance_records")
    op.drop_index("ix_attendance_course_batch_student", table_name="attendance_records")
    op.drop_table("attendance_records")
    op.drop_index("ix_submissions_student", table_name="assignment_submissions")
    op.drop_table("assignment_submissions")
    op.drop_index("ix_assignments_due", table_name="assignments")
    op.drop_index("ix_assignments_course_batch", table_name="assignments")
    op.drop_table("assignments")
    op.drop_index("ix_room_read_room", table_name="chat_room_reads")
    op.drop_table("chat_room_reads")
    op.drop_index("ix_chat_att_room", table_name="chat_attachments")
    op.drop_index("ix_chat_att_message", table_name="chat_attachments")
    op.drop_table("chat_attachments")
    op.drop_index("ix_message_batch_created", table_name="course_messages")
    op.drop_index("ix_message_room_created", table_name="course_messages")
    with op.batch_alter_table("course_messages") as batch:
        batch.drop_column("moderation_reason")
        batch.drop_column("moderated_by_user_id")
        batch.drop_column("message_type")
        batch.drop_column("reply_to_id")
        batch.drop_column("batch_id")
        batch.drop_column("room_id")
    op.drop_index("ix_chat_room_course_batch", table_name="chat_rooms")
    op.drop_table("chat_rooms")
    op.drop_index("ix_usage_res_user_status", table_name="usage_reservations")
    op.drop_table("usage_reservations")
    op.drop_index("ix_grant_expiry", table_name="entitlement_grants")
    op.drop_index("ix_grant_user_product_metric", table_name="entitlement_grants")
    op.drop_table("entitlement_grants")
    op.drop_table("product_policies")
    with op.batch_alter_table("usage_counters") as batch:
        batch.drop_column("optimizations_used")
        batch.drop_column("downloads_used")
    with op.batch_alter_table("usage_records") as batch:
        batch.drop_constraint("uq_usage_user_idempotency", type_="unique")
        batch.drop_column("expires_at")
        batch.drop_column("idempotency_key")
        batch.drop_column("created_by_user_id")
        batch.drop_column("reason")
        batch.drop_column("source")
        batch.drop_column("event_type")
    with op.batch_alter_table("trials") as batch:
        batch.drop_column("revoke_reason")
        batch.drop_column("revoked_at")
        batch.drop_column("granted_by_user_id")
        batch.drop_column("downloads_used")
        batch.drop_column("downloads_granted")
    op.drop_index("ix_batches_instructor", table_name="course_batches")
    with op.batch_alter_table("course_batches") as batch:
        batch.drop_constraint("fk_batches_instructor", type_="foreignkey")
        batch.drop_column("instructor_user_id")
