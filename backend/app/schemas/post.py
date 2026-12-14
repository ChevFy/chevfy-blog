"""Public and admin blog post request/response DTOs."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.common import (
    MAX_SLUG_LENGTH,
    PostStatus,
    normalize_slug,
    validate_optional_http_url,
)
from app.schemas.tag import TagResponse

MAX_TITLE_LENGTH = 300
MAX_EXCERPT_LENGTH = 1_000
MAX_CONTENT_MARKDOWN_LENGTH = 500_000
MAX_META_DESCRIPTION_LENGTH = 300
MAX_TAGS_PER_POST = 20
MAX_TAG_NAME_LENGTH = 50

_EXAMPLE_TAG = {
    "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "name": "Next.js",
    "slug": "nextjs",
}


class PostSummary(BaseModel):
    """Public list item for a published post (excludes body content)."""

    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "examples": [
                {
                    "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
                    "title": "เริ่มต้นกับ Next.js 15 App Router อย่างถูกต้อง",
                    "slug": "getting-started-nextjs-15",
                    "excerpt": "สรุปสิ่งที่เปลี่ยนแปลงใน Next.js 15 และแนวทางการใช้งาน App Router",
                    "cover_image": "https://cdn.example.com/images/2026/12/cover.webp",
                    "tags": [_EXAMPLE_TAG],
                    "published_at": "2026-11-28T00:00:00Z",
                    "reading_time": 4,
                }
            ]
        },
    )

    id: UUID = Field(
        ...,
        description="Unique post identifier (UUIDv4).",
        examples=["9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"],
    )
    title: str = Field(
        ...,
        description="Post title.",
        examples=["เริ่มต้นกับ Next.js 15 App Router อย่างถูกต้อง"],
    )
    slug: str = Field(
        ...,
        description="Unique UTF-8 post slug.",
        examples=["getting-started-nextjs-15"],
    )
    excerpt: str = Field(
        ...,
        description="Short summary displayed on post cards.",
        examples=["สรุปสิ่งที่เปลี่ยนแปลงใน Next.js 15 และแนวทางการใช้งาน App Router"],
    )
    cover_image: str | None = Field(
        default=None,
        description="Cover image URL, if set.",
        examples=["https://cdn.example.com/images/2026/12/cover.webp"],
    )
    tags: list[TagResponse] = Field(
        default_factory=list,
        description="Tags attached to this post.",
    )
    published_at: datetime = Field(
        ...,
        description="UTC timestamp when the post was published.",
        examples=["2026-11-28T00:00:00Z"],
    )
    reading_time: int = Field(
        ...,
        ge=1,
        description="Estimated reading time in minutes (minimum 1).",
        examples=[4],
    )


class PostDetail(BaseModel):
    """Public detail view of a single published post (derived HTML only, never Markdown source)."""

    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "examples": [
                {
                    "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
                    "title": "เริ่มต้นกับ Next.js 15 App Router อย่างถูกต้อง",
                    "slug": "getting-started-nextjs-15",
                    "excerpt": "สรุปสิ่งที่เปลี่ยนแปลงใน Next.js 15 และแนวทางการใช้งาน App Router",
                    "content_html": "<h2>ภาพรวม</h2>\n<p>เนื้อหาบทความ</p>\n",
                    "cover_image": "https://cdn.example.com/images/2026/12/cover.webp",
                    "og_image": "https://cdn.example.com/images/2026/12/og.webp",
                    "meta_description": "สรุปสิ่งที่เปลี่ยนแปลงใน Next.js 15",
                    "tags": [_EXAMPLE_TAG],
                    "published_at": "2026-11-28T00:00:00Z",
                    "updated_at": "2026-11-28T00:00:00Z",
                    "reading_time": 4,
                }
            ]
        },
    )

    id: UUID = Field(
        ...,
        description="Unique post identifier (UUIDv4).",
        examples=["9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"],
    )
    title: str = Field(
        ...,
        description="Post title.",
        examples=["เริ่มต้นกับ Next.js 15 App Router อย่างถูกต้อง"],
    )
    slug: str = Field(
        ...,
        description="Unique UTF-8 post slug.",
        examples=["getting-started-nextjs-15"],
    )
    excerpt: str = Field(
        ...,
        description="Short summary displayed on post cards.",
        examples=["สรุปสิ่งที่เปลี่ยนแปลงใน Next.js 15 และแนวทางการใช้งาน App Router"],
    )
    content_html: str = Field(
        ...,
        description="Server-rendered HTML content derived from Markdown.",
        examples=["<h2>ภาพรวม</h2>\n<p>เนื้อหาบทความ</p>\n"],
    )
    cover_image: str | None = Field(
        default=None,
        description="Cover image URL, if set.",
        examples=["https://cdn.example.com/images/2026/12/cover.webp"],
    )
    og_image: str | None = Field(
        default=None,
        description="OpenGraph SEO image URL, if set.",
        examples=["https://cdn.example.com/images/2026/12/og.webp"],
    )
    meta_description: str | None = Field(
        default=None,
        description="SEO meta description, if set.",
        examples=["สรุปสิ่งที่เปลี่ยนแปลงใน Next.js 15"],
    )
    tags: list[TagResponse] = Field(
        default_factory=list,
        description="Tags attached to this post.",
    )
    published_at: datetime = Field(
        ...,
        description="UTC timestamp when the post was published.",
        examples=["2026-11-28T00:00:00Z"],
    )
    updated_at: datetime = Field(
        ...,
        description="UTC timestamp of the latest modification.",
        examples=["2026-11-28T00:00:00Z"],
    )
    reading_time: int = Field(
        ...,
        ge=1,
        description="Estimated reading time in minutes (minimum 1).",
        examples=[4],
    )


class PostListResponse(BaseModel):
    """Paginated response envelope for ``GET /posts``."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "items": [
                        {
                            "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
                            "title": "เริ่มต้นกับ Next.js 15 App Router อย่างถูกต้อง",
                            "slug": "getting-started-nextjs-15",
                            "excerpt": "สรุปสิ่งที่เปลี่ยนแปลง...",
                            "cover_image": "https://cdn.example.com/images/2026/12/cover.webp",
                            "tags": [_EXAMPLE_TAG],
                            "published_at": "2026-11-28T00:00:00Z",
                            "reading_time": 4,
                        }
                    ],
                    "total": 1,
                    "limit": 20,
                    "offset": 0,
                }
            ]
        }
    )

    items: list[PostSummary] = Field(
        ...,
        description="Published posts ordered by published_at DESC, created_at DESC.",
    )
    total: int = Field(
        ...,
        ge=0,
        description="Total number of matching published posts.",
        examples=[1],
    )
    limit: int = Field(
        ...,
        ge=1,
        le=100,
        description="Requested page size.",
        examples=[20],
    )
    offset: int = Field(
        ...,
        ge=0,
        description="Requested pagination offset.",
        examples=[0],
    )


