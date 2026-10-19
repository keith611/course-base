"""make document catalog metadata optional

Revision ID: 0005_optional_document_metadata
Revises: 0004_document_reviews
Create Date: 2026-10-19

"""
from alembic import op
import sqlalchemy as sa


revision = "0005_optional_document_metadata"
down_revision = "0004_document_reviews"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("documents") as batch_op:
        batch_op.alter_column(
            "university_id", existing_type=sa.Integer(), nullable=True,
        )
        batch_op.alter_column(
            "document_type_id", existing_type=sa.Integer(), nullable=True,
        )
        batch_op.alter_column(
            "country_id", existing_type=sa.Integer(), nullable=True,
        )
        batch_op.alter_column(
            "year", existing_type=sa.Integer(), nullable=True,
        )


def downgrade() -> None:
    with op.batch_alter_table("documents") as batch_op:
        batch_op.alter_column(
            "university_id", existing_type=sa.Integer(), nullable=False,
        )
        batch_op.alter_column(
            "document_type_id", existing_type=sa.Integer(), nullable=False,
        )
        batch_op.alter_column(
            "country_id", existing_type=sa.Integer(), nullable=False,
        )
        batch_op.alter_column(
            "year", existing_type=sa.Integer(), nullable=False,
        )
