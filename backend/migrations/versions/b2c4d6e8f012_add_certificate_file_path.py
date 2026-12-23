"""Add file_path column to course_certificates.

Revision ID: b2c4d6e8f012
Revises: a1d4f8c9b203
Create Date: 2026-12-23
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b2c4d6e8f012"
down_revision: Union[str, None] = "a1d4f8c9b203"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    cols = {c["name"] for c in sa.inspect(op.get_bind()).get_columns("course_certificates")}
    if "file_path" not in cols:
        with op.batch_alter_table("course_certificates") as batch:
            batch.add_column(sa.Column("file_path", sa.String(length=255), nullable=True))


def downgrade() -> None:
    cols = {c["name"] for c in sa.inspect(op.get_bind()).get_columns("course_certificates")}
    if "file_path" in cols:
        with op.batch_alter_table("course_certificates") as batch:
            batch.drop_column("file_path")
