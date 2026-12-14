"""Storage backend protocol contract (SPEC Section 5)."""

from typing import Protocol, runtime_checkable

from fastapi import UploadFile


@runtime_checkable
class StorageBackend(Protocol):
    """Pluggable image persistence contract."""

    async def save(self, file: UploadFile) -> str:
        """Validate/persist an uploaded image and return its publicly accessible URL.

        Implementations must not trust ``file.filename`` for filesystem/object paths.
        """
        ...
