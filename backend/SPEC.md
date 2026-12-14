# Spec: chevfy-blog Backend — V1

> **Status:** Draft for review (Spec-Driven Development — Phase 1)
> **Scope:** FastAPI + PostgreSQL 16 backend slice replacing the frontend `localStorage` admin mock (`frontend-blog/lib/admin-store.ts`, `admin-auth.ts`).

---

## 1. Objective & Scope

### Objective
Provide a production-ready, self-hosted REST API backend for **chevfy-blog** (a single-author Thai-language personal blog) using FastAPI, SQLAlchemy 2.0 (async), Alembic, and PostgreSQL 16 in Docker Compose. The backend serves as the shared source of truth for both public blog reads and authenticated admin post/image management, replacing the temporary client-side `localStorage` mock.

### Key Reconciliations (Superseding `PLAN.md`)
`PLAN.md` predates the implemented frontend admin UI. This spec reconciles the following discrepancies:

| Area | `PLAN.md` (Stale) | This Spec (Authoritative) |
|---|---|---|
| **Post authoring format** | Tiptap WYSIWYG exporting HTML into a single `content` column | Authors write **Markdown** (see `PostEditor.tsx` & `lib/markdown.ts`). Store **both** `content_markdown` (source of truth) and `content_html` (derived server-side on create/update). Raw HTML passthrough is preserved so HTML-authored seed posts round-trip losslessly. |
| **Auth cookie name** | `token` | `admin_token` — matches `frontend-blog/middleware.ts` (`AUTH_COOKIE = "admin_token"`) and `lib/admin-auth.ts` so Next.js middleware works without changes when wired up. |
| **Admin credentials** | Env-seeded bcrypt hash | Same mechanism (`ADMIN_USERNAME` + `ADMIN_PASSWORD_HASH` bcrypt). Local dev `.env.example` documents generating the hash for the frontend demo creds `admin` / `chevfy2026`. |
| **Slug generation** | Unspecified | Must preserve Thai characters **including Unicode combining marks** (vowels and tone marks, categories `Mn`/`Mc`/`Me`) so `"สวัสดี"` stays `"สวัสดี"` and does NOT collapse to `"สวสด"`. |
| **Image storage** | Cloudflare R2 only | Pluggable `StorageBackend` abstraction: **local disk default** (works out of the box in Docker) + **Cloudflare R2** enabled automatically when `CF_R2_*` env vars are configured. |
| **Admin single-post fetch** | Omitted in `PLAN.md` table | Added `GET /admin/posts/{id}` (required by `EditPostClient.tsx` to load drafts/published posts by UUID). |

### Scope — IN (V1)
- **Single-admin authentication:** bcrypt password verification, HS256 JWT (24h expiry) in `HttpOnly; SameSite=Strict` cookie (`admin_token`), `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, idempotent admin seeding from environment variables.
- **Admin Post CRUD:** Create, read (list + single by ID), update, delete, publish, and unpublish posts (`draft` | `published`), with server-side Markdown → HTML rendering and automatic tag upserting.
- **Tags:** Normalized `tags` + `post_tags` tables, auto-created/linked on post write, public tag listing and tag-filtered posts.
- **Public read endpoints:** Published post list (`limit`/`offset`), single published post by slug, published tag list, published posts by tag slug (`limit`/`offset`), health check.
- **Image upload + storage abstraction:** `POST /admin/upload` behind a `StorageBackend` interface (`save(file) -> url`) with `LocalDiskStorage` (default, served at `/uploads/{key}`) and `R2Storage` (Cloudflare R2 via `boto3` when `CF_R2_*` env vars are set).
- **Persistence & tooling:** PostgreSQL 16 (Docker), SQLAlchemy 2.0 async (`asyncpg`), Alembic migrations, Docker Compose (`api` + `db`), pytest async test suite.

### Tech Stack & Runtime Conventions
- **Language / Runtime:** Python 3.12
- **Web Framework:** FastAPI, Uvicorn, Pydantic v2, `pydantic-settings`
- **Database / ORM:** PostgreSQL 16 (`postgres:16-alpine`), SQLAlchemy 2.0 (`asyncio` + `asyncpg`), Alembic
- **Auth:** `PyJWT` (HS256), `bcrypt`
- **Markdown:** `markdown-it-py` (GFM tables + strikethrough, `breaks=True`, `html=True`) — matches `frontend-blog/lib/markdown.ts` (`marked` with `gfm: true, breaks: true` and raw HTML passthrough)
- **Object Storage:** `boto3` (S3-compatible client for Cloudflare R2, called via `asyncio.to_thread`)
- **Testing & Linting:** `pytest`, `pytest-asyncio`, `httpx` (`ASGITransport`), `ruff`

### Planned Project Structure
```text
backend/
├── SPEC.md                 # This specification
├── Dockerfile              # Python 3.12 slim image
├── docker-compose.yml      # Services: api (port 8000) + db (postgres:16-alpine)
├── pyproject.toml          # Dependencies, pytest & ruff config
├── alembic.ini             # Alembic config
├── .env.example            # Documented env vars (no real secrets)
├── alembic/
│   ├── env.py              # Async Alembic runner
│   └── versions/           # Schema migrations
├── app/
│   ├── main.py             # FastAPI app, lifespan (admin seed), CORS, routers, /uploads mount
│   ├── config.py           # Pydantic Settings + fail-fast config validation
│   ├── database.py         # AsyncEngine, async_sessionmaker, Base, get_db dependency
│   ├── models/             # SQLAlchemy 2.0 ORM models (post.py, tag.py, admin.py)
│   ├── schemas/            # Pydantic v2 request/response DTOs
│   ├── routers/            # auth.py, public.py, admin_posts.py, admin_upload.py, health.py
│   ├── services/           # auth.py, markdown.py, slug.py, posts.py
│   ├── storage/            # base.py (StorageBackend), local.py, r2.py, factory.py
│   └── dependencies.py     # get_current_admin JWT cookie guard
└── tests/
    ├── conftest.py         # Test DB/transaction fixtures & AsyncClient
    ├── test_slug.py        # Thai combining marks & edge cases
    ├── test_markdown.py    # GFM, breaks, raw HTML passthrough
    ├── test_auth.py        # Login, logout, me, cookie flags, protected routes
    ├── test_posts.py       # Admin CRUD, publish/unpublish, public isolation, tags
    └── test_upload.py      # LocalDiskStorage, R2Storage (mocked boto3), MIME/size checks
