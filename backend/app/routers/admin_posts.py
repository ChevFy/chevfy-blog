"""Admin blog post CRUD and publish lifecycle endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Path, Query, status

from app.dependencies import DbSession, get_current_admin
from app.schemas import (
    AdminPostDetail,
    AdminPostListResponse,
    AdminPostWriteBody,
    ErrorResponse,
    PostStatus,
)
from app.services import posts as posts_service
from app.services.posts import DuplicateSlugError, PostNotFoundError

router = APIRouter(
    prefix="/admin/posts",
    tags=["admin-posts"],
    dependencies=[Depends(get_current_admin)],
    responses={
        status.HTTP_401_UNAUTHORIZED: {
            "model": ErrorResponse,
            "description": "Not authenticated or invalid/expired token.",
        },
    },
)


@router.get(
    "",
    response_model=AdminPostListResponse,
    status_code=status.HTTP_200_OK,
    summary="List all posts (admin)",
)
async def list_admin_posts(
    db: DbSession,
    post_status: Annotated[
        PostStatus | None,
        Query(
            alias="status",
            description="Optional status filter (`draft` or `published`).",
        ),
    ] = None,
    limit: Annotated[
        int,
        Query(ge=1, le=100, description="Maximum number of posts to return."),
    ] = 50,
    offset: Annotated[
        int,
        Query(ge=0, description="Number of posts to skip."),
    ] = 0,
) -> AdminPostListResponse:
    """Return paginated posts ordered by ``updated_at DESC, created_at DESC``."""
    posts, total = await posts_service.list_admin_posts(
        db,
        status_filter=post_status,
        limit=limit,
        offset=offset,
    )
    return AdminPostListResponse(
        items=[posts_service.to_admin_post_summary(post) for post in posts],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/{id}",
    response_model=AdminPostDetail,
    status_code=status.HTTP_200_OK,
    summary="Get a post by ID (admin)",
    responses={
        status.HTTP_404_NOT_FOUND: {
            "model": ErrorResponse,
            "description": "Post not found.",
        },
    },
)
async def get_admin_post(
    db: DbSession,
    post_id: Annotated[
        UUID,
        Path(alias="id", description="Post UUID."),
    ],
) -> AdminPostDetail:
    """Return full detail (Markdown source + derived HTML) for a draft or published post."""
    try:
        post = await posts_service.get_admin_post(db, post_id)
    except PostNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found") from exc
    return posts_service.to_admin_post_detail(post)


@router.post(
    "",
    response_model=AdminPostDetail,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new post (admin)",
    responses={
        status.HTTP_409_CONFLICT: {
            "model": ErrorResponse,
            "description": "A post with this slug already exists.",
        },
    },
)
async def create_admin_post(
    payload: AdminPostWriteBody,
    db: DbSession,
) -> AdminPostDetail:
    """Create a post, render ``content_html`` server-side, and upsert normalized tags."""
    try:
        post = await posts_service.create_post(db, payload)
    except DuplicateSlugError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A post with this slug already exists",
        ) from exc
    return posts_service.to_admin_post_detail(post)


@router.put(
    "/{id}",
    response_model=AdminPostDetail,
    status_code=status.HTTP_200_OK,
    summary="Replace/update a post (admin)",
    responses={
        status.HTTP_404_NOT_FOUND: {
            "model": ErrorResponse,
            "description": "Post not found.",
        },
        status.HTTP_409_CONFLICT: {
            "model": ErrorResponse,
            "description": "A post with this slug already exists.",
        },
    },
)
async def update_admin_post(
    db: DbSession,
    post_id: Annotated[
        UUID,
        Path(alias="id", description="Post UUID."),
    ],
    payload: AdminPostWriteBody,
) -> AdminPostDetail:
    """Update a post, re-render ``content_html``, sync tags, and enforce status transitions."""
    try:
        post = await posts_service.update_post(db, post_id, payload)
    except PostNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found") from exc
    except DuplicateSlugError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A post with this slug already exists",
        ) from exc
    return posts_service.to_admin_post_detail(post)


@router.delete(
    "/{id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_model=None,
    summary="Delete a post (admin)",
    responses={
        status.HTTP_404_NOT_FOUND: {
            "model": ErrorResponse,
            "description": "Post not found.",
        },
    },
)
async def delete_admin_post(
    db: DbSession,
    post_id: Annotated[
        UUID,
        Path(alias="id", description="Post UUID."),
    ],
) -> None:
    """Delete a post and its ``post_tags`` associations."""
    try:
        await posts_service.delete_post(db, post_id)
    except PostNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found") from exc


@router.post(
    "/{id}/publish",
    response_model=AdminPostDetail,
    status_code=status.HTTP_200_OK,
    summary="Publish a post (admin)",
    responses={
        status.HTTP_404_NOT_FOUND: {
            "model": ErrorResponse,
            "description": "Post not found.",
        },
    },
)
async def publish_admin_post(
    db: DbSession,
    post_id: Annotated[
        UUID,
        Path(alias="id", description="Post UUID."),
    ],
) -> AdminPostDetail:
    """Transition a post to ``published`` (idempotent; preserves existing ``published_at``)."""
    try:
        post = await posts_service.publish_post(db, post_id)
    except PostNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found") from exc
    return posts_service.to_admin_post_detail(post)


@router.post(
    "/{id}/unpublish",
    response_model=AdminPostDetail,
    status_code=status.HTTP_200_OK,
    summary="Unpublish a post (admin)",
    responses={
        status.HTTP_404_NOT_FOUND: {
            "model": ErrorResponse,
            "description": "Post not found.",
        },
    },
)
async def unpublish_admin_post(
    db: DbSession,
    post_id: Annotated[
        UUID,
        Path(alias="id", description="Post UUID."),
    ],
) -> AdminPostDetail:
    """Transition a post back to ``draft`` and clear ``published_at`` (idempotent)."""
    try:
        post = await posts_service.unpublish_post(db, post_id)
    except PostNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found") from exc
    return posts_service.to_admin_post_detail(post)
