"""Topic-wise class resources, Drive visibility and chat read cursor

Additive only: no column is dropped and no row is rewritten. Existing classes
and messages keep working with NULL in the new columns.

Revision ID: c3f1a7d92e10
Revises: 9b0fc136acf8
Create Date: 2026-12-01
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "c3f1a7d92e10"
down_revision: Union[str, None] = "9b0fc136acf8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # --- course_classes: instructor, topic description, visibility -----------
    op.add_column(
        "course_classes",
        sa.Column("instructor_user_id", sa.Integer(), nullable=True),
    )
    op.add_column("course_classes", sa.Column("description", sa.Text(), nullable=True))
    op.add_column(
        "course_classes", sa.Column("visibility_from", sa.DateTime(), nullable=True)
    )
    op.add_column(
        "course_classes",
        sa.Column(
            "updated_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
    )
    op.create_foreign_key(
        "fk_class_instructor",
        "course_classes",
        "users",
        ["instructor_user_id"],
        ["id"],
        ondelete="SET NULL",
    )

    # --- class_resources ----------------------------------------------------
    op.create_table(
        "class_resources",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("class_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=180), nullable=False),
        sa.Column("resource_type", sa.String(length=24), nullable=False),
        sa.Column("url_enc", sa.Text(), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("visibility_from", sa.DateTime(), nullable=True),
        sa.Column("created_by_user_id", sa.Integer(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.ForeignKeyConstraint(
            ["class_id"], ["course_classes.id"], ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["created_by_user_id"], ["users.id"], ondelete="SET NULL"
        ),
    )
    op.create_index("ix_resource_class_order", "class_resources", ["class_id", "sort_order"])
    op.create_index(
        "ix_resource_visibility", "class_resources", ["class_id", "visibility_from"]
    )

    # --- course_messages: batch scope, edit/delete state --------------------
    op.add_column("course_messages", sa.Column("batch_id", sa.Integer(), nullable=True))
    op.add_column("course_messages", sa.Column("edited_at", sa.DateTime(), nullable=True))
    op.add_column("course_messages", sa.Column("deleted_at", sa.DateTime(), nullable=True))
    op.create_foreign_key(
        "fk_message_batch",
        "course_messages",
        "course_batches",
        ["batch_id"],
        ["id"],
        ondelete="SET NULL",
    )

    # --- course_chat_reads --------------------------------------------------
    op.create_table(
        "course_chat_reads",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("course_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column(
            "last_read_message_id", sa.Integer(), nullable=False, server_default="0"
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.ForeignKeyConstraint(["course_id"], ["courses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.UniqueConstraint("course_id", "user_id", name="uq_chat_read_member"),
    )
    op.create_index(
        "ix_chat_read_course", "course_chat_reads", ["course_id", "last_read_message_id"]
    )


def downgrade() -> None:
    op.drop_index("ix_chat_read_course", table_name="course_chat_reads")
    op.drop_table("course_chat_reads")

    op.drop_constraint("fk_message_batch", "course_messages", type_="foreignkey")
    op.drop_column("course_messages", "deleted_at")
    op.drop_column("course_messages", "edited_at")
    op.drop_column("course_messages", "batch_id")

    op.drop_index("ix_resource_visibility", table_name="class_resources")
    op.drop_index("ix_resource_class_order", table_name="class_resources")
    op.drop_table("class_resources")

    op.drop_constraint("fk_class_instructor", "course_classes", type_="foreignkey")
    op.drop_column("course_classes", "updated_at")
    op.drop_column("course_classes", "visibility_from")
    op.drop_column("course_classes", "description")
    op.drop_column("course_classes", "instructor_user_id")
