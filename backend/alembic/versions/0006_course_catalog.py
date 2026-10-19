"""Add the course catalog table.

Revision ID: 0006_course_catalog
Revises: 0005_optional_document_metadata
Create Date: 2026-10-19

"""
from alembic import op
import sqlalchemy as sa


revision = "0006_course_catalog"
down_revision = "0005_optional_document_metadata"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "courses",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("name"),
    )


def downgrade() -> None:
    op.drop_table("courses")
