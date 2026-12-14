"""Public read-only blog post and tag endpoints."""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Path, Query, status

from app.dependencies import DbSession
from app.schemas import (
    ErrorResponse,
    PostDetail,
    PostListResponse,
    TagListResponse,
    TagPostsResponse,
    TagResponse,
)
from app.services import posts as posts_service
from app.services.posts import PostNotFoundError, TagNotFoundError

router = APIRouter(tags=["public"])


@router.get(
    "/posts",
    response_model=PostListResponse,
    status_code=status.HTTP_200_OK,
    summary="List published posts",
)
async def list_published_posts(
    db: DbSession,
    limit: Annotated[
        int,
        Query(ge=1, le=100, description="Maximum number of published posts to return."),
    ] = 20,
    offset: Annotated[
        int,
        Query(ge=0, description="Number of published posts to skip."),
    ] = 0,
) -> PostListResponse:
    """Return paginated published posts ordered by ``published_at DESC, created_at DESC``."""
    posts, total = await posts_service.list_published_posts(db, limit=limit, offset=offset)
    return PostListResponse(
        items=[posts_service.to_post_summary(post) for post in posts],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/posts/{slug}",
    response_model=PostDetail,
    status_code=status.HTTP_200_OK,
    summary="Get a published post by slug",
    responses={
        status.HTTP_404_NOT_FOUND: {
            "model": ErrorResponse,
            "description": "Published post not found (or post is still a draft).",
        },
    },
)
async def get_published_post(
    db: DbSession,
    slug: Annotated[
        str,
        Path(
            min_length=1,
            max_length=200,
            description="URL-decoded UTF-8 post slug (Thai and Latin characters supported).",
        ),
    ],
) -> PostDetail:
    """Return a single published post with server-rendered HTML (never Markdown source)."""
    try:
        post = await posts_service.get_published_post_by_slug(db, slug)
    except PostNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found") from exc
    return posts_service.to_post_detail(post)


@router.get(
    "/tags",
    response_model=TagListResponse,
    status_code=status.HTTP_200_OK,
    summary="List tags with published post counts",
)
async def list_published_tags(db: DbSession) -> TagListResponse:
    """Return tags associated with at least one published post, ordered by ``name ASC``."""
    items = await posts_service.list_published_tags(db)
    return TagListResponse(items=items)


@router.get(
    "/tags/{slug}/posts",
    response_model=TagPostsResponse,
    status_code=status.HTTP_200_OK,
    summary="List published posts for a tag",
    responses={
        status.HTTP_404_NOT_FOUND: {
            "model": ErrorResponse,
            "description": "Tag slug not found.",
        },
    },
)
async def list_posts_by_tag(
    db: DbSession,
    slug: Annotated[
        str,
        Path(
            min_length=1,
            max_length=200,
            description="URL-decoded UTF-8 tag slug.",
        ),
    ],
    limit: Annotated[
        int,
        Query(ge=1, le=100, description="Maximum number of published posts to return."),
    ] = 20,
    offset: Annotated[
        int,
        Query(ge=0, description="Number of published posts to skip."),
    ] = 0,
) -> TagPostsResponse:
    """Return paginated published posts belonging to the tag identified by ``slug``."""
    try:
        tag, posts, total = await posts_service.list_published_posts_by_tag(
            db,
            slug,
            limit=limit,
            offset=offset,
        )
    except TagNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tag not found") from exc

    return TagPostsResponse(
        tag=TagResponse.model_validate(tag),
        items=[posts_service.to_post_summary(post) for post in posts],
        total=total,
        limit=limit,
        offset=offset,
    )
