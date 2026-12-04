"""Password reset tokens, must_change_password, AI telemetry, and question bank

Additive only: no destructive column or table drops.

Revision ID: d4e2f8a1c902
Revises: c3f1a7d92e10
Create Date: 2026-12-04
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "d4e2f8a1c902"
down_revision: Union[str, None] = "c3f1a7d92e10"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "must_change_password",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("0"),
        ),
    )

    op.create_table(
        "password_reset_tokens",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("used_at", sa.DateTime(), nullable=True),
        sa.Column("created_ip", sa.String(length=45), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.UniqueConstraint("token_hash"),
    )
    op.create_index(
        "ix_reset_user_expires", "password_reset_tokens", ["user_id", "expires_at"]
    )

    with op.batch_alter_table("interview_sessions") as batch:
        batch.add_column(sa.Column("resume_id", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("job_description", sa.Text(), nullable=True))
        batch.add_column(sa.Column("resume_snapshot_json", sa.JSON(), nullable=True))
        batch.add_column(sa.Column("question_sources_json", sa.JSON(), nullable=True))
        batch.add_column(
            sa.Column(
                "is_admin_test",
                sa.Boolean(),
                nullable=False,
                server_default=sa.text("0"),
            )
        )
        batch.create_foreign_key(
            "fk_interview_resume",
            "resume_documents",
            ["resume_id"],
            ["id"],
            ondelete="SET NULL",
        )

    op.create_table(
        "ai_usage_logs",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("product", sa.String(length=32), nullable=False),
        sa.Column("operation", sa.String(length=48), nullable=False),
        sa.Column("provider", sa.String(length=32), nullable=False),
        sa.Column("model", sa.String(length=64), nullable=False),
        sa.Column("prompt_tokens", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("completion_tokens", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("estimated_cost_inr", sa.Float(), nullable=False, server_default="0"),
        sa.Column("latency_ms", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("status", sa.String(length=16), nullable=False, server_default="ok"),
        sa.Column("error_message", sa.String(length=255), nullable=True),
        sa.Column(
            "is_admin_test",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("0"),
        ),
        sa.Column(
            "created_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="SET NULL"),
    )
    op.create_index("ix_ai_log_created", "ai_usage_logs", ["created_at"])
    op.create_index("ix_ai_log_status", "ai_usage_logs", ["status", "created_at"])

    op.create_table(
        "interview_question_bank",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("role_slug", sa.String(length=80), nullable=False),
        sa.Column("role_title", sa.String(length=160), nullable=False),
        sa.Column(
            "category", sa.String(length=32), nullable=False, server_default="technical"
        ),
        sa.Column(
            "difficulty", sa.String(length=16), nullable=False, server_default="medium"
        ),
        sa.Column("company", sa.String(length=120), nullable=True),
        sa.Column("question", sa.Text(), nullable=False),
        sa.Column("focus", sa.String(length=400), nullable=True),
        sa.Column("summary", sa.String(length=500), nullable=True),
        sa.Column("source_url", sa.String(length=500), nullable=True),
        sa.Column(
            "source_confidence", sa.Float(), nullable=False, server_default="0.85"
        ),
        sa.Column(
            "retrieved_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.Column(
            "is_active", sa.Boolean(), nullable=False, server_default=sa.text("1")
        ),
        sa.Column(
            "created_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
    )
    op.create_index(
        "ix_qbank_role_diff", "interview_question_bank", ["role_slug", "difficulty"]
    )


def downgrade() -> None:
    op.drop_index("ix_qbank_role_diff", table_name="interview_question_bank")
    op.drop_table("interview_question_bank")
    op.drop_index("ix_ai_log_status", table_name="ai_usage_logs")
    op.drop_index("ix_ai_log_created", table_name="ai_usage_logs")
    op.drop_table("ai_usage_logs")

    with op.batch_alter_table("interview_sessions") as batch:
        batch.drop_constraint("fk_interview_resume", type_="foreignkey")
        batch.drop_column("is_admin_test")
        batch.drop_column("question_sources_json")
        batch.drop_column("resume_snapshot_json")
        batch.drop_column("job_description")
        batch.drop_column("resume_id")

    op.drop_index("ix_reset_user_expires", table_name="password_reset_tokens")
    op.drop_table("password_reset_tokens")
    op.drop_column("users", "must_change_password")
