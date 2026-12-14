"""Admin image upload endpoint."""

from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from app.dependencies import AppSettings, AppStorage, get_current_admin
from app.schemas import ErrorResponse, UploadResponse
from app.storage import (
    EmptyFileError,
    FileTooLargeError,
    LocalDiskStorage,
    R2Storage,
    UnsupportedMediaTypeError,
    validate_upload,
)

router = APIRouter(
    prefix="/admin",
    tags=["admin-upload"],
    dependencies=[Depends(get_current_admin)],
    responses={
        status.HTTP_401_UNAUTHORIZED: {
            "model": ErrorResponse,
            "description": "Not authenticated or invalid/expired token.",
        },
    },
)


@router.post(
    "/upload",
    response_model=UploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload an image (admin)",
    responses={
        status.HTTP_413_CONTENT_TOO_LARGE: {
            "model": ErrorResponse,
            "description": "File exceeds maximum allowed size (5 MiB).",
        },
        status.HTTP_415_UNSUPPORTED_MEDIA_TYPE: {
            "model": ErrorResponse,
            "description": "Unsupported image type or mismatched magic bytes.",
        },
    },
)
async def upload_image(
    file: Annotated[
        UploadFile,
        File(description="Image file (JPEG, PNG, WebP, or GIF; max 5 MiB)."),
    ],
    settings: AppSettings,
    storage: AppStorage,
) -> UploadResponse:
    """Validate MIME/magic bytes/size and persist an image via the configured storage backend."""
    try:
        validated = await validate_upload(file, max_bytes=settings.max_upload_bytes)
    except FileTooLargeError as exc:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=str(exc),
        ) from exc
    except EmptyFileError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc
    except UnsupportedMediaTypeError as exc:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=str(exc),
        ) from exc

    if isinstance(storage, (LocalDiskStorage, R2Storage)):
        url = await storage.save_validated(validated)
    else:
        await file.seek(0)
        url = await storage.save(file)

    return UploadResponse(
        url=url,
        filename=validated.key,
        content_type=validated.content_type,
        size=validated.size,
    )
