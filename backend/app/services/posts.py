"""Post and tag persistence, lifecycle transitions, Markdown derivation, and public queries."""

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import desc, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.post import Post
from app.models.tag import Tag, post_tags
from app.schemas.common import PostStatus
from app.schemas.post import (
    AdminPostDetail,
    AdminPostSummary,
    AdminPostWriteBody,
    PostDetail,
    PostSummary,
)
from app.schemas.tag import TagResponse, TagWithCountResponse
from app.services.markdown import calculate_reading_time, render_markdown
from app.services.slug import slugify


class PostNotFoundError(Exception):
    """Raised when a requested post does not exist (or is not published on public routes)."""


class TagNotFoundError(Exception):
    """Raised when a requested tag slug does not exist."""


class DuplicateSlugError(Exception):
    """Raised when creating or updating a post would violate unique post slug."""


def _is_slug_unique_violation(exc: IntegrityError) -> bool:
    """Return True if an IntegrityError stems from the posts.slug unique constraint."""
    orig = getattr(exc, "orig", None)
    constraint_name = getattr(orig, "constraint_name", None)
    if constraint_name == "uq_posts_slug":
        return True
    return "uq_posts_slug" in str(exc)


def _resolve_slug(payload: AdminPostWriteBody) -> str:
    """Resolve the canonical post slug from explicit slug or title."""
    return payload.slug if payload.slug is not None else slugify(payload.title)


async def _upsert_tags(session: AsyncSession, tag_names: list[str]) -> list[Tag]:
    """Upsert normalized tags by slug and return matching ORM Tag instances."""
    ordered_pairs: list[tuple[str, str]] = []
    seen_slugs: set[str] = set()
    for raw_name in tag_names:
        name = raw_name.strip()
        if not name:
            continue
        tag_slug = slugify(name)
        if not tag_slug or tag_slug in seen_slugs:
            continue
        seen_slugs.add(tag_slug)
        ordered_pairs.append((name, tag_slug))

    if not ordered_pairs:
        return []

    rows_to_insert = [{"name": name, "slug": tag_slug} for name, tag_slug in ordered_pairs]
    stmt = pg_insert(Tag).values(rows_to_insert).on_conflict_do_nothing()
    await session.execute(stmt)
    await session.flush()

    slugs = [tag_slug for _, tag_slug in ordered_pairs]
    result = await session.execute(select(Tag).where(Tag.slug.in_(slugs)).order_by(Tag.name.asc()))
    return list(result.scalars().all())


def to_post_summary(post: Post) -> PostSummary:
    """Convert a published Post ORM object into a public PostSummary DTO."""
    if post.published_at is None:
        raise ValueError("Published post is missing published_at timestamp.")
    return PostSummary(
        id=post.id,
        title=post.title,
        slug=post.slug,
        excerpt=post.excerpt,
        cover_image=post.cover_image,
        tags=[TagResponse.model_validate(tag) for tag in post.tags],
        published_at=post.published_at,
        reading_time=calculate_reading_time(post.content_html),
    )


def to_post_detail(post: Post) -> PostDetail:
    """Convert a published Post ORM object into a public PostDetail DTO."""
    if post.published_at is None:
        raise ValueError("Published post is missing published_at timestamp.")
    return PostDetail(
        id=post.id,
        title=post.title,
        slug=post.slug,
        excerpt=post.excerpt,
        content_html=post.content_html,
        cover_image=post.cover_image,
        og_image=post.og_image,
        meta_description=post.meta_description,
        tags=[TagResponse.model_validate(tag) for tag in post.tags],
        published_at=post.published_at,
        updated_at=post.updated_at,
        reading_time=calculate_reading_time(post.content_html),
    )


def to_admin_post_summary(post: Post) -> AdminPostSummary:
    """Convert a Post ORM object into an AdminPostSummary DTO."""
    return AdminPostSummary(
        id=post.id,
        title=post.title,
        slug=post.slug,
        excerpt=post.excerpt,
        cover_image=post.cover_image,
        status=post.status,
        tags=[TagResponse.model_validate(tag) for tag in post.tags],
        published_at=post.published_at,
        created_at=post.created_at,
        updated_at=post.updated_at,
    )


