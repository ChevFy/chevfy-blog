"""Shared schema types, enums, error envelopes, and boundary validators."""

from enum import StrEnum

from pydantic import AnyHttpUrl, BaseModel, ConfigDict, Field, TypeAdapter, ValidationError

from app.services.slug import slugify

_HTTP_URL_ADAPTER: TypeAdapter[AnyHttpUrl] = TypeAdapter(AnyHttpUrl)

MAX_SLUG_LENGTH = 200
MAX_URL_LENGTH = 2_048


class PostStatus(StrEnum):
    """Lifecycle status of a blog post."""

    DRAFT = "draft"
    PUBLISHED = "published"


class ErrorResponse(BaseModel):
    """Consistent error envelope for application-level HTTP errors."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"detail": "Resource not found"},
            ]
        }
    )

    detail: str = Field(
        ...,
        description="Human-readable error description.",
        examples=["Resource not found"],
    )


class DetailResponse(BaseModel):
    """Generic message envelope for simple acknowledgement responses."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"detail": "Logged out"},
            ]
        }
    )

    detail: str = Field(
        ...,
        description="Human-readable confirmation message.",
        examples=["Logged out"],
    )


def normalize_slug(text: str) -> str:
    """Normalize text into a Thai-safe UTF-8 URL slug.

    Preserves Unicode letters (``L``), combining marks (``M`` — Thai vowels and tone marks),
    numbers (``N``), and hyphens per SPEC Section 6.
    """
    return slugify(text)


def validate_optional_http_url(
    value: str | None,
    *,
    field_name: str,
    max_length: int = MAX_URL_LENGTH,
) -> str | None:
    """Coerce empty/whitespace strings to None and validate http(s) URLs."""
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if len(cleaned) > max_length:
        raise ValueError(f"{field_name} must be at most {max_length} characters.")
    if not cleaned.lower().startswith(("http://", "https://")):
        raise ValueError(f"{field_name} must be a valid http:// or https:// URL.")
    try:
        _HTTP_URL_ADAPTER.validate_python(cleaned)
    except ValidationError as exc:
        raise ValueError(f"{field_name} must be a valid http:// or https:// URL.") from exc
    return cleaned
