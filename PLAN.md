# chevfy-blog — Personal Blog Platform

## Overview

Single-author Thai-language personal blog with one admin login. The admin
authors posts in **Markdown** (see `frontend-blog/components/admin/PostEditor.tsx`
and `lib/markdown.ts`); the server stores both the Markdown source and derived
HTML. Cover and inline images upload to **Cloudflare R2**.

**Everything deploys on Cloudflare.** There is **no separate backend service** —
the API lives inside the Next.js app as Route Handlers (`app/api/*`), and the
whole app runs on **Cloudflare Workers** (free plan) via `@opennextjs/cloudflare`.
The database **and authentication** are provided by **Supabase** (hosted
Postgres + Supabase Auth). Data is queried server-side with **Drizzle ORM**.

> **History:** Earlier revisions planned a standalone FastAPI + PostgreSQL +
> Docker backend on a homelab behind a Cloudflare Tunnel (frontend on Vercel),
> then a Neon + custom-JWT variant. Both are **superseded**. See `git log` for the
> old `backend/` scaffold. The REST contract (data model, endpoint surface,
> upload rules, validation) is carried over from the old `backend/SPEC.md`; the
> runtime, host, DB, and auth all changed.

---

## Architecture

```
Cloudflare Workers  (Next.js 16, via @opennextjs/cloudflare, FREE plan)
  ├─ Public pages + admin UI (React 19, App Router) — static + on-demand ISR
  ├─ API: app/api/*  (Route Handlers, Node.js runtime)
  │     ├─► Supabase Postgres  (Drizzle via Supavisor pooler)   data
  │     └─► Supabase Auth      (@supabase/ssr)                   sessions
  ├─ R2 bucket binding (env.BLOG_R2)     image storage
  ├─ KV binding                          OpenNext ISR incremental cache
  └─ Cron Trigger (weekly)               keep Supabase free tier warm
```

One repo, one deploy, one language (TypeScript). Same-origin API — the frontend
calls relative paths (`/api/posts`), so `NEXT_PUBLIC_API_URL` is **not** needed.

---

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Hosting | Cloudflare Workers (**free** plan) via `@opennextjs/cloudflare` |
| API | Next.js Route Handlers under `app/api/*` (Node.js runtime, `nodejs_compat`) |
| Database | Supabase (hosted PostgreSQL) |
| ORM / migrations | Drizzle ORM + `drizzle-kit` |
| DB driver | `drizzle-orm/postgres-js` + `postgres` with `prepare: false` (Supavisor transaction mode) |
| Auth | **Supabase Auth** via `@supabase/ssr` (cookie sessions); single admin, public signups disabled, `ADMIN_EMAIL` allowlist |
| Markdown | `marked` (GFM, `breaks: true`, raw HTML passthrough) — shared `lib/markdown.ts` |
| Image storage | Cloudflare R2 via Worker binding (`env.BLOG_R2`); public reads via `CF_R2_PUBLIC_URL` |
| ISR cache | Cloudflare Workers **KV** (OpenNext incremental cache) |
| Keep-warm | Cloudflare **Cron Trigger** (weekly Supabase ping) |
| Editor | Markdown textarea + live preview (already built) — not Tiptap |
| Domain | Custom domain on Cloudflare |

### Why these choices
- **No Tiptap.** The editor already ships as a Markdown textarea + preview; the
  server derives HTML with `marked`. Raw HTML in the source passes through so the
  HTML-authored seed posts round-trip losslessly.
- **Supabase for DB + Auth.** Offloads password hashing/session management to
  GoTrue, which **removes the Workers CPU problem** (bcrypt needs 80–150ms CPU;
  the free Workers plan caps at 10ms per request). That is why the free plan is
  viable and no custom JWT/bcrypt/PBKDF2 code is needed.
- **Drizzle over Supavisor, not `supabase-js`, for data.** Typed queries,
  server-side only. From the Workers runtime use the **Supavisor pooler**
  (transaction mode, port 6543) with `postgres` + `prepare: false`; `supabase-js`
  is used only for auth.
- **R2 via binding, not `boto3`/S3.** `env.BLOG_R2.put(key, bytes)` reached in
  route handlers through `getCloudflareContext()`. Keeps images Cloudflare-native
  and egress-free.
- **Free Workers plan.** Auth is offloaded and public pages are ISR-cached, so no
  request is CPU-bound. Upgrade to Paid only if limits are hit.

---

## Database Schema

All PKs are UUIDv4 (`gen_random_uuid()`). All timestamps are `TIMESTAMPTZ` (UTC).
Enum `post_status`: `'draft' | 'published'`. Expressed as Drizzle `pgTable`
definitions in `lib/db/schema.ts` under the `public` schema.

