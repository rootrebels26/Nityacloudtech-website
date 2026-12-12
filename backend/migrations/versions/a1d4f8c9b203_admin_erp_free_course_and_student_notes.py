"""Admin ERP additions: non-destructive free course override and student admin notes.

Additive only: preserves all existing courses, prices, users, orders, and entitlements.

Revision ID: a1d4f8c9b203
Revises: f9c3b7a1e502
Create Date: 2026-12-11
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "a1d4f8c9b203"
down_revision: Union[str, None] = "f9c3b7a1e502"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("courses") as batch:
        batch.add_column(
            sa.Column(
                "is_free_override",
                sa.Boolean(),
                nullable=False,
                server_default=sa.text("0"),
            )
        )

    with op.batch_alter_table("users") as batch:
        batch.add_column(sa.Column("admin_notes", sa.Text(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.drop_column("admin_notes")

    with op.batch_alter_table("courses") as batch:
        batch.drop_column("is_free_override")
