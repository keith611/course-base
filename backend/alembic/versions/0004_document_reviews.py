"""add document ratings and reviews

Revision ID: 0004_document_reviews
Revises: 0003_document_page_previews
Create Date: 2026-10-05

"""
from alembic import op
import sqlalchemy as sa


revision = "0004_document_reviews"
down_revision = "0003_document_page_previews"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "documents",
        sa.Column("rating_average", sa.Numeric(3, 2),
                  nullable=False, server_default="0"),
    )
    op.add_column(
        "documents",
        sa.Column("review_count", sa.Integer(),
                  nullable=False, server_default="0"),
    )
    op.create_table(
        "document_reviews",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("uuid", sa.String(36), nullable=False, unique=True),
        sa.Column("document_id", sa.Integer(), sa.ForeignKey(
            "documents.id", ondelete="CASCADE"), nullable=False),
        sa.Column("customer_id", sa.Integer(), sa.ForeignKey(
            "customers.id", ondelete="CASCADE"), nullable=False),
        sa.Column("rating", sa.Integer(), nullable=False),
        sa.Column("comment", sa.Text(), nullable=False),
        sa.Column("admin_edited", sa.Boolean(),
                  nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(), nullable=False,
                  server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), nullable=False,
                  server_default=sa.func.now()),
        sa.CheckConstraint("rating >= 1 AND rating <= 5",
                           name="ck_document_reviews_rating_range"),
        sa.UniqueConstraint("document_id", "customer_id",
                            name="uq_document_reviews_customer_document"),
    )
    op.create_index("ix_document_reviews_uuid", "document_reviews", ["uuid"])
    op.create_index("ix_document_reviews_document_id",
                    "document_reviews", ["document_id"])
    op.create_index("ix_document_reviews_customer_id",
                    "document_reviews", ["customer_id"])


def downgrade() -> None:
    op.drop_index("ix_document_reviews_customer_id",
                  table_name="document_reviews")
    op.drop_index("ix_document_reviews_document_id",
                  table_name="document_reviews")
    op.drop_index("ix_document_reviews_uuid", table_name="document_reviews")
    op.drop_table("document_reviews")
    op.drop_column("documents", "review_count")
    op.drop_column("documents", "rating_average")
