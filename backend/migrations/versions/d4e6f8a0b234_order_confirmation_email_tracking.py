"""Track post-payment confirmation email delivery on orders.

Revision ID: d4e6f8a0b234
Revises: c3d5e7f9a123
Create Date: 2026-12-23
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "d4e6f8a0b234"
down_revision: Union[str, None] = "c3d5e7f9a123"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    cols = {c["name"] for c in insp.get_columns("orders")}
    with op.batch_alter_table("orders") as batch:
        if "confirmation_email_sent_at" not in cols:
            batch.add_column(sa.Column("confirmation_email_sent_at", sa.DateTime(), nullable=True))
        if "confirmation_email_error" not in cols:
            batch.add_column(
                sa.Column("confirmation_email_error", sa.String(length=255), nullable=True)
            )


def downgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    cols = {c["name"] for c in insp.get_columns("orders")}
    with op.batch_alter_table("orders") as batch:
        if "confirmation_email_error" in cols:
            batch.drop_column("confirmation_email_error")
        if "confirmation_email_sent_at" in cols:
            batch.drop_column("confirmation_email_sent_at")
