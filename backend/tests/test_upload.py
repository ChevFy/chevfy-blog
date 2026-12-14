"""Tests for upload validation, LocalDiskStorage, R2Storage, factory, and lifespan."""

import io
import re
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
from fastapi import UploadFile
from httpx import AsyncClient
from sqlalchemy import select
from starlette.datastructures import Headers

from app.config import Settings
from app.main import create_app
from app.models import Admin
from app.storage.factory import create_storage_backend
from app.storage.local import LocalDiskStorage
from app.storage.r2 import R2Storage
from tests.conftest import (
    TEST_ADMIN_PASSWORD_HASH,
    TEST_ADMIN_USERNAME,
    TEST_JWT_SECRET,
    get_test_database_url,
)

# Minimal valid magic-byte payloads for each allowed image format
VALID_PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
VALID_JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 32
VALID_GIF = b"GIF89a" + b"\x00" * 32
VALID_WEBP = b"RIFF\x24\x00\x00\x00WEBP" + b"\x00" * 32

KEY_PATTERN = re.compile(r"^images/\d{4}/\d{2}/[0-9a-f]{32}\.(jpg|png|gif|webp)$")


@pytest.mark.parametrize(
    ("filename", "content_type", "payload", "expected_ext"),
    [
        ("photo.png", "image/png", VALID_PNG, ".png"),
        ("pic.jpeg", "image/jpeg", VALID_JPEG, ".jpg"),
        ("anim.gif", "image/gif", VALID_GIF, ".gif"),
        ("hero.webp", "image/webp", VALID_WEBP, ".webp"),
    ],
)
async def test_local_upload_persists_and_serves_exact_bytes(
    auth_client: AsyncClient,
    client: AsyncClient,
    filename: str,
    content_type: str,
    payload: bytes,
    expected_ext: str,
) -> None:
    """POST /admin/upload saves via LocalDiskStorage and GET on returned URL serves exact bytes."""
    resp = await auth_client.post(
        "/admin/upload",
        files={"file": (filename, payload, content_type)},
    )
    assert resp.status_code == 201
    data = resp.json()
    assert KEY_PATTERN.match(data["filename"])
    assert data["filename"].endswith(expected_ext)
    assert data["content_type"] == content_type
    assert data["size"] == len(payload)
    assert data["url"] == f"https://testserver/uploads/{data['filename']}"

    # Public GET on the returned URL path serves exact bytes
    serve_resp = await client.get(f"/uploads/{data['filename']}")
    assert serve_resp.status_code == 200
    assert serve_resp.content == payload


async def test_upload_ignores_malicious_client_filename(auth_client: AsyncClient) -> None:
    """Path traversal attempts in client filename are ignored; canonical UUID key is used."""
    resp = await auth_client.post(
        "/admin/upload",
        files={"file": ("../../etc/passwd.png", VALID_PNG, "image/png")},
    )
    assert resp.status_code == 201
    data = resp.json()
    assert ".." not in data["filename"]
    assert "passwd" not in data["filename"]
    assert KEY_PATTERN.match(data["filename"])


def test_local_disk_storage_rejects_path_traversal_key(tmp_path: Path) -> None:
    """LocalDiskStorage._resolve_safe_path blocks directory traversal outside upload_dir."""
    storage = LocalDiskStorage(upload_dir=tmp_path, public_base_url="http://localhost:8000")
    with pytest.raises(ValueError, match="traversal"):
        storage._resolve_safe_path("../escape.png")
    with pytest.raises(ValueError, match="traversal"):
        storage._resolve_safe_path("/etc/passwd")


async def test_upload_rejects_oversized_file_with_413(
    auth_client: AsyncClient,
    test_settings: Settings,
) -> None:
    """Files exceeding MAX_UPLOAD_BYTES return 413 Content Too Large."""
    oversized = VALID_PNG + (b"\x00" * test_settings.max_upload_bytes)
    resp = await auth_client.post(
        "/admin/upload",
        files={"file": ("huge.png", oversized, "image/png")},
    )
    assert resp.status_code == 413
    assert "detail" in resp.json()


async def test_upload_rejects_missing_file_with_422(auth_client: AsyncClient) -> None:
    """POST /admin/upload without a file field returns 422."""
    resp = await auth_client.post("/admin/upload")
    assert resp.status_code == 422


async def test_upload_rejects_empty_file_with_422(auth_client: AsyncClient) -> None:
    """0-byte files return 422 Unprocessable Content."""
    resp = await auth_client.post(
        "/admin/upload",
        files={"file": ("empty.png", b"", "image/png")},
    )
    assert resp.status_code == 422
    assert resp.json() == {"detail": "Uploaded file is empty"}