```

### Standard Commands (run from `backend/`)
```bash
docker compose up --build -d        # Start Postgres 16 + FastAPI on http://localhost:8000
alembic upgrade head                # Apply database migrations
pytest                              # Run unit + integration tests
ruff check .                        # Lint (zero errors)
```

### Implementation Boundaries
- **Always:** Enforce all invariants in both Pydantic/service logic and Postgres constraints; use parameterized SQLAlchemy queries; write tests covering every checklist item in Section 7.
- **Ask first:** Changing column types/constraints after initial migration, introducing additional external services, or modifying anything inside `frontend-blog/`.
- **Never:** Commit `.env` or real secrets/hashes to git; accept client-supplied `content_html`; expose draft posts on public routes; return plaintext passwords or hashes in API responses.

---

## 2. Data Model

All primary keys are UUIDv4. All timestamps are timezone-aware UTC (`TIMESTAMPTZ`).

### Enum Type
- `post_status`: PostgreSQL enum with values `'draft'`, `'published'`.

### Table: `posts`
| Column | SQL Type | Nullable | Default | Constraints / Notes |
|---|---|---|---|---|
| `id` | `UUID` | `NOT NULL` | `gen_random_uuid()` | Primary Key |
| `title` | `TEXT` | `NOT NULL` | — | `CHECK (length(btrim(title)) > 0)` |
| `slug` | `TEXT` | `NOT NULL` | — | `UNIQUE`, `CHECK (length(btrim(slug)) > 0)`; Thai + Latin UTF-8 slug |
| `content_markdown` | `TEXT` | `NOT NULL` | `''` | Authoring source of truth (Markdown; may contain raw HTML) |
| `content_html` | `TEXT` | `NOT NULL` | `''` | Server-derived HTML from `content_markdown` |
| `excerpt` | `TEXT` | `NOT NULL` | `''` | Short summary shown on post cards |
| `cover_image` | `TEXT` | `NULL` | `NULL` | Cover image URL (local `/uploads/...`, R2 URL, or external URL) |
| `og_image` | `TEXT` | `NULL` | `NULL` | OpenGraph image URL (SEO) |
| `meta_description` | `TEXT` | `NULL` | `NULL` | SEO meta description |
| `status` | `post_status` | `NOT NULL` | `'draft'` | `'draft'` \| `'published'` |
| `published_at` | `TIMESTAMPTZ` | `NULL` | `NULL` | `NULL` iff `status = 'draft'`; non-null iff `status = 'published'` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `now()` | Set on insert |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `now()` | Updated on every write / status change |

**Table Constraints (`posts`):**
- `pk_posts`: `PRIMARY KEY (id)`
- `uq_posts_slug`: `UNIQUE (slug)`
- `ck_posts_title_nonempty`: `CHECK (length(btrim(title)) > 0)`
- `ck_posts_slug_nonempty`: `CHECK (length(btrim(slug)) > 0)`
- `ck_posts_status_published_at`: `CHECK ((status = 'draft' AND published_at IS NULL) OR (status = 'published' AND published_at IS NOT NULL))`

**Indexes (`posts`):**
- `uq_posts_slug` on `(slug)` (from unique constraint)
- `ix_posts_status_published_at` on `(status, published_at DESC, created_at DESC)` — serves public `GET /posts`
- `ix_posts_updated_at` on `(updated_at DESC, created_at DESC)` — serves admin `GET /admin/posts`

---

### Table: `tags`
| Column | SQL Type | Nullable | Default | Constraints / Notes |
|---|---|---|---|---|
| `id` | `UUID` | `NOT NULL` | `gen_random_uuid()` | Primary Key |
| `name` | `TEXT` | `NOT NULL` | — | `UNIQUE`, `CHECK (length(btrim(name)) > 0)`; display label (e.g., `"Next.js"`, `"ภาษาไทย"`) |
| `slug` | `TEXT` | `NOT NULL` | — | `UNIQUE`, `CHECK (length(btrim(slug)) > 0)`; derived via Thai-safe `slugify(name)` |

**Table Constraints & Indexes (`tags`):**
- `pk_tags`: `PRIMARY KEY (id)`
- `uq_tags_name`: `UNIQUE (name)`
- `uq_tags_slug`: `UNIQUE (slug)`
- `ck_tags_name_nonempty`: `CHECK (length(btrim(name)) > 0)`
- `ck_tags_slug_nonempty`: `CHECK (length(btrim(slug)) > 0)`

---

### Table: `post_tags`
| Column | SQL Type | Nullable | Default | Constraints / Notes |
|---|---|---|---|---|
| `post_id` | `UUID` | `NOT NULL` | — | FK → `posts(id) ON DELETE CASCADE` |
| `tag_id` | `UUID` | `NOT NULL` | — | FK → `tags(id) ON DELETE CASCADE` |

**Table Constraints & Indexes (`post_tags`):**
- `pk_post_tags`: `PRIMARY KEY (post_id, tag_id)`
- `ix_post_tags_tag_id`: `INDEX (tag_id, post_id)` — serves `GET /tags/{slug}/posts` and `GET /tags` counts

---

### Table: `admin`
| Column | SQL Type | Nullable | Default | Constraints / Notes |
|---|---|---|---|---|
| `id` | `UUID` | `NOT NULL` | `gen_random_uuid()` | Primary Key |
| `username` | `TEXT` | `NOT NULL` | — | `UNIQUE`, `CHECK (length(btrim(username)) > 0)`; seeded from `ADMIN_USERNAME` |
| `password_hash` | `TEXT` | `NOT NULL` | — | bcrypt hash seeded from `ADMIN_PASSWORD_HASH` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `now()` | Set on insert |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `now()` | Updated when seed syncs credentials |

**Table Constraints & Indexes (`admin`):**
- `pk_admin`: `PRIMARY KEY (id)`
- `uq_admin_username`: `UNIQUE (username)`

---

## 3. API Surface

### Conventions
- **Base path:** root `/` (no `/api/v1` prefix, matching `PLAN.md` and `CLAUDE.md`).
- **Content-Type:** `application/json; charset=utf-8` for all endpoints except `POST /admin/upload` (`multipart/form-data`) and `GET /uploads/{key}` (image MIME type).
- **JSON field naming:** `snake_case` (idiomatic FastAPI / Postgres). Mapping to existing frontend mock fields for the future rewiring pass:
  - `content_markdown` ↔ `AdminPost.markdown`
  - `content_html` ↔ `AdminPost.content` / `PostDetail.content`
  - `cover_image` ↔ `Post.coverImage`
  - `published_at` ↔ `Post.publishedAt` (ISO-8601 UTC string or `null` for drafts)
  - `updated_at` ↔ `AdminPost.updatedAt` (ISO-8601 UTC string)
  - `reading_time` ↔ `PostDetail.readingTime` (computed integer minutes, `>= 1`)
  - `tags` ↔ `Post.tags` (API returns `TagResponse[]` — `{ id, name, slug }` — providing both display name and linkable slug for `/tags/[slug]`; write endpoints accept `string[]` of tag names matching `PostEditor.tsx`)
- **Timestamps in JSON:** ISO-8601 UTC strings with `Z` or `+00:00` offset (e.g., `"2026-12-09T05:00:00Z"`).
- **Pagination:** Simple `limit` / `offset` query params (`limit`: int, default `20` public / `50` admin, min `1`, max `100`; `offset`: int, default `0`, min `0`).

### Shared Response Schemas

```json
// TagResponse
{
  "id": "uuid",
  "name": "Next.js",
  "slug": "nextjs"
}

