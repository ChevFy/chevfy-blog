"""Storage backend factory enforcing all-or-none Cloudflare R2 configuration."""

from app.config import Settings
from app.storage.local import LocalDiskStorage
from app.storage.r2 import R2Storage

_R2_FIELDS: tuple[tuple[str, str], ...] = (
    ("cf_r2_account_id", "CF_R2_ACCOUNT_ID"),
    ("cf_r2_access_key_id", "CF_R2_ACCESS_KEY_ID"),
    ("cf_r2_secret_access_key", "CF_R2_SECRET_ACCESS_KEY"),
    ("cf_r2_bucket_name", "CF_R2_BUCKET_NAME"),
    ("cf_r2_public_url", "CF_R2_PUBLIC_URL"),
)


def create_storage_backend(settings: Settings) -> LocalDiskStorage | R2Storage:
    """Select R2Storage when all 5 CF_R2_* vars are set, or LocalDiskStorage when all unset.

    Raises ``ValueError`` if Cloudflare R2 variables are only partially configured.
    """
    present = {
        env_name: bool(getattr(settings, field_name, "").strip())
        for field_name, env_name in _R2_FIELDS
    }
    count = sum(present.values())
    if 0 < count < len(_R2_FIELDS):
        missing = [env_name for env_name, is_set in present.items() if not is_set]
        raise ValueError(
            "Partial Cloudflare R2 configuration detected. Either set all 5 CF_R2_* "
            f"variables or leave all unset. Missing: {', '.join(missing)}."
        )

    if count == len(_R2_FIELDS):
        return R2Storage(
            account_id=settings.cf_r2_account_id,
            access_key_id=settings.cf_r2_access_key_id,
            secret_access_key=settings.cf_r2_secret_access_key,
            bucket_name=settings.cf_r2_bucket_name,
            public_url=settings.cf_r2_public_url,
            max_upload_bytes=settings.max_upload_bytes,
        )

    return LocalDiskStorage(
        upload_dir=settings.local_upload_dir,
        public_base_url=settings.public_base_url,
        max_upload_bytes=settings.max_upload_bytes,
    )