class TagPostsResponse(BaseModel):
    """Paginated response envelope for ``GET /tags/{slug}/posts``."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "tag": _EXAMPLE_TAG,
                    "items": [
                        {
                            "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
                            "title": "เริ่มต้นกับ Next.js 15 App Router อย่างถูกต้อง",
                            "slug": "getting-started-nextjs-15",
                            "excerpt": "สรุปสิ่งที่เปลี่ยนแปลง...",
                            "cover_image": "https://cdn.example.com/images/2026/12/cover.webp",
                            "tags": [_EXAMPLE_TAG],
                            "published_at": "2026-11-28T00:00:00Z",
                            "reading_time": 4,
                        }
                    ],
                    "total": 1,
                    "limit": 20,
                    "offset": 0,
                }
            ]
        }
    )

    tag: TagResponse = Field(
        ...,
        description="Resolved tag metadata for the requested slug.",
    )
    items: list[PostSummary] = Field(
        ...,
        description="Published posts carrying this tag, ordered by published_at DESC.",
    )
    total: int = Field(
        ...,
        ge=0,
        description="Total number of published posts carrying this tag.",
        examples=[1],
    )
    limit: int = Field(
        ...,
        ge=1,
        le=100,
        description="Requested page size.",
        examples=[20],
    )
    offset: int = Field(
        ...,
        ge=0,
        description="Requested pagination offset.",
        examples=[0],
    )


class AdminPostSummary(BaseModel):
    """Admin dashboard list item for ``GET /admin/posts``."""

    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "examples": [
                {
                    "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
                    "title": "เริ่มต้นกับ Next.js 15 App Router อย่างถูกต้อง",
                    "slug": "getting-started-nextjs-15",
                    "excerpt": "สรุปสิ่งที่เปลี่ยนแปลง...",
                    "cover_image": "https://cdn.example.com/images/2026/12/cover.webp",
                    "status": "draft",
                    "tags": [_EXAMPLE_TAG],
                    "published_at": None,
                    "created_at": "2026-12-09T05:00:00Z",
                    "updated_at": "2026-12-09T05:10:00Z",
                }
            ]
        },
    )

    id: UUID = Field(
        ...,
        description="Unique post identifier (UUIDv4).",
        examples=["9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"],
    )
    title: str = Field(
        ...,
        description="Post title.",
        examples=["เริ่มต้นกับ Next.js 15 App Router อย่างถูกต้อง"],
    )
    slug: str = Field(
        ...,
        description="Unique UTF-8 post slug.",
        examples=["getting-started-nextjs-15"],
    )
    excerpt: str = Field(
        ...,
        description="Short summary displayed on post cards.",
        examples=["สรุปสิ่งที่เปลี่ยนแปลง..."],
    )
    cover_image: str | None = Field(
        default=None,
        description="Cover image URL, if set.",
        examples=["https://cdn.example.com/images/2026/12/cover.webp"],
    )
    status: PostStatus = Field(
        ...,
        description="Publication status (`draft` or `published`).",
        examples=["draft"],
    )
    tags: list[TagResponse] = Field(
        default_factory=list,
        description="Tags attached to this post.",
    )
    published_at: datetime | None = Field(
        default=None,
        description="UTC publication timestamp (null when status is `draft`).",
        examples=[None],
    )
    created_at: datetime = Field(
        ...,
        description="UTC creation timestamp.",
        examples=["2026-12-09T05:00:00Z"],
    )
    updated_at: datetime = Field(
        ...,
        description="UTC last-updated timestamp.",
        examples=["2026-12-09T05:10:00Z"],
    )


class AdminPostDetail(BaseModel):
    """Full post representation returned by admin create/get/update/publish/unpublish endpoints."""

    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "examples": [
                {
                    "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
                    "title": "เริ่มต้นกับ Next.js 15 App Router อย่างถูกต้อง",
                    "slug": "getting-started-nextjs-15",
                    "excerpt": "สรุปสิ่งที่เปลี่ยนแปลง...",
                    "content_markdown": "## หัวข้อ\n\nเนื้อหา",
                    "content_html": "<h2>หัวข้อ</h2>\n<p>เนื้อหา</p>\n",
                    "cover_image": "https://cdn.example.com/images/2026/12/cover.webp",
                    "og_image": None,
                    "meta_description": None,
                    "status": "published",
                    "tags": [_EXAMPLE_TAG],
                    "published_at": "2026-12-09T05:10:00Z",
                    "created_at": "2026-12-09T05:00:00Z",
                    "updated_at": "2026-12-09T05:10:00Z",
                    "reading_time": 1,
                }
            ]
        },
    )

    id: UUID = Field(
        ...,
        description="Unique post identifier (UUIDv4).",
        examples=["9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"],
    )
    title: str = Field(
        ...,
        description="Post title.",
        examples=["เริ่มต้นกับ Next.js 15 App Router อย่างถูกต้อง"],
    )
    slug: str = Field(
        ...,
        description="Unique UTF-8 post slug.",
        examples=["getting-started-nextjs-15"],
    )
    excerpt: str = Field(
        ...,
        description="Short summary displayed on post cards.",
        examples=["สรุปสิ่งที่เปลี่ยนแปลง..."],
    )
    content_markdown: str = Field(
        ...,
        description="Authoring Markdown source of truth.",
        examples=["## หัวข้อ\n\nเนื้อหา"],
    )
    content_html: str = Field(
        ...,
        description="Server-derived HTML rendered from content_markdown.",
        examples=["<h2>หัวข้อ</h2>\n<p>เนื้อหา</p>\n"],
    )
    cover_image: str | None = Field(
        default=None,
        description="Cover image URL, if set.",
        examples=["https://cdn.example.com/images/2026/12/cover.webp"],
    )
    og_image: str | None = Field(
        default=None,
        description="OpenGraph image URL, if set.",
        examples=[None],
    )
    meta_description: str | None = Field(
        default=None,
        description="SEO meta description, if set.",
        examples=[None],
    )
    status: PostStatus = Field(
        ...,
        description="Publication status (`draft` or `published`).",
        examples=["published"],
    )
    tags: list[TagResponse] = Field(
        default_factory=list,
        description="Tags attached to this post.",
    )
    published_at: datetime | None = Field(
        default=None,
        description="UTC publication timestamp (null when status is `draft`).",
        examples=["2026-12-09T05:10:00Z"],
    )
    created_at: datetime = Field(
        ...,
        description="UTC creation timestamp.",
        examples=["2026-12-09T05:00:00Z"],
    )
    updated_at: datetime = Field(
        ...,
        description="UTC last-updated timestamp.",
        examples=["2026-12-09T05:10:00Z"],
    )
    reading_time: int = Field(
        ...,
        ge=1,
        description="Estimated reading time in minutes (minimum 1).",
        examples=[1],
    )


class AdminPostListResponse(BaseModel):
    """Paginated response envelope for ``GET /admin/posts``."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "items": [
                        {
                            "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
                            "title": "เริ่มต้นกับ Next.js 15 App Router อย่างถูกต้อง",
                            "slug": "getting-started-nextjs-15",
                            "excerpt": "สรุปสิ่งที่เปลี่ยนแปลง...",
                            "cover_image": "https://cdn.example.com/images/2026/12/cover.webp",
                            "status": "draft",
                            "tags": [_EXAMPLE_TAG],
                            "published_at": None,
                            "created_at": "2026-12-09T05:00:00Z",
                            "updated_at": "2026-12-09T05:10:00Z",
                        }
                    ],
                    "total": 1,
                    "limit": 50,
                    "offset": 0,
                }
            ]
        }
    )

    items: list[AdminPostSummary] = Field(
        ...,
        description="Posts ordered by updated_at DESC, created_at DESC.",
    )
    total: int = Field(
        ...,
        ge=0,
        description="Total number of matching posts.",
        examples=[1],
    )
    limit: int = Field(
        ...,
        ge=1,
        le=100,
        description="Requested page size.",
        examples=[50],
    )
    offset: int = Field(
        ...,
        ge=0,
        description="Requested pagination offset.",
        examples=[0],
    )


