# chevfy-blog Backend

FastAPI + PostgreSQL 16 + SQLAlchemy 2.0 (async) + Alembic REST API backend for **chevfy-blog**.
See [`SPEC.md`](./SPEC.md) for the authoritative data model, API contract, auth flow, upload storage design, and validation rules.

## Quick Start (Docker Compose)

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Generate `JWT_SECRET` and `ADMIN_PASSWORD_HASH` (example for local demo creds `admin` / `chevfy2026`):
   ```bash
   python3 -c "import secrets; print(secrets.token_urlsafe(48))"
   python3 -c "import bcrypt; print(bcrypt.hashpw(b'chevfy2026', bcrypt.gensalt(12)).decode())"
   ```
   Put the generated values into `.env` (keep `COOKIE_SECURE=false` for local HTTP).
   Paste `ADMIN_PASSWORD_HASH` as the raw 60-character hash without quotes or `$$` escaping:
   `docker-compose.yml` loads `.env` using `env_file` with `format: raw` so Docker Compose
   does not interpolate `$` segments inside the bcrypt hash (note: Compose may still print a
   harmless warning about an unset variable when reading `.env` for compose-file substitution,
   but the `api` container receives the full intact hash).
3. Build and start PostgreSQL 16 + FastAPI on `http://localhost:8000`:
   ```bash
   docker compose up --build -d
   ```
   The API container automatically runs `alembic upgrade head`, validates configuration, seeds the single-admin account idempotently, and serves `/health` (`200 {"status": "ok", "database": "ok"}`).

## Local Development & Migrations

```bash
# Create/activate virtualenv with dev dependencies
uv sync --extra dev   # or: pip install -e ".[dev]"

# Apply or roll back migrations
export DATABASE_URL=postgresql+asyncpg://blog:blog@localhost:5432/blog
alembic upgrade head
alembic downgrade base
```

## Running Tests & Linting

Integration tests run against a real PostgreSQL 16 instance configured via `TEST_DATABASE_URL`. Each test runs inside a rolled-back transaction (with SAVEPOINT support) so tests stay fast and isolated.

Start a dedicated PostgreSQL 16 test container on port `5433`:

```bash
docker run -d \
  --name chevfy-blog-test-db \
  -p 5433:5432 \
  -e POSTGRES_USER=blog \
  -e POSTGRES_PASSWORD=blog \
  -e POSTGRES_DB=blog_test \
  postgres:16-alpine
```

Run the test suite and linter from `backend/`:

```bash
export TEST_DATABASE_URL=postgresql+asyncpg://blog:blog@localhost:5433/blog_test
pytest -q
ruff check .
```

To stop and remove the test Postgres container when finished:

```bash
docker rm -f chevfy-blog-test-db
```

## Security Notes & Known Gaps (V1)

The following items are intentionally deferred from V1 (see [`SPEC.md` Section 8](./SPEC.md#8-non-goals-out-of-scope--deferred)) or require deployment-layer controls before exposing the API publicly:

- **Rate limiting / brute-force lockout (deferred):** `POST /auth/login` and `POST /admin/upload` have no in-app rate limiting or account lockout. Enforce strict request rate limits at Cloudflare / the reverse proxy during deployment.
- **Raw HTML passthrough in Markdown (by design for single-admin V1):** `content_markdown` intentionally passes raw HTML through to `content_html` so admin-authored HTML posts round-trip losslessly. This assumes the authenticated admin is fully trusted; add allowlist HTML sanitization (e.g., `nh3`) before introducing additional authors.
- **Stateless JWT revocation:** `POST /auth/logout` clears the `admin_token` cookie on the client, but a previously exfiltrated HS256 JWT remains valid until `JWT_EXPIRY_HOURS` expires unless `JWT_SECRET` is rotated or the admin record is removed/recreated.
- **TLS & `COOKIE_SECURE`:** Keep `COOKIE_SECURE=true` (the default) in production behind HTTPS/Cloudflare Tunnel, and enable HSTS at the TLS-terminating proxy.
- **Container user & dependency auditing:** `Dockerfile` runs Uvicorn as `root` (to stay compatible with mounted upload volumes) and no pinned lockfile / CI `pip-audit` gate is configured yet; harden both in the deployment/CI pass.
- **Orphan tags & unused uploads (deferred):** Deleting or editing posts does not automatically garbage-collect unreferenced tags or previously uploaded image files.