// TagWithCountResponse
{
  "id": "uuid",
  "name": "Next.js",
  "slug": "nextjs",
  "post_count": 3
}

// PostSummary (public list item — no body payload)
{
  "id": "uuid",
  "title": "เริ่มต้นกับ Next.js 15 App Router อย่างถูกต้อง",
  "slug": "getting-started-nextjs-15",
  "excerpt": "สรุปสิ่งที่เปลี่ยนแปลง...",
  "cover_image": "https://...",
  "tags": [{ "id": "uuid", "name": "Next.js", "slug": "nextjs" }],
  "published_at": "2026-11-28T00:00:00Z",
  "reading_time": 4
}

// PostDetail (public single post — derived HTML, never markdown source)
{
  "id": "uuid",
  "title": "เริ่มต้นกับ Next.js 15 App Router อย่างถูกต้อง",
  "slug": "getting-started-nextjs-15",
  "excerpt": "สรุปสิ่งที่เปลี่ยนแปลง...",
  "content_html": "<h2>...</h2>",
  "cover_image": "https://...",
  "og_image": "https://...",
  "meta_description": "สรุปสิ่งที่เปลี่ยนแปลง...",
  "tags": [{ "id": "uuid", "name": "Next.js", "slug": "nextjs" }],
  "published_at": "2026-11-28T00:00:00Z",
  "updated_at": "2026-11-28T00:00:00Z",
  "reading_time": 4
}

// AdminPostSummary (admin dashboard list item)
{
  "id": "uuid",
  "title": "เริ่มต้นกับ Next.js 15 App Router อย่างถูกต้อง",
  "slug": "getting-started-nextjs-15",
  "excerpt": "สรุปสิ่งที่เปลี่ยนแปลง...",
  "cover_image": "https://...",
  "status": "draft",
  "tags": [{ "id": "uuid", "name": "Next.js", "slug": "nextjs" }],
  "published_at": null,
  "created_at": "2026-12-09T05:00:00Z",
  "updated_at": "2026-12-09T05:10:00Z"
}