@pytest.mark.parametrize(
    ("filename", "content_type", "payload"),
    [
        ("xss.svg", "image/svg+xml", b"<svg xmlns='http://www.w3.org/2000/svg'></svg>"),
        ("page.html", "text/html", b"<html><body>hi</body></html>"),
        ("spoof.png", "image/png", b"NOT_A_REAL_PNG_FILE_BYTES"),
        ("spoof.jpg", "image/jpeg", VALID_PNG),  # PNG bytes claiming JPEG MIME
        ("spoof.webp", "image/webp", b"RIFF\x00\x00\x00\x00WAVE"),  # RIFF/WAVE not WEBP
        ("bin.exe", "application/octet-stream", b"MZ\x90\x00"),
    ],
)
async def test_upload_rejects_unsupported_or_spoofed_types_with_415(
    auth_client: AsyncClient,
    filename: str,
    content_type: str,
    payload: bytes,
) -> None:
    """Non-images, SVG, and spoofed magic bytes return 415 Unsupported Media Type."""
    resp = await auth_client.post(
        "/admin/upload",
        files={"file": (filename, payload, content_type)},
    )
    assert resp.status_code == 415
    assert resp.json() == {"detail": "Unsupported image type. Allowed: jpeg, png, webp, gif"}


def test_storage_factory_selects_local_or_r2_and_rejects_partial_r2(tmp_path: Path) -> None:
    """Factory selects LocalDiskStorage or R2Storage and rejects partial R2 settings."""
    local_settings = Settings(
        database_url=get_test_database_url(),
        jwt_secret=TEST_JWT_SECRET,
        admin_username=TEST_ADMIN_USERNAME,
        admin_password_hash=TEST_ADMIN_PASSWORD_HASH,
        local_upload_dir=str(tmp_path),
        _env_file=None,
    )
    assert isinstance(create_storage_backend(local_settings), LocalDiskStorage)

    r2_settings = local_settings.model_copy(
        update={
            "cf_r2_account_id": "acct123",
            "cf_r2_access_key_id": "key123",
            "cf_r2_secret_access_key": "secret123",
            "cf_r2_bucket_name": "blog-images",
            "cf_r2_public_url": "https://cdn.example.com",
        }
    )
    with patch("app.storage.r2.boto3.client") as mock_boto_client:
        backend = create_storage_backend(r2_settings)
        assert isinstance(backend, R2Storage)
        mock_boto_client.assert_called_once_with(
            "s3",
            endpoint_url="https://acct123.r2.cloudflarestorage.com",
            aws_access_key_id="key123",
            aws_secret_access_key="secret123",
            region_name="auto",
        )

    # Even if pydantic validation is bypassed, the factory still fails fast on partial R2 config
    partial_settings = local_settings.model_copy(update={"cf_r2_account_id": "only-one"})
    with pytest.raises(ValueError, match="Partial Cloudflare R2"):
        create_storage_backend(partial_settings)


async def test_r2_storage_uploads_via_boto3_put_object_and_returns_public_url() -> None:
    """R2Storage validates image, calls S3 put_object off-loop, and returns the public URL."""
    mock_s3 = MagicMock()
    storage = R2Storage(
        account_id="acct123",
        access_key_id="key123",
        secret_access_key="secret123",
        bucket_name="blog-images",
        public_url="https://cdn.example.com/",
        s3_client=mock_s3,
    )
    upload = UploadFile(
        file=io.BytesIO(VALID_PNG),
        filename="ignored.png",
        headers=Headers({"content-type": "image/png"}),
    )

    url = await storage.save(upload)
    assert url.startswith("https://cdn.example.com/images/")
    assert url.endswith(".png")

    mock_s3.put_object.assert_called_once()
    kwargs = mock_s3.put_object.call_args.kwargs
    assert kwargs["Bucket"] == "blog-images"
    assert KEY_PATTERN.match(kwargs["Key"])
    assert kwargs["Body"] == VALID_PNG
    assert kwargs["ContentType"] == "image/png"
    assert url == f"https://cdn.example.com/{kwargs['Key']}"


async def test_lifespan_seeds_admin_idempotently(
    test_settings: Settings,
    db_engine: object,
) -> None:
    """FastAPI lifespan validates config and idempotently seeds admin on repeated startups."""
    _ = db_engine
    application = create_app(settings=test_settings)
    async with application.router.lifespan_context(application):
        pass
    async with application.router.lifespan_context(application):
        pass

    from app.database import create_engine_from_url, create_session_factory

    engine = create_engine_from_url(test_settings.database_url)
    factory = create_session_factory(engine)
    async with factory() as session:
        admins = (await session.execute(select(Admin))).scalars().all()
        assert len(admins) == 1
        assert admins[0].username == TEST_ADMIN_USERNAME
        # Clean up committed row so subsequent tests see an empty table
        await session.delete(admins[0])
        await session.commit()
    await engine.dispose()