def to_admin_post_detail(post: Post) -> AdminPostDetail:
    """Convert a Post ORM object into an AdminPostDetail DTO."""
    return AdminPostDetail(
        id=post.id,
        title=post.title,
        slug=post.slug,
        excerpt=post.excerpt,
        content_markdown=post.content_markdown,
        content_html=post.content_html,
        cover_image=post.cover_image,
        og_image=post.og_image,
        meta_description=post.meta_description,
        status=post.status,
        tags=[TagResponse.model_validate(tag) for tag in post.tags],
        published_at=post.published_at,
        created_at=post.created_at,
        updated_at=post.updated_at,
        reading_time=calculate_reading_time(post.content_html),
    )


async def _load_post_by_id(session: AsyncSession, post_id: UUID) -> Post:
    """Fetch a post by UUID with eager-loaded tags or raise PostNotFoundError."""
    result = await session.execute(
        select(Post).options(selectinload(Post.tags)).where(Post.id == post_id)
    )
    post = result.scalar_one_or_none()
    if post is None:
        raise PostNotFoundError(f"Post {post_id} not found")
    return post


async def list_admin_posts(
    session: AsyncSession,
    *,
    status_filter: PostStatus | None = None,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[Post], int]:
    """List posts for admin dashboard ordered by updated_at DESC, created_at DESC."""
    base_filter = []
    if status_filter is not None:
        base_filter.append(Post.status == status_filter)

    count_stmt = select(func.count(Post.id)).where(*base_filter)
    total = int((await session.execute(count_stmt)).scalar_one())

    items_stmt = (
        select(Post)
        .options(selectinload(Post.tags))
        .where(*base_filter)
        .order_by(desc(Post.updated_at), desc(Post.created_at))
        .limit(limit)
        .offset(offset)
    )
    items = list((await session.execute(items_stmt)).scalars().all())
    return items, total


async def get_admin_post(session: AsyncSession, post_id: UUID) -> Post:
    """Fetch any post (draft or published) by UUID."""
    return await _load_post_by_id(session, post_id)


async def create_post(session: AsyncSession, payload: AdminPostWriteBody) -> Post:
    """Create a new post with server-derived HTML, normalized tags, and unique slug check."""
    resolved_slug = _resolve_slug(payload)

    existing_id = (
        await session.execute(select(Post.id).where(Post.slug == resolved_slug))
    ).scalar_one_or_none()
    if existing_id is not None:
        raise DuplicateSlugError("A post with this slug already exists")

    now = datetime.now(UTC)
    published_at = now if payload.status == PostStatus.PUBLISHED else None
    content_html = render_markdown(payload.content_markdown)

    tags = await _upsert_tags(session, payload.tags)
    post = Post(
        title=payload.title,
        slug=resolved_slug,
        content_markdown=payload.content_markdown,
        content_html=content_html,
        excerpt=payload.excerpt,
        cover_image=payload.cover_image,
        og_image=payload.og_image,
        meta_description=payload.meta_description,
        status=payload.status,
        published_at=published_at,
        created_at=now,
        updated_at=now,
        tags=tags,
    )
    session.add(post)

    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        if _is_slug_unique_violation(exc):
            raise DuplicateSlugError("A post with this slug already exists") from exc
        raise

    return await _load_post_by_id(session, post.id)


async def update_post(session: AsyncSession, post_id: UUID, payload: AdminPostWriteBody) -> Post:
    """Update an existing post, re-render HTML, sync tags, and apply status transitions."""
    post = await _load_post_by_id(session, post_id)
    resolved_slug = _resolve_slug(payload)

    if resolved_slug != post.slug:
        conflict_id = (
            await session.execute(
                select(Post.id).where(Post.slug == resolved_slug, Post.id != post_id)
            )
        ).scalar_one_or_none()
        if conflict_id is not None:
            raise DuplicateSlugError("A post with this slug already exists")

    now = datetime.now(UTC)
    if payload.status == PostStatus.PUBLISHED:
        # Preserve original published_at when remaining published; set now when draft -> published
        new_published_at = post.published_at if post.published_at is not None else now
    else:
        # Moving to draft (or staying draft) clears published_at
        new_published_at = None

    post.title = payload.title
    post.slug = resolved_slug
    post.content_markdown = payload.content_markdown
    post.content_html = render_markdown(payload.content_markdown)
    post.excerpt = payload.excerpt
    post.cover_image = payload.cover_image
    post.og_image = payload.og_image
    post.meta_description = payload.meta_description
    post.status = payload.status
    post.published_at = new_published_at
    post.updated_at = now
    post.tags = await _upsert_tags(session, payload.tags)

    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        if _is_slug_unique_violation(exc):
            raise DuplicateSlugError("A post with this slug already exists") from exc
        raise

    return await _load_post_by_id(session, post.id)