// AdminPostDetail (admin create/get/update/publish/unpublish response)
{
  "id": "uuid",
  "title": "เริ่มต้นกับ Next.js 15 App Router อย่างถูกต้อง",
  "slug": "getting-started-nextjs-15",
  "excerpt": "สรุปสิ่งที่เปลี่ยนแปลง...",
  "content_markdown": "## หัวข้อ\n\nเนื้อหา",
  "content_html": "<h2>หัวข้อ</h2>\n<p>เนื้อหา</p>\n",
  "cover_image": "https://...",
  "og_image": null,
  "meta_description": null,
  "status": "published",
  "tags": [{ "id": "uuid", "name": "Next.js", "slug": "nextjs" }],
  "published_at": "2026-12-09T05:10:00Z",
  "created_at": "2026-12-09T05:00:00Z",
  "updated_at": "2026-12-09T05:10:00Z",
  "reading_time": 1
}

// AdminPostWriteBody (POST /admin/posts and PUT /admin/posts/{id})
{
  "title": "บทความทดสอบ",
  "slug": null,
  "excerpt": "สรุปสั้นๆ",
  "content_markdown": "## หัวข้อ\n\nเนื้อหา **ตัวหนา**",
  "tags": ["Next.js", "ภาษาไทย"],
  "cover_image": null,
  "og_image": null,
  "meta_description": null,
  "status": "draft"
}
```

### Endpoint Inventory

#### Health
| Method | Path | Auth | Request | Response | Status Codes |
|---|---|---|---|---|---|
| `GET` | `/health` | Public | — | `{ "status": "ok", "database": "ok" }` | `200`, `503` (DB unreachable) |

#### Auth
| Method | Path | Auth | Request | Response | Status Codes |
|---|---|---|---|---|---|
| `POST` | `/auth/login` | Public | `{ "username": str, "password": str }` | `{ "id": "uuid", "username": "admin" }` + `Set-Cookie: admin_token=...` | `200`, `401` (bad creds), `422` |
| `POST` | `/auth/logout` | Public (idempotent) | — | `{ "detail": "Logged out" }` + `Set-Cookie: admin_token=; Max-Age=0; ...` | `200` |
| `GET` | `/auth/me` | Admin JWT | — | `{ "id": "uuid", "username": "admin" }` | `200`, `401` |

#### Public Content
| Method | Path | Auth | Request | Response | Status Codes |
|---|---|---|---|---|---|
| `GET` | `/posts` | Public | Query: `limit=20`, `offset=0` | `{ "items": PostSummary[], "total": int, "limit": int, "offset": int }` — **published only**, ordered `published_at DESC, created_at DESC` | `200`, `422` |
| `GET` | `/posts/{slug}` | Public | Path: `slug` (UTF-8, URL-decoded) | `PostDetail` — **published only** | `200`, `404` (not found or draft) |
| `GET` | `/tags` | Public | — | `{ "items": TagWithCountResponse[] }` — only tags with `>= 1` published post, ordered `name ASC` | `200` |
| `GET` | `/tags/{slug}/posts` | Public | Path: `slug`; Query: `limit=20`, `offset=0` | `{ "tag": TagResponse, "items": PostSummary[], "total": int, "limit": int, "offset": int }` — **published only**, ordered `published_at DESC, created_at DESC` | `200`, `404` (tag slug not found), `422` |

#### Admin Posts
| Method | Path | Auth | Request | Response | Status Codes |
|---|---|---|---|---|---|
| `GET` | `/admin/posts` | Admin JWT | Query: `status` (optional `draft`\|`published`), `limit=50`, `offset=0` | `{ "items": AdminPostSummary[], "total": int, "limit": int, "offset": int }` — ordered `updated_at DESC, created_at DESC` | `200`, `401`, `422` |
| `GET` | `/admin/posts/{id}` | Admin JWT | Path: `id` (UUID) | `AdminPostDetail` (draft or published) | `200`, `401`, `404`, `422` |
| `POST` | `/admin/posts` | Admin JWT | `AdminPostWriteBody` | `AdminPostDetail` | `201`, `401`, `409` (duplicate slug), `422` |
| `PUT` | `/admin/posts/{id}` | Admin JWT | Path: `id` (UUID); Body: `AdminPostWriteBody` | `AdminPostDetail` | `200`, `401`, `404`, `409` (duplicate slug), `422` |
| `DELETE` | `/admin/posts/{id}` | Admin JWT | Path: `id` (UUID) | Empty body | `204`, `401`, `404`, `422` |
| `POST` | `/admin/posts/{id}/publish` | Admin JWT | Path: `id` (UUID) | `AdminPostDetail` | `200`, `401`, `404`, `422` |
| `POST` | `/admin/posts/{id}/unpublish` | Admin JWT | Path: `id` (UUID) | `AdminPostDetail` | `200`, `401`, `404`, `422` |

#### Admin Images & Local Static Serving
| Method | Path | Auth | Request | Response | Status Codes |
|---|---|---|---|---|---|
| `POST` | `/admin/upload` | Admin JWT | `multipart/form-data` with field `file` | `{ "url": str, "filename": str, "content_type": str, "size": int }` | `201`, `401`, `413` (> 5 MiB), `415` (bad type), `422` (missing file) |
| `GET` | `/uploads/{key:path}` | Public (only when local storage active) | Path: storage key | Raw image bytes with `Content-Type` header | `200`, `404` |

---

## 4. Auth Flow

### Admin Seeding (Startup Lifespan)
1. On startup, the app validates `ADMIN_USERNAME` (default `"admin"`), `ADMIN_PASSWORD_HASH` (required, must match bcrypt prefix `$2a$`, `$2b$`, or `$2y$`), and `JWT_SECRET` (required, length `>= 32`). If invalid or missing, the app fails fast before accepting requests.
2. In a DB transaction during FastAPI `lifespan`, the app upserts the admin row keyed by `username`:
   - If no row with `ADMIN_USERNAME` exists → `INSERT` with `password_hash = ADMIN_PASSWORD_HASH`.
   - If the row exists and `password_hash` differs → `UPDATE password_hash` and `updated_at = now()`.
   - Re-running startup is idempotent.

### Login (`POST /auth/login`)
1. Look up `admin` by `username`.
2. Verify `password` against `admin.password_hash` using `bcrypt.checkpw` (if user not found, still execute a dummy `bcrypt.checkpw` against a precomputed constant hash so response timing does not leak username existence).
3. On mismatch → return `401 {"detail": "Invalid username or password"}`.
4. On match → mint HS256 JWT with claims:
   ```json
   {
     "sub": "<admin.id as string>",
     "username": "<admin.username>",
     "iat": 1796792400,
     "exp": 1796878800
   }
   ```
   where `exp = iat + JWT_EXPIRY_HOURS * 3600` (default `JWT_EXPIRY_HOURS=24`, i.e., `86400` seconds).
5. Set cookie on response:
   ```http
   Set-Cookie: admin_token=<jwt>; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400; Secure
   ```
   - `Secure` is enabled when `COOKIE_SECURE=true` (default `true` for production HTTPS; set `COOKIE_SECURE=false` in local HTTP Docker dev so browsers and `curl` accept the cookie over `http://localhost:8000`).