> **No `admin` table** — Supabase owns users in its `auth` schema. The old
> `admin` table from `backend/SPEC.md` is dropped.

### `posts`
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | `gen_random_uuid()` |
| title | TEXT NOT NULL | `CHECK length(btrim(title)) > 0` |
| slug | TEXT NOT NULL UNIQUE | Thai + Latin UTF-8; `CHECK length > 0` |
| content_markdown | TEXT NOT NULL `''` | authoring source of truth |
| content_html | TEXT NOT NULL `''` | server-derived from markdown |
| excerpt | TEXT NOT NULL `''` | card summary |
| cover_image | TEXT NULL | R2 URL / external URL |
| og_image | TEXT NULL | SEO |
| meta_description | TEXT NULL | SEO |
| status | post_status NOT NULL `'draft'` | |
| published_at | TIMESTAMPTZ NULL | null ⟺ draft; non-null ⟺ published |
| created_at | TIMESTAMPTZ NOT NULL `now()` | |
| updated_at | TIMESTAMPTZ NOT NULL `now()` | |

Constraints: `uq_posts_slug`; `ck_posts_status_published_at`
(`(status='draft' AND published_at IS NULL) OR (status='published' AND published_at IS NOT NULL)`).
Indexes: `(status, published_at DESC, created_at DESC)` (public list);
`(updated_at DESC, created_at DESC)` (admin list).

### `tags`
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| name | TEXT UNIQUE NOT NULL | display label, e.g. `"Next.js"` |
| slug | TEXT UNIQUE NOT NULL | Thai-safe `slugify(name)` |

### `post_tags`
| Column | Type | Notes |
|---|---|---|
| post_id | UUID FK → posts(id) ON DELETE CASCADE | |
| tag_id | UUID FK → tags(id) ON DELETE CASCADE | |

PK `(post_id, tag_id)`; index `(tag_id, post_id)`.

**RLS:** all data access is **server-side only** (Drizzle via pooler, through the
route handlers, which are already admin-gated for writes). **No RLS** is enabled
on `posts`/`tags`/`post_tags`. There are **no client-side `supabase-js` data
queries** — if that ever changes, RLS must be added first.

**Migrations:** `drizzle-kit generate` → SQL under `drizzle/`; `drizzle-kit
migrate` applies it. DDL uses the **direct** connection (port 5432), not the
transaction-mode pooler.

---

## API — Next.js Route Handlers (`app/api/*`)

Same contract as the carried-over spec. Base path `/api`. JSON is `snake_case`,
timestamps ISO-8601 UTC, pagination `limit`/`offset` (public default 20, admin 50;
min 1, max 100).

Field mapping to the existing frontend mock (rewiring pass): `content_markdown`↔
`AdminPost.markdown`, `content_html`↔`content`, `cover_image`↔`coverImage`,
`published_at`↔`publishedAt`, `updated_at`↔`updatedAt`, `reading_time`↔
`readingTime`, `tags`↔`Post.tags` (responses `{id,name,slug}[]`; writes accept
`string[]` of names).

