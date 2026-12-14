"""SQLAlchemy 2.0 ORM model for tags and the post_tags association table."""

from __future__ import annotations

import uuid
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    Column,
    ForeignKey,
    Index,
    PrimaryKeyConstraint,
    Table,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.post import Post

post_tags = Table(
    "post_tags",
    Base.metadata,
    Column(
        "post_id",
        PG_UUID(as_uuid=True),
        ForeignKey("posts.id", ondelete="CASCADE", name="fk_post_tags_post_id_posts"),
        nullable=False,
    ),
    Column(
        "tag_id",
        PG_UUID(as_uuid=True),
        ForeignKey("tags.id", ondelete="CASCADE", name="fk_post_tags_tag_id_tags"),
        nullable=False,
    ),
    PrimaryKeyConstraint("post_id", "tag_id", name="pk_post_tags"),
    Index("ix_post_tags_tag_id", "tag_id", "post_id"),
)


class Tag(Base):
    """Normalized blog tag with unique display name and Thai-safe UTF-8 slug."""

    __tablename__ = "tags"
    __table_args__ = (
        PrimaryKeyConstraint("id", name="pk_tags"),
        UniqueConstraint("name", name="uq_tags_name"),
        UniqueConstraint("slug", name="uq_tags_slug"),
        CheckConstraint("length(btrim(name)) > 0", name="ck_tags_name_nonempty"),
        CheckConstraint("length(btrim(slug)) > 0", name="ck_tags_slug_nonempty"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(Text, nullable=False)
    slug: Mapped[str] = mapped_column(Text, nullable=False)

    posts: Mapped[list[Post]] = relationship(
        "Post",
        secondary=post_tags,
        back_populates="tags",
    )
