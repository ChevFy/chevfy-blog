"""Initial chevfy-blog schema: posts, tags, post_tags, admin, post_status enum.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-09 00:00:00.000000+00:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0001_initial_schema"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

post_status_enum = postgresql.ENUM(
    "draft",
    "published",
    name="post_status",
    create_type=False,
)


def upgrade() -> None:
    postgresql.ENUM("draft", "published", name="post_status").create(
        op.get_bind(),
        checkfirst=True,
    )

    op.create_table(
        "posts",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("slug", sa.Text(), nullable=False),
        sa.Column("content_markdown", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("content_html", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("excerpt", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("cover_image", sa.Text(), nullable=True),
        sa.Column("og_image", sa.Text(), nullable=True),
        sa.Column("meta_description", sa.Text(), nullable=True),
        sa.Column(
            "status",
            post_status_enum,
            server_default=sa.text("'draft'"),
            nullable=False,
        ),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name="pk_posts"),
        sa.UniqueConstraint("slug", name="uq_posts_slug"),
        sa.CheckConstraint("length(btrim(title)) > 0", name="ck_posts_title_nonempty"),
        sa.CheckConstraint("length(btrim(slug)) > 0", name="ck_posts_slug_nonempty"),
        sa.CheckConstraint(
            "(status = 'draft' AND published_at IS NULL) "
            "OR (status = 'published' AND published_at IS NOT NULL)",
            name="ck_posts_status_published_at",
        ),
    )
    op.create_index(
        "ix_posts_status_published_at",
        "posts",
        ["status", sa.text("published_at DESC"), sa.text("created_at DESC")],
        unique=False,
    )
    op.create_index(
        "ix_posts_updated_at",
        "posts",
        [sa.text("updated_at DESC"), sa.text("created_at DESC")],
        unique=False,
    )

    op.create_table(
        "tags",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("slug", sa.Text(), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_tags"),
        sa.UniqueConstraint("name", name="uq_tags_name"),
        sa.UniqueConstraint("slug", name="uq_tags_slug"),
        sa.CheckConstraint("length(btrim(name)) > 0", name="ck_tags_name_nonempty"),
        sa.CheckConstraint("length(btrim(slug)) > 0", name="ck_tags_slug_nonempty"),
    )

    op.create_table(
        "post_tags",
        sa.Column("post_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("tag_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["post_id"],
            ["posts.id"],
            name="fk_post_tags_post_id_posts",
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["tag_id"],
            ["tags.id"],
            name="fk_post_tags_tag_id_tags",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("post_id", "tag_id", name="pk_post_tags"),
    )
    op.create_index("ix_post_tags_tag_id", "post_tags", ["tag_id", "post_id"], unique=False)

    op.create_table(
        "admin",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("username", sa.Text(), nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name="pk_admin"),
        sa.UniqueConstraint("username", name="uq_admin_username"),
        sa.CheckConstraint("length(btrim(username)) > 0", name="ck_admin_username_nonempty"),
    )


def downgrade() -> None:
    op.drop_table("admin")
    op.drop_index("ix_post_tags_tag_id", table_name="post_tags")
    op.drop_table("post_tags")
    op.drop_table("tags")
    op.drop_index("ix_posts_updated_at", table_name="posts")
    op.drop_index("ix_posts_status_published_at", table_name="posts")
    op.drop_table("posts")
    postgresql.ENUM("draft", "published", name="post_status").drop(
        op.get_bind(),
        checkfirst=True,
    )
