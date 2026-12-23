"""Guest checkout activation tokens, order expiry, and account linking status.

Revision ID: c3d5e7f9a123
Revises: b2c4d6e8f012
Create Date: 2026-12-23
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "c3d5e7f9a123"
down_revision: Union[str, None] = "b2c4d6e8f012"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    order_cols = {c["name"] for c in insp.get_columns("orders")}
    with op.batch_alter_table("orders") as batch:
        if "account_linking_status" not in order_cols:
            batch.add_column(
                sa.Column(
                    "account_linking_status",
                    sa.String(length=24),
                    nullable=False,
                    server_default="not_required",
                )
            )
        if "expires_at" not in order_cols:
            batch.add_column(sa.Column("expires_at", sa.DateTime(), nullable=True))

    if "guest_activation_tokens" not in set(insp.get_table_names()):
        op.create_table(
            "guest_activation_tokens",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column(
                "order_id",
                sa.Integer(),
                sa.ForeignKey("orders.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column(
                "guest_customer_id",
                sa.Integer(),
                sa.ForeignKey("guest_customers.id", ondelete="CASCADE"),
                nullable=True,
            ),
            sa.Column("email", sa.String(length=255), nullable=False),
            sa.Column("token_hash", sa.String(length=64), nullable=False, unique=True),
            sa.Column(
                "purpose",
                sa.String(length=24),
                nullable=False,
                server_default="activate_new",
            ),
            sa.Column("expires_at", sa.DateTime(), nullable=False),
            sa.Column("used_at", sa.DateTime(), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )
        op.create_index("ix_guest_act_order", "guest_activation_tokens", ["order_id"])
        op.create_index("ix_guest_act_email", "guest_activation_tokens", ["email"])


def downgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    if "guest_activation_tokens" in set(insp.get_table_names()):
        op.drop_index("ix_guest_act_email", table_name="guest_activation_tokens")
        op.drop_index("ix_guest_act_order", table_name="guest_activation_tokens")
        op.drop_table("guest_activation_tokens")

    order_cols = {c["name"] for c in insp.get_columns("orders")}
    with op.batch_alter_table("orders") as batch:
        if "expires_at" in order_cols:
            batch.drop_column("expires_at")
        if "account_linking_status" in order_cols:
            batch.drop_column("account_linking_status")