### Routes
| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/api/health` | public | `{status, database}` |
| GET | `/api/posts` | public | published only, `published_at DESC` |
| GET | `/api/posts/{slug}` | public | published `PostDetail` (HTML, no markdown); `404` for drafts |
| GET | `/api/tags` | public | tags with ≥1 published post + `post_count` |
| GET | `/api/tags/{slug}/posts` | public | published posts for a tag |
| GET | `/api/admin/posts` | admin | drafts + published, `updated_at DESC`, optional `?status=` |
| GET | `/api/admin/posts/{id}` | admin | `AdminPostDetail` (markdown + html) |
| POST | `/api/admin/posts` | admin | create → `201`; `409` dup slug; triggers revalidate |
| PUT | `/api/admin/posts/{id}` | admin | update, re-derive HTML, sync tags; `409` dup slug; revalidate |
| DELETE | `/api/admin/posts/{id}` | admin | `204`; revalidate |
| POST | `/api/admin/posts/{id}/publish` | admin | idempotent; revalidate |
| POST | `/api/admin/posts/{id}/unpublish` | admin | idempotent; revalidate |
| POST | `/api/admin/upload` | admin | `multipart/form-data` field `file` → R2 → `{url, filename, content_type, size}` |

Auth endpoints (`/auth/login`, `/auth/logout`, `/auth/me` in the old spec) are
**replaced by Supabase Auth** — see below. Image bytes are served from the R2
public URL directly; there is **no** `/uploads/{key}` route (that was the local
disk fallback; dropped).

Full request/response shapes and status codes for the content routes are the ones
in the old `backend/SPEC.md` §3 — reuse verbatim.

---

## Auth (Supabase Auth)

- **Client setup:** `@supabase/ssr` — a server client (reads/writes cookies via
  `cookies()`), a browser client, and a middleware helper. Replaces the mock
  `lib/admin-auth.ts`.
- **Login:** admin UI calls `supabase.auth.signInWithPassword({ email, password })`
  (replaces the old `POST /auth/login`). Supabase sets its `sb-*` session cookies.
- **Single admin:** public **signups disabled** in the Supabase dashboard; the one
  admin user is created manually. `/admin` is additionally gated by an
  **`ADMIN_EMAIL`** allowlist — even an unexpected user can't reach admin.
- **Gate (defense-in-depth):**
  - `middleware.ts` runs `@supabase/ssr` session refresh and redirects
    unauthenticated users on `/admin/*` to `/admin/login` (UX only). Next 16 +
    OpenNext support the middleware model only *experimentally* — **smoke-test on
    `wrangler dev` before building on it.**
  - The **real security boundary** is a server-side `supabase.auth.getUser()`
    check in the admin layout / each `/api/admin/*` handler, asserting the user
    exists **and** their email ∈ `ADMIN_EMAIL`. Never trust middleware alone.
- **Logout:** `supabase.auth.signOut()`.

---

## Image Upload Flow (`POST /api/admin/upload`)

1. Guarded by the admin `getUser()` check (`401` otherwise).
2. Read `file` from `request.formData()`.
3. **Size** ≤ `MAX_UPLOAD_BYTES` (default 5 MiB) → else `413`. Empty → `422`.
4. **Type + magic-byte** validation (reject SVG/HTML/spoofed): `image/jpeg`
   `FF D8 FF`, `image/png` `89 50 4E 47…`, `image/gif` `GIF87a/GIF89a`,
   `image/webp` `RIFF…WEBP`. Mismatch/unsupported → `415`.
5. Key `images/{YYYY}/{MM}/{uuid}.{ext}` — never the client filename.
6. `await env.BLOG_R2.put(key, bytes, { httpMetadata: { contentType } })` via the
   R2 binding from `getCloudflareContext()`.
7. `201 { url: "{CF_R2_PUBLIC_URL}/{key}", filename: key, content_type, size }`.

`PostEditor.tsx`'s cover field (currently a data URL in the localStorage mock)
will upload the file here and store the returned R2 URL.

---

## Rendering & Revalidation

- Public pages (`/`, `/blog`, `/blog/[slug]`) are **statically generated** with
  **on-demand ISR**. `generateStaticParams` enumerates published slugs.
- Admin write handlers (create / update / publish / unpublish / delete) call
  `revalidatePath('/')`, `revalidatePath('/blog')`, and
  `revalidatePath('/blog/{slug}')` so published changes appear immediately.
- A slow time-based `export const revalidate = 3600` is the safety-net fallback.
- OpenNext stores the incremental cache in a **Workers KV** binding (configured in
  `open-next.config.ts` / `wrangler.jsonc`).

---

## Validation Rules (carried over, unchanged)

- **Thai-safe `slugify`** — keep `\p{L}\p{M}\p{N}` and `-`; `\p{M}` preserves Thai
  vowels/tone marks (`"สวัสดี"` stays `"สวัสดี"`, not `"สวสด"`). Already in
  `lib/admin-store.ts`; promote to a shared `lib/slug.ts`.
- `title` 1..300; `slug` ≤200 (auto from title if blank); unique → `409` (catch
  unique-violation for races).
- `content_markdown` ≤500k; `content_html` **always derived server-side** — client
  HTML ignored.
- `reading_time` = `max(1, ceil(plainTextLen / 1000))` (Thai has no word spaces).
- `excerpt` ≤1000; `cover_image`/`og_image` nullable valid URL ≤2048 (empty→null);
  `meta_description` ≤300.
- `status`/`published_at` transition table + tag rules (≤20 tags, trim, drop
  empties, name ≤50, dedupe by slug, upsert by slug, **atomic `post_tags` replace
  in one `sql.begin()` transaction**) — exactly as `backend/SPEC.md` §6.
- Drafts MUST NEVER appear in any public endpoint.

---

## Frontend Pages (unchanged)

Public: `/`, `/blog`, `/blog/[slug]`. Admin (guarded): `/admin/login`, `/admin`,
`/admin/posts/new`, `/admin/posts/[id]/edit`. No `/tags/[slug]` page (tags filter
on `/blog`); `/api/tags*` still back the filter UI.

**Rewiring (follow-up):** replace the localStorage sources
(`lib/admin-store.ts`, `lib/admin-auth.ts`, `lib/mock-posts.ts`) with `fetch()`
to the route handlers + Supabase Auth. Until then, public pages and admin stay on
mock data (see CLAUDE.md).

---

## Environment / Bindings

Secrets via `wrangler secret put` (prod) and `.dev.vars` (local). R2 + KV via
bindings in `wrangler.jsonc`.

| Name | Kind | Notes |
|---|---|---|
| `DATABASE_URL` | secret | Supabase **Supavisor pooler**, transaction mode: `postgresql://postgres.<ref>:<pw>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true` |
| `DIRECT_URL` | secret | Supabase **direct** (port 5432) — used by `drizzle-kit` for DDL only |
| `NEXT_PUBLIC_SUPABASE_URL` | var | Supabase project URL (for `supabase-js` auth) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | var | Supabase anon key (auth client) |
| `ADMIN_EMAIL` | var | allowlisted admin email for the `/admin` gate |
| `CF_R2_PUBLIC_URL` | var | public base URL of the R2 bucket / custom domain |
| `MAX_UPLOAD_BYTES` | var | default `5242880` |
| `BLOG_R2` | **R2 binding** | images bucket (`r2_buckets` in `wrangler.jsonc`) |
| `NEXT_INC_CACHE_KV` (or per OpenNext) | **KV binding** | ISR incremental cache |

`wrangler.jsonc` enables `nodejs_compat`, sets `compatibility_date`, declares the
R2 + KV bindings, and a **Cron Trigger** (e.g. weekly) whose handler runs a
trivial Supabase query to prevent free-tier auto-pause.

---

## Deploy (all Cloudflare)

```bash
# one-time
npm i @opennextjs/cloudflare wrangler drizzle-orm drizzle-kit \
      postgres @supabase/supabase-js @supabase/ssr

# DB (against Supabase)
npm run db:generate         # drizzle-kit generate (schema → SQL)
npm run db:migrate          # apply via DIRECT_URL (:5432)

# Supabase one-time: disable public signups, create the admin user,
# set ADMIN_EMAIL to that email.

# local dev against the Workers runtime
npx opennextjs-cloudflare build && npx wrangler dev

# ship
npx opennextjs-cloudflare build && npx wrangler deploy
```

Point the custom domain at the Worker. Make the R2 bucket public (or attach a
custom domain) and set `CF_R2_PUBLIC_URL`. Verify the weekly Cron Trigger fires.

---

## SEO · Dark Mode

Unchanged: per-post `generateMetadata()` from `meta_description` + `og_image`;
`/sitemap.xml` from published posts; `/robots.txt` disallows `/admin`. Dark mode
uses the existing `useSyncExternalStore` toggle + FOUC script (see CLAUDE.md) —
not Tailwind `darkMode: 'class'`.

---

## Implementation Order

1. **Remove `backend/`** — delete the FastAPI scaffold (recoverable via git).
2. **Cloudflare setup** — `@opennextjs/cloudflare`, `wrangler.jsonc`
   (`nodejs_compat`, R2 + KV bindings, cron), `open-next.config.ts`, `.dev.vars`.
   **Smoke-test `middleware.ts` on `wrangler dev` first (Q4 risk).**
3. **DB layer** — Drizzle `lib/db/schema.ts`, `postgres` pooler client,
   `drizzle.config.ts` (uses `DIRECT_URL`); generate + migrate against Supabase.
4. **Shared libs** — promote `slugify` to `lib/slug.ts`; reuse `lib/markdown.ts`;
   add `reading_time` + upload validation helpers.
5. **Auth** — `@supabase/ssr` clients; `middleware.ts` session refresh + redirect;
   `getUser()` + `ADMIN_EMAIL` gate in admin layout; wire `lib/admin-auth.ts`.
6. **Post CRUD + public reads** — `/api/admin/posts*`, `/api/posts*`, `/api/tags*`
   with atomic tag replace (`sql.begin()`) + on-demand `revalidatePath`.
7. **Upload** — `/api/admin/upload` via R2 binding; swap `PostEditor` cover field
   to upload.
8. **Rewire frontend** — replace `admin-store.ts` / `mock-posts.ts` with fetches.
9. **Deploy** — migrate Supabase, disable signups + create admin, `wrangler
   deploy`, custom domain + R2 public URL, verify cron + end-to-end.

---

## Non-Goals (deferred)

Comments, full-text search, cursor pagination, multi-user/RBAC/reader accounts
(would justify Supabase RLS — add then), server-side image processing / presigned
direct-to-R2 uploads, rate limiting (lean on Cloudflare WAF), orphan tag/image GC.