class AdminPostWriteBody(BaseModel):
    """Request body for ``POST /admin/posts`` and ``PUT /admin/posts/{id}``.

    Client-supplied ``content_html`` (and any unknown fields) are strictly forbidden;
    ``content_html`` is always derived server-side from ``content_markdown``.
    """

    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "examples": [
                {
                    "title": "บทความทดสอบ",
                    "slug": None,
                    "excerpt": "สรุปสั้นๆ",
                    "content_markdown": "## หัวข้อ\n\nเนื้อหา **ตัวหนา**",
                    "tags": ["Next.js", "ภาษาไทย"],
                    "cover_image": None,
                    "og_image": None,
                    "meta_description": None,
                    "status": "draft",
                }
            ]
        },
    )

    title: str = Field(
        ...,
        description="Post title (trimmed, 1..300 characters).",
        examples=["บทความทดสอบ"],
    )
    slug: str | None = Field(
        default=None,
        description=(
            "Optional custom UTF-8 slug (normalized via Thai-safe slugify, 1..200 chars). "
            "Omit or pass null/blank to auto-generate from title."
        ),
        examples=[None],
    )
    excerpt: str = Field(
        default="",
        description="Short summary shown on post cards (trimmed, max 1000 characters).",
        examples=["สรุปสั้นๆ"],
    )
    content_markdown: str = Field(
        default="",
        max_length=MAX_CONTENT_MARKDOWN_LENGTH,
        description="Markdown authoring source (max 500,000 characters; raw HTML allowed).",
        examples=["## หัวข้อ\n\nเนื้อหา **ตัวหนา**"],
    )
    tags: list[str] = Field(
        default_factory=list,
        description=(
            "List of tag names (max 20 tags; each trimmed non-empty name <= 50 chars; "
            "deduplicated by normalized slug)."
        ),
        examples=[["Next.js", "ภาษาไทย"]],
    )
    cover_image: str | None = Field(
        default=None,
        description="Optional cover image http(s) URL (max 2048 characters).",
        examples=[None],
    )
    og_image: str | None = Field(
        default=None,
        description="Optional OpenGraph image http(s) URL (max 2048 characters).",
        examples=[None],
    )
    meta_description: str | None = Field(
        default=None,
        description="Optional SEO meta description (trimmed, max 300 characters).",
        examples=[None],
    )
    status: PostStatus = Field(
        default=PostStatus.DRAFT,
        description="Target publication status (`draft` or `published`).",
        examples=["draft"],
    )

    @field_validator("title")
    @classmethod
    def _validate_title(cls, value: str) -> str:
        if "\x00" in value:
            raise ValueError("title must not contain NUL bytes.")
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("title must not be empty.")
        if len(cleaned) > MAX_TITLE_LENGTH:
            raise ValueError(f"title must be at most {MAX_TITLE_LENGTH} characters.")
        return cleaned

    @field_validator("slug")
    @classmethod
    def _validate_slug(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        normalized = normalize_slug(value)
        if not normalized:
            raise ValueError("slug must contain at least one letter or number.")
        if len(normalized) > MAX_SLUG_LENGTH:
            raise ValueError(f"slug must be at most {MAX_SLUG_LENGTH} characters.")
        return normalized

    @field_validator("excerpt")
    @classmethod
    def _validate_excerpt(cls, value: str) -> str:
        if "\x00" in value:
            raise ValueError("excerpt must not contain NUL bytes.")
        cleaned = value.strip()
        if len(cleaned) > MAX_EXCERPT_LENGTH:
            raise ValueError(f"excerpt must be at most {MAX_EXCERPT_LENGTH} characters.")
        return cleaned

    @field_validator("content_markdown")
    @classmethod
    def _validate_content_markdown(cls, value: str) -> str:
        if "\x00" in value:
            raise ValueError("content_markdown must not contain NUL bytes.")
        return value

    @field_validator("cover_image")
    @classmethod
    def _validate_cover_image(cls, value: str | None) -> str | None:
        return validate_optional_http_url(value, field_name="cover_image")

    @field_validator("og_image")
    @classmethod
    def _validate_og_image(cls, value: str | None) -> str | None:
        return validate_optional_http_url(value, field_name="og_image")

    @field_validator("meta_description")
    @classmethod
    def _validate_meta_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if "\x00" in value:
            raise ValueError("meta_description must not contain NUL bytes.")
        cleaned = value.strip()
        if not cleaned:
            return None
        if len(cleaned) > MAX_META_DESCRIPTION_LENGTH:
            raise ValueError(
                f"meta_description must be at most {MAX_META_DESCRIPTION_LENGTH} characters."
            )
        return cleaned

    @field_validator("tags")
    @classmethod
    def _validate_tags(cls, value: list[str]) -> list[str]:
        if len(value) > MAX_TAGS_PER_POST:
            raise ValueError(f"At most {MAX_TAGS_PER_POST} tags are allowed per post.")

        deduped: list[str] = []
        seen_slugs: set[str] = set()
        for raw_tag in value:
            if "\x00" in raw_tag:
                raise ValueError("Tag must not contain NUL bytes.")
            name = raw_tag.strip()
            if not name:
                continue
            if len(name) > MAX_TAG_NAME_LENGTH:
                raise ValueError(
                    f"Tag '{name[:20]}...' exceeds maximum length of {MAX_TAG_NAME_LENGTH} chars."
                )
            tag_slug = normalize_slug(name)
            if not tag_slug:
                raise ValueError(f"Tag '{name}' produces an empty slug.")
            if tag_slug not in seen_slugs:
                seen_slugs.add(tag_slug)
                deduped.append(name)
        return deduped

    @model_validator(mode="after")
    def _validate_derived_slug(self) -> "AdminPostWriteBody":
        if self.slug is None:
            derived = normalize_slug(self.title)
            if not derived:
                raise ValueError(
                    "Unable to generate a valid slug from title; provide an explicit slug."
                )
            if len(derived) > MAX_SLUG_LENGTH:
                raise ValueError(
                    f"Auto-generated slug exceeds {MAX_SLUG_LENGTH} characters; "
                    "provide an explicit shorter slug."
                )
        return self
