"""Health check endpoint."""

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import text

from app.dependencies import DbSession
from app.schemas import ErrorResponse, HealthResponse

router = APIRouter(tags=["health"])


@router.get(
    "/health",
    response_model=HealthResponse,
    status_code=status.HTTP_200_OK,
    summary="Health check",
    responses={
        status.HTTP_503_SERVICE_UNAVAILABLE: {
            "model": ErrorResponse,
            "description": "Database is unreachable.",
        },
    },
)
async def health_check(db: DbSession) -> HealthResponse:
    """Verify API liveness and PostgreSQL database connectivity."""
    try:
        await db.execute(text("SELECT 1"))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database is unreachable",
        ) from exc
    return HealthResponse(status="ok", database="ok")
