"""add customer accounts and link orders

Revision ID: 0002_customer_accounts
Revises: 0001_initial
Create Date: 2026-10-04

"""
from alembic import op
import sqlalchemy as sa


revision = "0002_customer_accounts"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "customers",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("uuid", sa.String(36), nullable=False, unique=True),
        sa.Column("email", sa.String(255), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("full_name", sa.String(255), nullable=True),
        sa.Column("is_active", sa.Boolean, nullable=False,
                  server_default=sa.true()),
        sa.Column("created_at", sa.DateTime, nullable=False,
                  server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime, nullable=False,
                  server_default=sa.func.now()),
    )
    op.create_index("ix_customers_email", "customers", ["email"])

    op.add_column("orders", sa.Column(
        "customer_id", sa.Integer, nullable=True))
    op.create_foreign_key(
        "fk_orders_customer_id_customers",
        "orders",
        "customers",
        ["customer_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index("ix_orders_customer_id", "orders", ["customer_id"])


def downgrade() -> None:
    op.drop_index("ix_orders_customer_id", table_name="orders")
    op.drop_constraint("fk_orders_customer_id_customers",
                       "orders", type_="foreignkey")
    op.drop_column("orders", "customer_id")
    op.drop_index("ix_customers_email", table_name="customers")
    op.drop_table("customers")
