"""Pluggable image storage backends for chevfy-blog."""

from app.storage.base import StorageBackend
from app.storage.factory import create_storage_backend
from app.storage.local import LocalDiskStorage
from app.storage.r2 import R2Storage
from app.storage.validation import (
    EmptyFileError,
    FileTooLargeError,
    UnsupportedMediaTypeError,
    UploadValidationError,
    ValidatedImage,
    validate_upload,
)

__all__ = [
    "EmptyFileError",
    "FileTooLargeError",
    "LocalDiskStorage",
    "R2Storage",
    "StorageBackend",
    "UnsupportedMediaTypeError",
    "UploadValidationError",
    "ValidatedImage",
    "create_storage_backend",
    "validate_upload",
]
