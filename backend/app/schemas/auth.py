"""Authentication request, response, and principal DTOs."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class LoginRequest(BaseModel):
    """Credentials payload for ``POST /auth/login``."""

    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "examples": [
                {
                    "username": "admin",
                    "password": "your-admin-password",
                }
            ]
        },
    )

    username: str = Field(
        ...,
        min_length=1,
        max_length=100,
        description="Admin username.",
        examples=["admin"],
    )
    password: str = Field(
        ...,
        min_length=1,
        max_length=256,
        description="Admin plaintext password.",
        examples=["your-admin-password"],
    )

    @field_validator("username")
    @classmethod
    def _trim_username(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Username must not be empty.")
        return cleaned


class AdminUserResponse(BaseModel):
    """Publicly safe admin identity returned by ``POST /auth/login`` and ``GET /auth/me``."""

    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "examples": [
                {
                    "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
                    "username": "admin",
                }
            ]
        },
    )

    id: UUID = Field(
        ...,
        description="Unique admin identifier (UUIDv4).",
        examples=["7c9e6679-7425-40de-944b-e07fc1f90ae7"],
    )
    username: str = Field(
        ...,
        description="Admin username.",
        examples=["admin"],
    )


class LogoutResponse(BaseModel):
    """Confirmation payload returned by ``POST /auth/logout``."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"detail": "Logged out"},
            ]
        }
    )

    detail: str = Field(
        default="Logged out",
        description="Logout confirmation message.",
        examples=["Logged out"],
    )


class AdminPrincipal(BaseModel):
    """Typed authenticated admin principal injected by ``get_current_admin``."""

    model_config = ConfigDict(from_attributes=True, frozen=True)

    id: UUID = Field(..., description="Authenticated admin UUID.")
    username: str = Field(..., description="Authenticated admin username.")
