"""Add searchable keywords to documents.

Revision ID: 0008_document_keywords
Revises: 0007_document_preview_pages
Create Date: 2026-11-08

"""
from alembic import op
import sqlalchemy as sa


revision = "0008_document_keywords"
down_revision = "0007_document_preview_pages"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "documents",
        sa.Column("keywords", sa.JSON(), nullable=False, server_default="[]"),
    )


def downgrade() -> None:
    op.drop_column("documents", "keywords")