"""Store all generated document preview page storage keys.

Revision ID: 0007_document_preview_pages
Revises: 0006_course_catalog
Create Date: 2026-10-20

"""
from alembic import op
import sqlalchemy as sa


revision = "0007_document_preview_pages"
down_revision = "0006_course_catalog"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "documents",
        sa.Column("preview_page_paths", sa.JSON(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("documents", "preview_page_paths")
