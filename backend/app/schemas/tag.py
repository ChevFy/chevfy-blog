"""Tag response DTOs."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class TagResponse(BaseModel):
    """Tag representation embedded in posts and tag-scoped endpoints."""

    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "examples": [
                {
                    "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
                    "name": "Next.js",
                    "slug": "nextjs",
                }
            ]
        },
    )

    id: UUID = Field(
        ...,
        description="Unique tag identifier (UUIDv4).",
        examples=["3fa85f64-5717-4562-b3fc-2c963f66afa6"],
    )
    name: str = Field(
        ...,
        description="Display name of the tag.",
        examples=["Next.js"],
    )
    slug: str = Field(
        ...,
        description="URL-safe UTF-8 tag slug (Thai and Latin characters preserved).",
        examples=["nextjs"],
    )


class TagWithCountResponse(TagResponse):
    """Tag representation with published post count returned by ``GET /tags``."""

    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "examples": [
                {
                    "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
                    "name": "Next.js",
                    "slug": "nextjs",
                    "post_count": 3,
                }
            ]
        },
    )

    post_count: int = Field(
        ...,
        ge=0,
        description="Number of published posts associated with this tag.",
        examples=[3],
    )


class TagListResponse(BaseModel):
    """Response envelope for ``GET /tags``."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "items": [
                        {
                            "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
                            "name": "Next.js",
                            "slug": "nextjs",
                            "post_count": 3,
                        }
                    ]
                }
            ]
        }
    )

    items: list[TagWithCountResponse] = Field(
        ...,
        description="Tags with at least one published post, ordered alphabetically by name.",
    )
