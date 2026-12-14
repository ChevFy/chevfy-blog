"""Local disk image storage backend with path-traversal protection."""

import asyncio
from pathlib import Path

from fastapi import UploadFile

from app.storage.validation import DEFAULT_MAX_UPLOAD_BYTES, ValidatedImage, validate_upload


class LocalDiskStorage:
    """Persist uploaded images on the local filesystem and serve them under ``/uploads``."""

    def __init__(
        self,
        *,
        upload_dir: Path | str,
        public_base_url: str,
        max_upload_bytes: int = DEFAULT_MAX_UPLOAD_BYTES,
    ) -> None:
        self.upload_dir = Path(upload_dir).resolve()
        self.public_base_url = public_base_url.rstrip("/")
        self.max_upload_bytes = max_upload_bytes

    def _resolve_safe_path(self, key: str) -> Path:
        """Resolve ``key`` inside ``upload_dir`` and reject any path traversal escape."""
        key_path = Path(key)
        if key_path.is_absolute() or ".." in key_path.parts:
            raise ValueError("Invalid storage key: path traversal detected.")
        target = (self.upload_dir / key_path).resolve()
        if not target.is_relative_to(self.upload_dir) or target == self.upload_dir:
            raise ValueError("Invalid storage key: path traversal detected.")
        return target

    def _write_sync(self, key: str, data: bytes) -> None:
        target = self._resolve_safe_path(key)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)

    async def save_validated(self, image: ValidatedImage) -> str:
        """Persist a pre-validated image to local disk and return its public URL."""
        await asyncio.to_thread(self._write_sync, image.key, image.data)
        return f"{self.public_base_url}/uploads/{image.key}"

    async def save(self, file: UploadFile) -> str:
        """Validate and persist an uploaded image to local disk, returning its public URL."""
        image = await validate_upload(file, max_bytes=self.max_upload_bytes)
        return await self.save_validated(image)
