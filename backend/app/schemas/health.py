"""Health check response DTO."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class HealthResponse(BaseModel):
    """Service and database liveness payload returned by ``GET /health``."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"status": "ok", "database": "ok"},
            ]
        }
    )

    status: Literal["ok"] = Field(
        ...,
        description="Overall API service status.",
        examples=["ok"],
    )
    database: Literal["ok"] = Field(
        ...,
        description="PostgreSQL connectivity status.",
        examples=["ok"],
    )
