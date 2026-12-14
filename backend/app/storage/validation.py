"""Shared image upload validation (streamed size, MIME, magic bytes, canonical key generation)."""

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

from fastapi import UploadFile

DEFAULT_MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MiB
_CHUNK_SIZE = 64 * 1024

ALLOWED_IMAGE_EXTENSIONS: dict[str, str] = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/gif": ".gif",
    "image/webp": ".webp",
}


class UploadValidationError(Exception):
    """Base error for invalid image uploads."""


class FileTooLargeError(UploadValidationError):
    """Raised when an uploaded file exceeds MAX_UPLOAD_BYTES (HTTP 413)."""


class EmptyFileError(UploadValidationError):
    """Raised when an uploaded file is 0 bytes (HTTP 422)."""


class UnsupportedMediaTypeError(UploadValidationError):
    """Raised when MIME type or magic bytes do not match an allowed image format (HTTP 415)."""


@dataclass(frozen=True, slots=True)
class ValidatedImage:
    """Validated image payload ready to be written to local disk or object storage."""

    data: bytes
    content_type: str
    extension: str
    key: str
    size: int


def _matches_magic_bytes(content_type: str, data: bytes) -> bool:
    """Verify leading magic bytes strictly match the declared image MIME type."""
    if content_type == "image/jpeg":
        return data.startswith(b"\xff\xd8\xff")
    if content_type == "image/png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if content_type == "image/gif":
        return data.startswith((b"GIF87a", b"GIF89a"))
    if content_type == "image/webp":
        return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    return False


def generate_image_key(extension: str, *, now: datetime | None = None) -> str:
    """Generate a collision-free UTC storage key ``images/YYYY/MM/<uuid4hex><ext>``."""
    ts = now or datetime.now(UTC)
    return f"images/{ts.year:04d}/{ts.month:02d}/{uuid.uuid4().hex}{extension}"


async def validate_upload(
    file: UploadFile,
    *,
    max_bytes: int = DEFAULT_MAX_UPLOAD_BYTES,
) -> ValidatedImage:
    """Stream-read and validate an uploaded image's size, MIME type, and magic bytes."""
    chunks: list[bytes] = []
    total_size = 0
    limit = max_bytes + 1

    while total_size < limit:
        remaining = limit - total_size
        chunk = await file.read(min(_CHUNK_SIZE, remaining))
        if not chunk:
            break
        chunks.append(chunk)
        total_size += len(chunk)

    if total_size > max_bytes:
        max_mb = max(1, max_bytes // (1024 * 1024))
        raise FileTooLargeError(f"File exceeds maximum allowed size ({max_mb} MB)")

    if total_size == 0:
        raise EmptyFileError("Uploaded file is empty")

    data = b"".join(chunks)

    raw_content_type = (file.content_type or "").split(";", 1)[0].strip().lower()
    extension = ALLOWED_IMAGE_EXTENSIONS.get(raw_content_type)
    if extension is None or not _matches_magic_bytes(raw_content_type, data):
        raise UnsupportedMediaTypeError(
            "Unsupported image type. Allowed: jpeg, png, webp, gif"
        )

    key = generate_image_key(extension)
    return ValidatedImage(
        data=data,
        content_type=raw_content_type,
        extension=extension,
        key=key,
        size=len(data),
    )
