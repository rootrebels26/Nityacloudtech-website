"""Admin ERP extensions: syllabus items, course metadata, announcement targeting, coupon restrictions, instructor profiles, and interview templates + template grants.

Additive only: preserves all existing rows, balances, orders, users, and sessions.

Revision ID: e2b7c9a1d405
Revises: f1a9d4c2b801
Create Date: 2026-12-07
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "e2b7c9a1d405"
down_revision: Union[str, None] = "f1a9d4c2b801"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("courses") as batch:
        batch.add_column(sa.Column("prerequisites", sa.Text(), nullable=True))
        batch.add_column(sa.Column("learning_objectives_json", sa.JSON(), nullable=True))
        batch.add_column(sa.Column("tags_json", sa.JSON(), nullable=True))
        batch.add_column(
            sa.Column("is_featured", sa.Boolean(), nullable=False, server_default=sa.text("0"))
        )
        batch.add_column(
            sa.Column(
                "visibility", sa.String(length=24), nullable=False, server_default="public"
            )
        )
        batch.add_column(sa.Column("sale_starts_at", sa.DateTime(), nullable=True))
        batch.add_column(sa.Column("sale_ends_at", sa.DateTime(), nullable=True))

    op.create_table(
        "course_syllabus_items",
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
        sa.Column("module_title", sa.String(length=160), nullable=False),
        sa.Column("lesson_title", sa.String(length=180), nullable=True),
        sa.Column("topic_title", sa.String(length=200), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default=sa.text("0")),
        sa.Column("is_visible", sa.Boolean(), nullable=False, server_default=sa.text("1")),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index(
        "ix_syllabus_course_order", "course_syllabus_items", ["course_id", "sort_order"]
    )

    with op.batch_alter_table("coupons") as batch:
        batch.add_column(sa.Column("product_code", sa.String(length=40), nullable=True))
        batch.add_column(sa.Column("eligible_user_ids_json", sa.JSON(), nullable=True))

    with op.batch_alter_table("announcements") as batch:
        batch.add_column(
            sa.Column(
                "target_audience",
                sa.String(length=24),
                nullable=False,
                server_default="everyone",
            )
        )
        batch.add_column(sa.Column("course_id", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("batch_id", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("target_user_ids_json", sa.JSON(), nullable=True))
        batch.add_column(
            sa.Column("priority", sa.Integer(), nullable=False, server_default=sa.text("0"))
        )
        batch.add_column(sa.Column("cta_text", sa.String(length=60), nullable=True))
        batch.add_column(sa.Column("cta_url", sa.String(length=255), nullable=True))
        batch.add_column(
            sa.Column("is_published", sa.Boolean(), nullable=False, server_default=sa.text("1"))
        )

    op.create_table(
        "announcement_dismissals",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "announcement_id",
            sa.Integer(),
            sa.ForeignKey("announcements.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("read_at", sa.DateTime(), nullable=True),
        sa.Column("dismissed_at", sa.DateTime(), nullable=True),
        sa.UniqueConstraint("announcement_id", "user_id", name="uq_ann_user_dismiss"),
    )

    op.create_table(
        "instructor_profiles",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
            unique=True,
        ),
        sa.Column("bio", sa.String(length=1000), nullable=True),
        sa.Column("expertise", sa.String(length=255), nullable=True),
        sa.Column("avatar_url", sa.String(length=255), nullable=True),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )

    op.create_table(
        "interview_templates",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("slug", sa.String(length=80), nullable=False, unique=True),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("role_title", sa.String(length=120), nullable=False),
        sa.Column("category", sa.String(length=40), nullable=False, server_default="technical"),
        sa.Column("difficulty", sa.String(length=20), nullable=False, server_default="medium"),
        sa.Column("description", sa.String(length=500), nullable=True),
        sa.Column("prompts_json", sa.JSON(), nullable=True),
        sa.Column("is_default", sa.Boolean(), nullable=False, server_default=sa.text("0")),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("1")),
        sa.Column(
            "created_by_user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )

    op.create_table(
        "user_template_grants",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column(
            "template_id",
            sa.Integer(),
            sa.ForeignKey("interview_templates.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "granted_by_user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("source", sa.String(length=32), nullable=False, server_default="admin_grant"),
        sa.Column("reason", sa.String(length=255), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=True),
        sa.Column("revoked_at", sa.DateTime(), nullable=True),
        sa.Column(
            "revoked_by_user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index(
        "ix_user_tpl_grant_user", "user_template_grants", ["user_id", "template_id"]
    )

    with op.batch_alter_table("interview_sessions") as batch:
        batch.add_column(sa.Column("template_id", sa.Integer(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("interview_sessions") as batch:
        batch.drop_column("template_id")
    op.drop_index("ix_user_tpl_grant_user", table_name="user_template_grants")
    op.drop_table("user_template_grants")
    op.drop_table("interview_templates")
    op.drop_table("instructor_profiles")
    op.drop_table("announcement_dismissals")
    with op.batch_alter_table("announcements") as batch:
        batch.drop_column("is_published")
        batch.drop_column("cta_url")
        batch.drop_column("cta_text")
        batch.drop_column("priority")
        batch.drop_column("target_user_ids_json")
        batch.drop_column("batch_id")
        batch.drop_column("course_id")
        batch.drop_column("target_audience")
    with op.batch_alter_table("coupons") as batch:
        batch.drop_column("eligible_user_ids_json")
        batch.drop_column("product_code")
    op.drop_index("ix_syllabus_course_order", table_name="course_syllabus_items")
    op.drop_table("course_syllabus_items")
    with op.batch_alter_table("courses") as batch:
        batch.drop_column("sale_ends_at")
        batch.drop_column("sale_starts_at")
        batch.drop_column("visibility")
        batch.drop_column("is_featured")
        batch.drop_column("tags_json")
        batch.drop_column("learning_objectives_json")
        batch.drop_column("prerequisites")