6. Return `200 {"id": "<admin.id>", "username": "<admin.username>"}`.

### Logout (`POST /auth/logout`)
1. Always succeeds (`200 {"detail": "Logged out"}`), even if no cookie is present.
2. Emits `Set-Cookie: admin_token=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0[; Secure]` (matching the login cookie's `Path`, `SameSite`, `HttpOnly`, and `Secure` attributes so browsers reliably delete it).

### Session Check (`GET /auth/me`) & Protected-Route Dependency (`get_current_admin`)
Every `/admin/*` endpoint and `GET /auth/me` depends on `get_current_admin`:
1. Extract `admin_token` from `request.cookies`. If missing or empty → `401 {"detail": "Not authenticated"}`.
2. Decode and verify JWT with `JWT_SECRET` and `algorithms=["HS256"]`, requiring `sub`, `exp`, `iat`. On invalid signature, malformed token, or expiration → `401 {"detail": "Invalid or expired token"}`.
3. Look up `admin` row by `UUID(sub)` in PostgreSQL (ensures deleted/rotated admin IDs cannot stay valid). If not found → `401 {"detail": "Invalid or expired token"}`.
4. Return the `Admin` ORM instance to the route handler (`GET /auth/me` returns `{ "id", "username" }`).

### CORS Configuration
- `CORS_ORIGINS` env var (comma-separated list; default `http://localhost:3000`).
- `allow_credentials=True` (required for `fetch(..., { credentials: "include" })` to send/receive `admin_token`).
- Never use wildcard `"*"` for `allow_origins`.

---

## 5. Image Upload Flow & Storage Abstraction

### Upload Request Flow (`POST /admin/upload`)
1. Guarded by `get_current_admin` (`401` if unauthenticated).
2. Accept `multipart/form-data` with required `file: UploadFile`.
3. **Streamed size check:** Read file in chunks up to `MAX_UPLOAD_BYTES + 1` (default `5 * 1024 * 1024` = 5 MiB). If exceeded → abort and return `413 {"detail": "File exceeds maximum allowed size (5 MB)"}`. Empty files (`0` bytes) → `422 {"detail": "Uploaded file is empty"}`.
4. **Type & magic-byte validation:** Validate both `Content-Type` header and actual leading magic bytes (reject SVG/HTML/arbitrary binaries):
   | Allowed MIME | Required Magic Bytes | Canonical Extension |
   |---|---|---|
   | `image/jpeg` | `\xFF\xD8\xFF` | `.jpg` |
   | `image/png` | `\x89PNG\r\n\x1a\n` | `.png` |
   | `image/gif` | `GIF87a` or `GIF89a` | `.gif` |
   | `image/webp` | `RIFF` at offset 0 and `WEBP` at offset 8 | `.webp` |
   Mismatch or unsupported type → `415 {"detail": "Unsupported image type. Allowed: jpeg, png, webp, gif"}`.
5. **Key generation:** Generate collision-free key `images/{YYYY}/{MM}/{uuid4().hex}{ext}` (UTC year/month). Client filename is never used on disk or in R2 keys (prevents path traversal).
6. **Persist via `StorageBackend`:** Call `url = await storage.save(file)` (passing the validated file/bytes).
7. Return `201`:
   ```json
   {
     "url": "http://localhost:8000/uploads/images/2026/12/a1b2c3...d4.png",
     "filename": "images/2026/12/a1b2c3...d4.png",
     "content_type": "image/png",
     "size": 84210
   }
   ```

### Storage Interface Contract

```python
from typing import Protocol
from fastapi import UploadFile


class StorageBackend(Protocol):
    """Pluggable image persistence contract."""

    async def save(self, file: UploadFile) -> str:
        """
        Validate/persist an uploaded image and return its publicly accessible URL.
        Implementations must not trust `file.filename` for filesystem/object paths.
        """
        ...
```

*(Note: A shared helper validates size/MIME/magic bytes and generates the canonical storage key `images/YYYY/MM/<uuid><ext>`, so both implementations enforce identical security rules while honoring the `save(file) -> str` contract.)*

### Implementations

#### 1. `LocalDiskStorage` (Default)
- **Activated when:** No `CF_R2_*` variables are set.
- **Configuration:**
  - `LOCAL_UPLOAD_DIR` (default: `/app/uploads`; mounted as a Docker volume so uploads survive container restarts).
  - `PUBLIC_BASE_URL` (default: `http://localhost:8000`).
- **Behavior:**
  - Creates parent directories (`{LOCAL_UPLOAD_DIR}/images/{YYYY}/{MM}/`) safely after verifying the resolved path stays inside `LOCAL_UPLOAD_DIR`.
  - Writes bytes to `{LOCAL_UPLOAD_DIR}/{key}`.
  - Returns `{PUBLIC_BASE_URL.rstrip('/')}/uploads/{key}`.
- **Serving:** `app/main.py` mounts `StaticFiles(directory=LOCAL_UPLOAD_DIR)` at `/uploads` when `LocalDiskStorage` is active.

#### 2. `R2Storage` (Cloudflare R2 — S3-Compatible)
- **Activated when:** All five `CF_R2_*` env vars are non-empty:
  - `CF_R2_ACCOUNT_ID`
  - `CF_R2_ACCESS_KEY_ID`
  - `CF_R2_SECRET_ACCESS_KEY`
  - `CF_R2_BUCKET_NAME`
  - `CF_R2_PUBLIC_URL`
- **Partial-config guard:** If *some* (1–4) `CF_R2_*` env vars are set while others are empty, startup **fails fast** with a `ValueError` rather than silently falling back to local disk.
- **Behavior:**
  - Uses `boto3.client("s3", endpoint_url=f"https://{account_id}.r2.cloudflarestorage.com", aws_access_key_id=..., aws_secret_access_key=..., region_name="auto")`.
  - Executes `put_object(Bucket=bucket_name, Key=key, Body=data, ContentType=content_type)` via `asyncio.to_thread` to avoid blocking the FastAPI event loop.
  - Returns `{CF_R2_PUBLIC_URL.rstrip('/')}/{key}`.

---

## 6. Validation & Error Rules

### Error Response Envelope
- Application errors (`401`, `404`, `409`, `413`, `415`, `503`): `{ "detail": "<human-readable message>" }`.
- Request schema / query / path validation errors (`422`): standard FastAPI/Pydantic `{ "detail": [ { "loc": [...], "msg": "...", "type": "..." } ] }`.

### Thai-Safe Slug Generation (`slugify`)
Matches `frontend-blog/lib/admin-store.ts` (`[^\p{L}\p{M}\p{N}-]`) using Python stdlib `unicodedata` (since Python's built-in `re` does not support `\p{M}`):

1. `text = unicodedata.normalize("NFC", text).strip().lower()`
2. Replace any whitespace sequence (`\s+`) with `-`.
3. Filter characters keeping only `ch == "-"` or `unicodedata.category(ch)[0] in ("L", "M", "N")`:
   - `L` = Letters (Latin, Thai consonants, etc.)
   - `M` = Combining Marks (`Mn`, `Mc`, `Me` — Thai vowels like `ั`, `ี`, `ุ`, `ู`, tone marks `่`, `้`, `๊`, `๋`, `์`)
   - `N` = Numbers (ASCII & Thai digits)
4. Collapse consecutive dashes (`re.sub(r"-+", "-", ...)`).
5. Strip leading and trailing dashes (`.strip("-")`).

**Required test vectors:**
- `slugify("Hello World Post")` → `"hello-world-post"`
- `slugify("สวัสดี")` → `"สวัสดี"` (NOT `"สวสด"`)
- `slugify("สวัสดี, world!")` → `"สวัสดี-world"`
- `slugify("  a   b  ")` → `"a-b"`
- `slugify("!!!")` → `""` (triggers `422`)

### Post Validation & State Transitions
- `title`: required, trimmed, length `1..300`.
- `slug`:
  - If omitted, `null`, or blank whitespace → auto-generated via `slugify(title)`.
  - If provided → normalized via `slugify(slug)`.
  - If resulting slug is empty or `> 200` chars → `422`.
  - Must be unique across `posts`; conflict on create or update (excluding the post's own row on `PUT`) → `409 {"detail": "A post with this slug already exists"}`. Catch DB `IntegrityError` on `uq_posts_slug` as well to prevent race conditions.
- `content_markdown`: default `""`, max `500_000` chars.
- `content_html`: **read-only / derived** — always generated server-side from `content_markdown` on `POST /admin/posts` and `PUT /admin/posts/{id}`. Any client-supplied `content_html` is ignored (or rejected if extra fields forbidden; recommend ignoring extra fields or using explicit schema fields only).
- `reading_time`: computed on read from stripped plain text of `content_html` — `max(1, math.ceil(len(plain_text_no_whitespace) / 1000))` (calibrated for Thai + Latin mixed prose where Thai lacks word spaces).
- `excerpt`: default `""`, trimmed, max `1_000` chars.
- `cover_image`, `og_image`: optional nullable string; empty/whitespace string coerced to `null`; if non-null must be a valid `http://` or `https://` URL, max `2_048` chars.
- `meta_description`: optional nullable string; empty/whitespace coerced to `null`; max `300` chars.
- `status` & `published_at` transitions:
  | Operation | Resulting `status` | Resulting `published_at` |
  |---|---|---|
  | `POST /admin/posts` (`status="draft"`) | `draft` | `null` |
  | `POST /admin/posts` (`status="published"`) | `published` | `now(UTC)` |
  | `PUT /admin/posts/{id}` (`draft` → `draft`) | `draft` | `null` |
  | `PUT /admin/posts/{id}` (`draft` → `published`) | `published` | `now(UTC)` |
  | `PUT /admin/posts/{id}` (`published` → `published`) | `published` | **preserved** (existing `published_at`) |
  | `PUT /admin/posts/{id}` (`published` → `draft`) | `draft` | `null` (cleared) |
  | `POST /admin/posts/{id}/publish` (from `draft`) | `published` | `now(UTC)` |
  | `POST /admin/posts/{id}/publish` (already `published`) | `published` | **preserved** (idempotent `200`) |
  | `POST /admin/posts/{id}/unpublish` (from `published`) | `draft` | `null` |
  | `POST /admin/posts/{id}/unpublish` (already `draft`) | `draft` | `null` (idempotent `200`) |
- `tags` input (`list[str]`, default `[]`):
  - Max 20 tags per post (`422` if exceeded).
  - Each item is trimmed; empty strings dropped; each non-empty name must be `<= 50` chars (`422` if exceeded).
  - Compute `tag_slug = slugify(name)`; if empty → `422`.
  - Deduplicate within the request by `tag_slug` (keeping first occurrence).
  - Upsert into `tags` matching on `slug` (reuses existing tag if slug already exists, preventing case/punctuation duplicates like `"Next.js"` vs `"next.js"`).
  - Replace post's `post_tags` atomically in the same DB transaction.
- Draft visibility rule: `draft` posts MUST NEVER appear in `GET /posts`, `GET /posts/{slug}` (`404`), `GET /tags` counts, or `GET /tags/{slug}/posts`.

### Environment Variables Summary
| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | Yes | — | `postgresql+asyncpg://...` |
| `JWT_SECRET` | Yes | — | Random string (`>= 32` chars) |
| `JWT_EXPIRY_HOURS` | No | `24` | JWT + cookie lifetime in hours |
| `COOKIE_SECURE` | No | `true` | Set `false` for local HTTP dev |
| `CORS_ORIGINS` | No | `http://localhost:3000` | Comma-separated allowed origins |
| `ADMIN_USERNAME` | No | `admin` | Seeded single-admin username |
| `ADMIN_PASSWORD_HASH` | Yes | — | bcrypt hash for seeded admin |
| `PUBLIC_BASE_URL` | No | `http://localhost:8000` | Base URL for `LocalDiskStorage` links |
| `LOCAL_UPLOAD_DIR` | No | `/app/uploads` | Local upload storage directory |
| `MAX_UPLOAD_BYTES` | No | `5242880` | Max upload size (5 MiB) |
| `CF_R2_ACCOUNT_ID` | No* | `""` | Cloudflare account ID (*all 5 or none) |
| `CF_R2_ACCESS_KEY_ID` | No* | `""` | R2 S3 access key |
| `CF_R2_SECRET_ACCESS_KEY` | No* | `""` | R2 S3 secret key |
| `CF_R2_BUCKET_NAME` | No* | `""` | R2 bucket name |
| `CF_R2_PUBLIC_URL` | No* | `""` | R2 public bucket base URL |

---

## 7. Acceptance Criteria

### Infrastructure & Migrations
- [ ] `docker compose up --build` starts `db` (PostgreSQL 16) and `api` (FastAPI on port `8000`) cleanly, and `GET /health` returns `200 {"status": "ok", "database": "ok"}`.
- [ ] `alembic upgrade head` creates `posts`, `tags`, `post_tags`, `admin` tables, `post_status` enum, all constraints (including `ck_posts_status_published_at`), and all indexes; `alembic downgrade base` cleanly reverses it.
- [ ] Startup seeds the `admin` row idempotently from `ADMIN_USERNAME` + `ADMIN_PASSWORD_HASH`; restarting the API does not duplicate rows or fail.
- [ ] Startup fails fast with a clear error if `JWT_SECRET` is `< 32` chars, `ADMIN_PASSWORD_HASH` is missing/non-bcrypt, or `CF_R2_*` variables are only partially configured.

### Authentication
- [ ] `POST /auth/login` with valid `admin` credentials returns `200`, `{ "id", "username" }`, and sets `admin_token` cookie with `HttpOnly`, `SameSite=Strict`, `Path=/`, `Max-Age=86400` (and `Secure` when `COOKIE_SECURE=true`).
- [ ] `POST /auth/login` with wrong username or wrong password returns `401` and does NOT set `admin_token`.
- [ ] `GET /auth/me` returns `200 { "id", "username" }` with a valid `admin_token` cookie, and `401` with no cookie, tampered cookie, or expired JWT.
- [ ] `POST /auth/logout` returns `200` and clears `admin_token` (`Max-Age=0`); subsequent `GET /auth/me` returns `401`.
- [ ] Every `/admin/*` endpoint returns `401` when called without a valid `admin_token` cookie.

### Slug & Markdown Derivation
- [ ] `slugify("สวัสดี")` returns `"สวัสดี"` (all Thai vowels and tone marks preserved); `slugify("สวัสดี, world!")` returns `"สวัสดี-world"`; `slugify("Hello World Post")` returns `"hello-world-post"`; `slugify("  a   b  ")` returns `"a-b"`.
- [ ] Creating or updating a post with Markdown (e.g., `## หัวข้อ\n\n**หนา**`) stores exact `content_markdown` and derives `content_html` containing `<h2>` and `<strong>หนา</strong>`.
- [ ] Raw HTML inside `content_markdown` passes through into `content_html` losslessly.

### Admin Post CRUD & Status Transitions
- [ ] `POST /admin/posts` with `status="draft"` returns `201`, auto-generates Thai-safe `slug` when omitted, sets `published_at = null`, and persists tags.
- [ ] `POST /admin/posts` with `status="published"` returns `201` with non-null UTC `published_at`.
- [ ] `POST /admin/posts` or `PUT /admin/posts/{id}` with a duplicate slug returns `409 Conflict`.
- [ ] `GET /admin/posts` returns both drafts and published posts ordered by `updated_at DESC`; supports optional `?status=draft|published` and `limit`/`offset`.
- [ ] `GET /admin/posts/{id}` returns `200` with both `content_markdown` and `content_html` for drafts and published posts (`404` for unknown UUID).
- [ ] `PUT /admin/posts/{id}` updates fields, re-derives `content_html`, syncs tags, preserves `published_at` when staying `published`, and clears `published_at` to `null` when moving to `draft`.
- [ ] `POST /admin/posts/{id}/publish` transitions `draft` → `published` with non-null `published_at` (idempotent if already published, preserving original `published_at`).
- [ ] `POST /admin/posts/{id}/unpublish` transitions `published` → `draft` and clears `published_at = null` (idempotent if already draft).
- [ ] `DELETE /admin/posts/{id}` returns `204`, deletes the post and its `post_tags` rows; subsequent `GET /admin/posts/{id}` returns `404`.

### Public Read Endpoints
- [ ] `GET /posts` returns only `published` posts ordered by `published_at DESC` with `total`, `limit`, `offset`; drafts are excluded.
- [ ] `GET /posts/{slug}` returns `200` with `content_html` and `reading_time` (no `content_markdown`) for published posts — including UTF-8 Thai slugs — and `404` for drafts or unknown slugs.
- [ ] `GET /tags` returns only tags associated with `>= 1` published post along with accurate `post_count`; draft-only tags are excluded.
- [ ] `GET /tags/{slug}/posts` returns only `published` posts for that tag with `limit`/`offset` (`404` for unknown tag slug).

### Image Upload & Storage Abstraction
- [ ] With `CF_R2_*` unset, `POST /admin/upload` saves a valid PNG/JPEG/WebP/GIF via `LocalDiskStorage`, returns `201` with `{ url, filename, content_type, size }`, and `GET` on the returned `url` serves the exact uploaded bytes with `200`.
- [ ] With all `CF_R2_*` env vars set, the factory selects `R2Storage` and uploads via `boto3` S3 `put_object` (verified by unit test with mocked client), returning `{CF_R2_PUBLIC_URL}/{key}`.
- [ ] `POST /admin/upload` rejects files `> MAX_UPLOAD_BYTES` with `413`, non-image / SVG / spoofed magic-byte files with `415`, and empty files with `422`.

### Quality Bar
- [ ] `pytest` passes 100% with zero skipped tests.
- [ ] `ruff check .` passes with zero warnings/errors.

---

## 8. Non-Goals (Out of Scope / Deferred)

The following items are explicitly excluded from V1 and deferred to later iterations:
- **Cloudflare Tunnel setup & DNS routing** — homelab exposure deferred until local Docker backend is verified.
- **Vercel deployment** — frontend hosting/deploy deferred.
- **Rewiring `frontend-blog/`** — swapping `admin-store.ts`, `admin-auth.ts`, and `mock-posts.ts` to call FastAPI is a separate follow-up pass.
- **Comments system** — no reader comments or moderation endpoints.
- **Full-text search** — no `/search` endpoint or Postgres `tsvector` indexing.
- **Advanced pagination / filtering** — no cursor pagination, sorting parameters, or multi-tag boolean filters beyond simple `limit`/`offset`.
- **Multi-user accounts / RBAC / password change UI** — single admin seeded from `.env` only.
- **Image processing / direct presigned R2 uploads** — no server-side resizing, thumbnailing, WebP transcoding, or browser-to-R2 presigned URLs; uploads proxy through `POST /admin/upload`.
- **Rate limiting / brute-force lockout** — deferred to Cloudflare / reverse proxy middleware in deployment pass.
- **Orphan tag or unused image garbage collection** — tags and uploaded images are not automatically pruned when posts are deleted/edited.
