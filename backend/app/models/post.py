"""SQLAlchemy 2.0 ORM model for blog posts."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Enum,
    Index,
    PrimaryKeyConstraint,
    Text,
    UniqueConstraint,
    desc,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.tag import post_tags
from app.schemas.common import PostStatus

if TYPE_CHECKING:
    from app.models.tag import Tag

post_status_enum = Enum(
    PostStatus,
    name="post_status",
    values_callable=lambda enum_cls: [member.value for member in enum_cls],
    native_enum=True,
)


class Post(Base):
    """Blog post storing Markdown authoring source and server-derived HTML."""

    __tablename__ = "posts"
    __table_args__ = (
        PrimaryKeyConstraint("id", name="pk_posts"),
        UniqueConstraint("slug", name="uq_posts_slug"),
        CheckConstraint("length(btrim(title)) > 0", name="ck_posts_title_nonempty"),
        CheckConstraint("length(btrim(slug)) > 0", name="ck_posts_slug_nonempty"),
        CheckConstraint(
            "(status = 'draft' AND published_at IS NULL) "
            "OR (status = 'published' AND published_at IS NOT NULL)",
            name="ck_posts_status_published_at",
        ),
        Index(
            "ix_posts_status_published_at",
            "status",
            desc("published_at"),
            desc("created_at"),
        ),
        Index(
            "ix_posts_updated_at",
            desc("updated_at"),
            desc("created_at"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
        nullable=False,
    )
    title: Mapped[str] = mapped_column(Text, nullable=False)
    slug: Mapped[str] = mapped_column(Text, nullable=False)
    content_markdown: Mapped[str] = mapped_column(
        Text,
        default="",
        server_default=text("''"),
        nullable=False,
    )
    content_html: Mapped[str] = mapped_column(
        Text,
        default="",
        server_default=text("''"),
        nullable=False,
    )
    excerpt: Mapped[str] = mapped_column(
        Text,
        default="",
        server_default=text("''"),
        nullable=False,
    )
    cover_image: Mapped[str | None] = mapped_column(Text, default=None, nullable=True)
    og_image: Mapped[str | None] = mapped_column(Text, default=None, nullable=True)
    meta_description: Mapped[str | None] = mapped_column(Text, default=None, nullable=True)
    status: Mapped[PostStatus] = mapped_column(
        post_status_enum,
        default=PostStatus.DRAFT,
        server_default=text("'draft'"),
        nullable=False,
    )
    published_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        default=None,
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    tags: Mapped[list[Tag]] = relationship(
        "Tag",
        secondary=post_tags,
        back_populates="posts",
        order_by="Tag.name",
    )
