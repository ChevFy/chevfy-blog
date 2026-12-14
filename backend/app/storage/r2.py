"""Cloudflare R2 (S3-compatible) image storage backend via boto3 in asyncio.to_thread."""

import asyncio
from typing import Any

import boto3
from fastapi import UploadFile

from app.storage.validation import DEFAULT_MAX_UPLOAD_BYTES, ValidatedImage, validate_upload


class R2Storage:
    """Persist uploaded images in Cloudflare R2 using boto3 S3 API off the event loop."""

    def __init__(
        self,
        *,
        account_id: str,
        access_key_id: str,
        secret_access_key: str,
        bucket_name: str,
        public_url: str,
        max_upload_bytes: int = DEFAULT_MAX_UPLOAD_BYTES,
        s3_client: Any | None = None,
    ) -> None:
        self.bucket_name = bucket_name
        self.public_url = public_url.rstrip("/")
        self.max_upload_bytes = max_upload_bytes
        self._client = s3_client or boto3.client(
            "s3",
            endpoint_url=f"https://{account_id}.r2.cloudflarestorage.com",
            aws_access_key_id=access_key_id,
            aws_secret_access_key=secret_access_key,
            region_name="auto",
        )

    def _put_object_sync(self, image: ValidatedImage) -> None:
        self._client.put_object(
            Bucket=self.bucket_name,
            Key=image.key,
            Body=image.data,
            ContentType=image.content_type,
        )

    async def save_validated(self, image: ValidatedImage) -> str:
        """Upload a pre-validated image to R2 and return its public URL."""
        await asyncio.to_thread(self._put_object_sync, image)
        return f"{self.public_url}/{image.key}"

    async def save(self, file: UploadFile) -> str:
        """Validate and upload an image to R2, returning its public URL."""
        image = await validate_upload(file, max_bytes=self.max_upload_bytes)
        return await self.save_validated(image)
