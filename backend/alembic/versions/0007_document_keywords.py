"""Add searchable keywords to documents.

Revision ID: 0007_document_keywords
Revises: 0006_course_catalog
Create Date: 2026-11-08

"""
from alembic import op
import sqlalchemy as sa


revision = "0007_document_keywords"
down_revision = "0006_course_catalog"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "documents",
        sa.Column("keywords", sa.JSON(), nullable=False, server_default="[]"),
    )


def downgrade() -> None:
    op.drop_column("documents", "keywords")