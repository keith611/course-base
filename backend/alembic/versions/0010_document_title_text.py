"""Allow long document titles.

Revision ID: 0010_document_title_text
Revises: 0009_polar_checkout_reference
"""
from alembic import op
import sqlalchemy as sa

revision = "0010_document_title_text"
down_revision = "0009_polar_checkout_reference"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column("documents", "title", existing_type=sa.String(255),
                    type_=sa.Text(), existing_nullable=False)


def downgrade() -> None:
    too_long = op.get_bind().execute(sa.text(
        "SELECT 1 FROM documents WHERE length(title) > 255 LIMIT 1"
    )).first()
    if too_long:
        raise RuntimeError("Cannot downgrade while document titles exceed 255 characters")
    op.alter_column("documents", "title", existing_type=sa.Text(),
                    type_=sa.String(255), existing_nullable=False)
