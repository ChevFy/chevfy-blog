"""Application configuration and fail-fast environment validation."""

import re
from functools import lru_cache

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BCRYPT_PREFIXES: tuple[str, ...] = ("$2a$", "$2b$", "$2y$")
BCRYPT_HASH_RE = re.compile(r"^\$2[aby]\$(?:0[4-9]|[12]\d|3[01])\$[./A-Za-z0-9]{53}$")
DEFAULT_CORS_ORIGINS = "http://localhost:3000"

_R2_FIELD_ENV_NAMES: dict[str, str] = {
    "cf_r2_account_id": "CF_R2_ACCOUNT_ID",
    "cf_r2_access_key_id": "CF_R2_ACCESS_KEY_ID",
    "cf_r2_secret_access_key": "CF_R2_SECRET_ACCESS_KEY",
    "cf_r2_bucket_name": "CF_R2_BUCKET_NAME",
    "cf_r2_public_url": "CF_R2_PUBLIC_URL",
}


def parse_cors_origins(raw: str) -> list[str]:
    """Parse and validate a comma-separated CORS origin string.

    Wildcard ``*`` is rejected because credentialed cookie auth requires explicit origins.
    """
    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    if not origins:
        raise ValueError("CORS_ORIGINS must contain at least one explicit origin.")
    if any("*" in origin for origin in origins):
        raise ValueError("CORS_ORIGINS must never contain wildcard '*' with credentialed cookies.")
    return origins


class Settings(BaseSettings):
    """Validated runtime settings loaded from environment variables or ``.env``."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Database
    database_url: str = Field(
        ...,
        description="Async PostgreSQL connection URL (postgresql+asyncpg://...).",
    )

    # Authentication & cookies
    jwt_secret: str = Field(
        ...,
        description="HS256 signing secret (minimum 32 characters).",
    )
    jwt_expiry_hours: int = Field(
        default=24,
        ge=1,
        description="JWT and auth cookie lifetime in hours.",
    )
    cookie_secure: bool = Field(
        default=True,
        description="Set Secure flag on admin_token cookie (false only for local HTTP dev).",
    )
    cors_origins: str = Field(
        default=DEFAULT_CORS_ORIGINS,
        description="Comma-separated list of allowed CORS origins (never '*').",
    )

    # Seeded single-admin account
    admin_username: str = Field(
        default="admin",
        description="Seeded single-admin username.",
    )
    admin_password_hash: str = Field(
        ...,
        description="bcrypt password hash ($2a$, $2b$, or $2y$) for seeded admin.",
    )

    # Local disk uploads
    public_base_url: str = Field(
        default="http://localhost:8000",
        description="Public base URL used when building LocalDiskStorage image URLs.",
    )
    local_upload_dir: str = Field(
        default="/app/uploads",
        description="Filesystem directory for local image uploads.",
    )
    max_upload_bytes: int = Field(
        default=5_242_880,
        ge=1,
        description="Maximum allowed uploaded image size in bytes (default 5 MiB).",
    )

    # Optional Cloudflare R2 storage (all 5 required together or all empty)
    cf_r2_account_id: str = Field(default="", description="Cloudflare account ID for R2.")
    cf_r2_access_key_id: str = Field(default="", description="Cloudflare R2 S3 access key ID.")
    cf_r2_secret_access_key: str = Field(
        default="",
        description="Cloudflare R2 S3 secret access key.",
    )
    cf_r2_bucket_name: str = Field(default="", description="Cloudflare R2 bucket name.")
    cf_r2_public_url: str = Field(default="", description="Cloudflare R2 public bucket base URL.")

    @field_validator("database_url")
    @classmethod
    def _validate_database_url(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("DATABASE_URL must be a non-empty connection string.")
        return cleaned

    @field_validator("jwt_secret")
    @classmethod
    def _validate_jwt_secret(cls, value: str) -> str:
        if len(value) < 32:
            raise ValueError("JWT_SECRET must be at least 32 characters long.")
        return value

    @field_validator("admin_username")
    @classmethod
    def _validate_admin_username(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("ADMIN_USERNAME must not be empty.")
        return cleaned

    @field_validator("admin_password_hash")
    @classmethod
    def _validate_admin_password_hash(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned.startswith(BCRYPT_PREFIXES) or not BCRYPT_HASH_RE.fullmatch(cleaned):
            raise ValueError(
                "ADMIN_PASSWORD_HASH must be a valid 60-character bcrypt hash "
                "($2a$, $2b$, or $2y$). If running via Docker Compose, ensure env_file "
                "uses `format: raw` and the value in .env is unquoted so `$` segments "
                "are not interpolated."
            )
        return cleaned

    @field_validator("cors_origins")
    @classmethod
    def _validate_cors_origins(cls, value: str) -> str:
        # Validate eagerly so invalid CORS configs fail fast at startup.
        parse_cors_origins(value)
        return value

    @field_validator(
        "cf_r2_account_id",
        "cf_r2_access_key_id",
        "cf_r2_secret_access_key",
        "cf_r2_bucket_name",
        "cf_r2_public_url",
    )
    @classmethod
    def _strip_r2_values(cls, value: str) -> str:
        return value.strip()

    @model_validator(mode="after")
    def _validate_r2_all_or_none(self) -> "Settings":
        configured = {
            env_name: bool(getattr(self, field_name))
            for field_name, env_name in _R2_FIELD_ENV_NAMES.items()
        }
        present_count = sum(configured.values())
        if 0 < present_count < len(configured):
            missing = [env_name for env_name, is_set in configured.items() if not is_set]
            raise ValueError(
                "Partial Cloudflare R2 configuration detected. Either set all 5 CF_R2_* "
                f"variables or leave all unset. Missing: {', '.join(missing)}."
            )
        return self

    @property
    def cors_origins_list(self) -> list[str]:
        """Return validated, parsed CORS origin URLs."""
        return parse_cors_origins(self.cors_origins)

    @property
    def r2_enabled(self) -> bool:
        """Return True when all Cloudflare R2 settings are configured."""
        return all(bool(getattr(self, field_name)) for field_name in _R2_FIELD_ENV_NAMES)

    @property
    def jwt_expiry_seconds(self) -> int:
        """Return JWT and cookie max-age in seconds."""
        return self.jwt_expiry_hours * 3600


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached validated application settings."""
    return Settings()
