"""Course material Drive description/pinning, interview rolling context/billing meta, and hot-path indexes.

Additive only: preserves all existing rows and columns.

Revision ID: e7a1c5b3d804
Revises: d4e2f8a1c902
Create Date: 2026-12-04
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "e7a1c5b3d804"
down_revision: Union[str, None] = "d4e2f8a1c902"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("course_materials", sa.Column("description", sa.Text(), nullable=True))
    op.add_column(
        "course_materials",
        sa.Column(
            "is_pinned",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("0"),
        ),
    )
    op.create_index(
        "ix_materials_course_pinned", "course_materials", ["course_id", "is_pinned"]
    )

    with op.batch_alter_table("interview_sessions") as batch:
        batch.add_column(sa.Column("context_summary", sa.Text(), nullable=True))
        batch.add_column(sa.Column("competency_scores_json", sa.JSON(), nullable=True))
        batch.add_column(sa.Column("billing_meta_json", sa.JSON(), nullable=True))
    op.create_index(
        "ix_interview_user_status", "interview_sessions", ["user_id", "status"]
    )

    op.create_index(
        "ix_ai_log_product_created", "ai_usage_logs", ["product", "created_at"]
    )
    op.create_index(
        "ix_room_msg_pinned", "course_messages", ["course_id", "is_pinned", "deleted_at"]
    )


def downgrade() -> None:
    op.drop_index("ix_room_msg_pinned", table_name="course_messages")
    op.drop_index("ix_ai_log_product_created", table_name="ai_usage_logs")
    op.drop_index("ix_interview_user_status", table_name="interview_sessions")
    with op.batch_alter_table("interview_sessions") as batch:
        batch.drop_column("billing_meta_json")
        batch.drop_column("competency_scores_json")
        batch.drop_column("context_summary")

    op.drop_index("ix_materials_course_pinned", table_name="course_materials")
    op.drop_column("course_materials", "is_pinned")
    op.drop_column("course_materials", "description")
