"""Add Polar checkout references to payment attempts.

Revision ID: 0009_polar_checkout_reference
Revises: 0008_document_keywords
"""
from alembic import op
import sqlalchemy as sa

revision = "0009_polar_checkout_reference"
down_revision = "0008_document_keywords"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("payments", sa.Column("polar_checkout_id", sa.String(255), nullable=True))
    op.add_column("payments", sa.Column("polar_checkout_url", sa.Text(), nullable=True))
    op.create_unique_constraint("uq_payments_polar_checkout_id", "payments", ["polar_checkout_id"])


def downgrade() -> None:
    op.drop_constraint("uq_payments_polar_checkout_id", "payments", type_="unique")
    op.drop_column("payments", "polar_checkout_url")
    op.drop_column("payments", "polar_checkout_id")
