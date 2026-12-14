"""Image upload response DTO."""

from pydantic import BaseModel, ConfigDict, Field


class UploadResponse(BaseModel):
    """Metadata returned by ``POST /admin/upload`` after persisting an uploaded image."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "url": "http://localhost:8000/uploads/images/2026/12/a1b2c3d4e5f67890a1b2c3d4e5f67890.png",
                    "filename": "images/2026/12/a1b2c3d4e5f67890a1b2c3d4e5f67890.png",
                    "content_type": "image/png",
                    "size": 84210,
                }
            ]
        }
    )

    url: str = Field(
        ...,
        description="Publicly accessible URL of the uploaded image.",
        examples=[
            "http://localhost:8000/uploads/images/2026/12/a1b2c3d4e5f67890a1b2c3d4e5f67890.png"
        ],
    )
    filename: str = Field(
        ...,
        description="Server-generated canonical storage key (never the client filename).",
        examples=["images/2026/12/a1b2c3d4e5f67890a1b2c3d4e5f67890.png"],
    )
    content_type: str = Field(
        ...,
        description="Validated MIME type of the uploaded image.",
        examples=["image/png"],
    )
    size: int = Field(
        ...,
        ge=1,
        description="Uploaded image size in bytes.",
        examples=[84210],
    )