async def delete_post(session: AsyncSession, post_id: UUID) -> None:
    """Delete a post and cascade-remove its post_tags links."""
    post = await _load_post_by_id(session, post_id)
    await session.delete(post)
    await session.commit()


async def publish_post(session: AsyncSession, post_id: UUID) -> Post:
    """Transition a post to published (idempotent; preserves original published_at)."""
    post = await _load_post_by_id(session, post_id)
    if post.status == PostStatus.PUBLISHED and post.published_at is not None:
        return post

    now = datetime.now(UTC)
    post.status = PostStatus.PUBLISHED
    post.published_at = now
    post.updated_at = now
    await session.commit()
    return await _load_post_by_id(session, post.id)


async def unpublish_post(session: AsyncSession, post_id: UUID) -> Post:
    """Transition a post to draft and clear published_at (idempotent)."""
    post = await _load_post_by_id(session, post_id)
    if post.status == PostStatus.DRAFT and post.published_at is None:
        return post

    post.status = PostStatus.DRAFT
    post.published_at = None
    post.updated_at = datetime.now(UTC)
    await session.commit()
    return await _load_post_by_id(session, post.id)


async def list_published_posts(
    session: AsyncSession,
    *,
    limit: int = 20,
    offset: int = 0,
) -> tuple[list[Post], int]:
    """List published posts ordered by published_at DESC, created_at DESC."""
    count_stmt = select(func.count(Post.id)).where(Post.status == PostStatus.PUBLISHED)
    total = int((await session.execute(count_stmt)).scalar_one())

    items_stmt = (
        select(Post)
        .options(selectinload(Post.tags))
        .where(Post.status == PostStatus.PUBLISHED)
        .order_by(desc(Post.published_at), desc(Post.created_at))
        .limit(limit)
        .offset(offset)
    )
    items = list((await session.execute(items_stmt)).scalars().all())
    return items, total


async def get_published_post_by_slug(session: AsyncSession, slug: str) -> Post:
    """Fetch a single published post by UTF-8 slug, or raise PostNotFoundError."""
    if "\x00" in slug:
        raise PostNotFoundError("Published post not found")
    result = await session.execute(
        select(Post)
        .options(selectinload(Post.tags))
        .where(Post.slug == slug, Post.status == PostStatus.PUBLISHED)
    )
    post = result.scalar_one_or_none()
    if post is None:
        raise PostNotFoundError(f"Published post '{slug}' not found")
    return post


async def list_published_tags(session: AsyncSession) -> list[TagWithCountResponse]:
    """Return tags with >= 1 published post and accurate counts, ordered by name ASC."""
    stmt = (
        select(Tag, func.count(Post.id).label("post_count"))
        .join(post_tags, Tag.id == post_tags.c.tag_id)
        .join(Post, Post.id == post_tags.c.post_id)
        .where(Post.status == PostStatus.PUBLISHED)
        .group_by(Tag.id)
        .having(func.count(Post.id) >= 1)
        .order_by(Tag.name.asc())
    )
    rows = (await session.execute(stmt)).all()
    return [
        TagWithCountResponse(
            id=tag.id,
            name=tag.name,
            slug=tag.slug,
            post_count=int(post_count),
        )
        for tag, post_count in rows
    ]


async def list_published_posts_by_tag(
    session: AsyncSession,
    tag_slug: str,
    *,
    limit: int = 20,
    offset: int = 0,
) -> tuple[Tag, list[Post], int]:
    """Fetch a tag by slug and its paginated published posts ordered by published_at DESC."""
    if "\x00" in tag_slug:
        raise TagNotFoundError("Tag not found")
    tag = (await session.execute(select(Tag).where(Tag.slug == tag_slug))).scalar_one_or_none()
    if tag is None:
        raise TagNotFoundError(f"Tag '{tag_slug}' not found")

    count_stmt = (
        select(func.count(Post.id))
        .join(post_tags, Post.id == post_tags.c.post_id)
        .where(post_tags.c.tag_id == tag.id, Post.status == PostStatus.PUBLISHED)
    )
    total = int((await session.execute(count_stmt)).scalar_one())

    items_stmt = (
        select(Post)
        .options(selectinload(Post.tags))
        .join(post_tags, Post.id == post_tags.c.post_id)
        .where(post_tags.c.tag_id == tag.id, Post.status == PostStatus.PUBLISHED)
        .order_by(desc(Post.published_at), desc(Post.created_at))
        .limit(limit)
        .offset(offset)
    )
    items = list((await session.execute(items_stmt)).scalars().all())
    return tag, items, total
