"""Conversational interviewer: per-turn dialogue memory, turn budget, hint state.

Additive only: every new column is nullable or has a server default, so the
migration is safe to run against a live MySQL database with existing interviews.

`dialogue_json` stores the multi-turn transcript for a single question, which
lets the interviewer probe prior turns ("earlier you mentioned Redis...") and
lets the deep report quote the candidate verbatim.

Revision ID: f9c3b7a1e502
Revises: e2b7c9a1d405
Create Date: 2026-12-09
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "f9c3b7a1e502"
down_revision: Union[str, None] = "e2b7c9a1d405"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("interview_turns") as batch:
        batch.add_column(sa.Column("dialogue_json", sa.JSON(), nullable=True))
        batch.add_column(
            sa.Column("turn_count", sa.Integer(), nullable=False, server_default=sa.text("0"))
        )
        batch.add_column(sa.Column("category", sa.String(length=32), nullable=True))
        batch.add_column(sa.Column("last_intent", sa.String(length=32), nullable=True))
        batch.add_column(
            sa.Column("hint_used", sa.Boolean(), nullable=False, server_default=sa.text("0"))
        )


def downgrade() -> None:
    with op.batch_alter_table("interview_turns") as batch:
        batch.drop_column("hint_used")
        batch.drop_column("last_intent")
        batch.drop_column("category")
        batch.drop_column("turn_count")
        batch.drop_column("dialogue_json")
