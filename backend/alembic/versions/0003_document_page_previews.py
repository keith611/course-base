"""store private first-page document previews

Revision ID: 0003_document_page_previews
Revises: 0002_customer_accounts
Create Date: 2026-10-04

"""
from alembic import op
import sqlalchemy as sa


revision = "0003_document_page_previews"
down_revision = "0002_customer_accounts"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("documents", sa.Column(
        "preview_file_path", sa.String(500), nullable=True))


def downgrade() -> None:
    op.drop_column("documents", "preview_file_path")
