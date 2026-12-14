# chevfy-blog — API Contract

Authoritative contract for the Next.js Route Handlers under `app/api/*` (Cloudflare
Workers runtime, Supabase Postgres via Drizzle, Supabase Auth, R2). This document is
the boundary the backend-developer builds against. It does **not** include handler
bodies. `PLAN.md` governs; where this doc is more specific it refines PLAN.md without
contradicting it.

> Resolved decisions baked in: (1) non-admin authenticated → `403`, unauthenticated →
> `401`; (2) `middleware.ts` kept (proxy rename deferred); (3) `/api/tags/{slug}/posts`
> uses public pagination defaults; (4) `/api/posts` list cards include each post's tags;
> (5) 9 mock posts seeded via a deploy-gated seed script; (6) `og_image`/`meta_description`
> accept optional-null on write now, editor fields added later.

---

## 1. Conventions

- **Base path:** `/api`. **Same-origin** — frontend calls relative paths; no
  `NEXT_PUBLIC_API_URL`.
- **JSON casing:** all request and response bodies are **snake_case**.
- **Timestamps:** ISO-8601, UTC, with offset `Z` (e.g. `2026-11-28T00:00:00.000Z`).
  Serialized from `TIMESTAMPTZ`. `null` where the column is null.
- **IDs:** UUIDv4 strings.
- **Runtime:** every handler sets `export const runtime = "nodejs"` (Drizzle/postgres +
  R2 binding via `getCloudflareContext()`; not edge).
- **Content-Type:** request/response JSON is `application/json`; upload is
  `multipart/form-data`.
- **Pagination:** query `limit` + `offset`.
  - `limit`: integer, min 1, max 100. Default **20** (public), **50** (admin).
  - `offset`: integer, min 0. Default 0.
  - Out-of-range / non-integer values → `422` (see validation). Clamp is *not* used;
    invalid input is rejected so callers notice contract misuse.
- **Ordering:** public list `published_at DESC, created_at DESC`; admin list
  `updated_at DESC, created_at DESC`.

### 1.1 Error envelope

Two shapes only.

```ts
/** App / domain errors: 401, 403, 404, 409, 413, 415, 500. */
export interface ErrorEnvelope {
  detail: string;
}

/** Field validation errors: always HTTP 422. */
export interface ValidationErrorEnvelope {
  detail: string;                 // human summary, e.g. "Validation failed"
  errors: ValidationFieldError[]; // one entry per offending field
}

export interface ValidationFieldError {
  field: string;   // dot/bracket path into the request body, e.g. "title", "tags[3]"
  message: string; // human-readable reason
}
```

Status code → envelope:

| Status | Meaning | Envelope |
|---|---|---|
| `200` | OK (reads, publish/unpublish, upload-less success) | success body |
| `201` | Created (post create, upload) | success body |
| `204` | No Content (delete) | *(empty body)* |
| `400` | Malformed JSON / missing body where required | `ErrorEnvelope` |
| `401` | Unauthenticated (no valid Supabase session) | `ErrorEnvelope` |
| `403` | Authenticated but email ∉ `ADMIN_EMAIL` | `ErrorEnvelope` |
| `404` | Not found (unknown id/slug, or draft on a public route) | `ErrorEnvelope` |
| `409` | Slug uniqueness conflict | `ErrorEnvelope` |
| `413` | Upload exceeds `MAX_UPLOAD_BYTES` | `ErrorEnvelope` |
| `415` | Upload type unsupported / magic-byte mismatch | `ErrorEnvelope` |
| `422` | Field validation failed | `ValidationErrorEnvelope` |
| `500` | Unexpected server error | `ErrorEnvelope` |

> `401` vs `403`: a request with **no** valid session → `401`. A request with a valid
> Supabase session whose email is not the allowlisted `ADMIN_EMAIL` → `403`. (The old
> spec folded both into `401`; decision #1 splits them.)

---

## 2. Shared TypeScript types

These live in `lib/api/types.ts` (new). They are the wire contract — the frontend rewire
imports them. All snake_case to match JSON.

```ts
// ── Primitives ────────────────────────────────────────────────────────────
export type PostStatus = "draft" | "published";

export interface Tag {
  id: string;
  name: string;
  slug: string;
}

// ── Pagination wrapper ──────────────────────────────────────────────────────
export interface Paginated<T> {
  items: T[];
  total: number;   // total rows matching the query (ignoring limit/offset)
  limit: number;   // echoes the effective limit
  offset: number;  // echoes the effective offset
}

// ── Public read models ────────────────────────────────────────────────────
/** Card in GET /api/posts and GET /api/tags/{slug}/posts. No body fields. */
export interface PostListItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  cover_image: string | null;
  published_at: string;   // ISO; always non-null on public routes
  reading_time: number;   // minutes, >= 1
  tags: Tag[];
}

/** GET /api/posts/{slug}. Rendered HTML only — never markdown, never draft. */
export interface PostDetail {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content_html: string;   // server-derived
  cover_image: string | null;
  og_image: string | null;
  meta_description: string | null;
  published_at: string;   // ISO, non-null
  updated_at: string;     // ISO
  reading_time: number;
  tags: Tag[];
}

/** GET /api/tags — tags that have >= 1 published post. */
export interface TagWithCount extends Tag {
  post_count: number;     // count of PUBLISHED posts carrying this tag
}

// ── Admin read models ─────────────────────────────────────────────────────
/** Row in GET /api/admin/posts. Includes drafts. No heavy body fields. */
export interface AdminPostListItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  status: PostStatus;
  cover_image: string | null;
  published_at: string | null;  // null for drafts
  updated_at: string;
  created_at: string;
  tags: Tag[];
}

/** GET /api/admin/posts/{id}. Full record incl. markdown source + derived HTML. */
export interface AdminPostDetail {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content_markdown: string;     // authoring source of truth
  content_html: string;         // server-derived from content_markdown
  cover_image: string | null;
  og_image: string | null;
  meta_description: string | null;
  status: PostStatus;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  reading_time: number;
  tags: Tag[];
}

// ── Admin write models ──────────────────────────────────────────────────────
/** Body for POST and PUT /api/admin/posts[/ {id}]. content_html is NEVER accepted. */
export interface PostWriteBody {
  title: string;                    // 1..300 after btrim
  slug?: string | null;             // optional; blank/null → slugify(title); <= 200
  excerpt?: string | null;          // <= 1000; blank/null → "" stored
  content_markdown?: string | null; // <= 500_000; blank/null → "" stored
  cover_image?: string | null;      // valid URL <= 2048; "" → null
  og_image?: string | null;         // valid URL <= 2048; "" → null
  meta_description?: string | null; // <= 300; "" → null
  status?: PostStatus;              // default "draft" on create; optional on update
  tags?: string[];                  // tag NAMES; <= 20; each trimmed, <= 50, deduped
}

// ── Upload ────────────────────────────────────────────────────────────────
export interface UploadResponse {
  url: string;          // `${CF_R2_PUBLIC_URL}/${filename}`
  filename: string;     // the R2 object key: images/{YYYY}/{MM}/{uuid}.{ext}
  content_type: string; // detected image/* MIME (from magic bytes)
  size: number;         // bytes
}

// ── Health ──────────────────────────────────────────────────────────────────
export interface HealthResponse {
  status: "ok" | "degraded";
  database: "up" | "down" | "unconfigured";
}
```

---

## 3. Public endpoints

### 3.1 `GET /api/health`
- **Auth:** none.
- **Query:** none.
- **200** `HealthResponse`. Never throws when DB unconfigured — returns
  `{ status: "degraded", database: "unconfigured" }`. `status: "ok"` only when a
  trivial `SELECT 1` succeeds.

### 3.2 `GET /api/posts`
- **Auth:** none.
- **Query:** `limit` (default 20), `offset` (default 0).
- **Returns published posts only**, `published_at DESC, created_at DESC`.
- **200** `Paginated<PostListItem>`. `tags` populated per post (decision #4).
- **422** invalid pagination.
- **Invariant:** `status = 'published'` filter applied in SQL; drafts can never appear.

### 3.3 `GET /api/posts/{slug}`
- **Auth:** none.
- **Path:** `slug`.
- **200** `PostDetail` when a **published** post with that slug exists.
- **404** `ErrorEnvelope` when no such slug **or** the matching post is a draft
  (draft isolation — a draft slug is indistinguishable from a missing one).
- Response carries `content_html` only; `content_markdown` is never exposed publicly.

### 3.4 `GET /api/tags`
- **Auth:** none.
- **Query:** none (full tag cloud; small set).
- **200** `{ items: TagWithCount[] }` — only tags with `post_count >= 1` counting
  **published** posts. Ordered `name ASC`. (Not paginated; wrapped in `{ items }` for
  shape symmetry.)

### 3.5 `GET /api/tags/{slug}/posts`
- **Auth:** none.
- **Path:** `slug` (tag slug).
- **Query:** `limit` (default 20), `offset` (default 0) — decision #3.
- **200** `Paginated<PostListItem>` — published posts carrying that tag,
  `published_at DESC`.
- **404** `ErrorEnvelope` when the tag slug does not exist. (A tag that exists but has
  zero published posts → `200` with empty `items`, `total: 0`.)
- **422** invalid pagination.

---

## 4. Admin endpoints

All `/api/admin/*` handlers run the admin gate first (§6.4): `401` if no session,
`403` if session email ∉ `ADMIN_EMAIL`. Gate runs **before** body parsing/validation.

### 4.1 `GET /api/admin/posts`
- **Auth:** admin.
- **Query:** `limit` (default 50), `offset` (default 0), optional
  `status` ∈ `{"draft","published"}` (omitted → both).
- **200** `Paginated<AdminPostListItem>`, `updated_at DESC, created_at DESC`.
- **422** invalid pagination or unknown `status` value.

### 4.2 `GET /api/admin/posts/{id}`
- **Auth:** admin.
- **Path:** `id` (UUID).
- **200** `AdminPostDetail` (markdown + html).
- **404** unknown id. **422** malformed (non-UUID) id.

### 4.3 `POST /api/admin/posts`
- **Auth:** admin.
- **Body:** `PostWriteBody` (`application/json`).
- **Behavior:**
  - `slug` defaults to `slugify(title)` when blank/null.
  - `content_html` **derived server-side** from `content_markdown` via `markdownToHtml`
    (client HTML ignored — field not present in the body type).
  - `reading_time` computed server-side (not stored; derived on read, see §7.2).
  - `status`/`published_at` set per the transition table (§5.2); create default
    `status: "draft"`, `published_at: null`.
  - Tags upserted-by-slug and `post_tags` written **atomically** in one `sql.begin()`
    transaction with the insert (§5.3).
  - Calls `revalidatePath` (§8) after commit **only if** the created post is published.
- **201** `AdminPostDetail` (the created record, incl. generated id).
- **409** `ErrorEnvelope` on slug uniqueness conflict (`detail: "slug already exists"`).
  Backend MUST catch the unique-violation (`uq_posts_slug`) to close the check→insert
  race, not only pre-check.
- **422** `ValidationErrorEnvelope` on any field rule violation (§5.1).

### 4.4 `PUT /api/admin/posts/{id}`
- **Auth:** admin.
- **Path:** `id` (UUID). **Body:** `PostWriteBody` (full replace of provided fields).
- **Behavior:** re-derives `content_html`; re-syncs tags (atomic replace of all
  `post_tags` rows for the post inside one `sql.begin()`); applies status transition
  (§5.2); bumps `updated_at` to `now()`. Revalidates affected paths (§8).
- **200** `AdminPostDetail` (updated record).
- **404** unknown id. **409** slug conflict with a *different* post. **422** validation.
- **Invariant:** if slug changed and the old post was published, revalidate both old and
  new `/blog/{slug}`.

### 4.5 `DELETE /api/admin/posts/{id}`
- **Auth:** admin.
- **Path:** `id` (UUID).
- **204** no body. `post_tags` rows removed by FK `ON DELETE CASCADE`.
- **404** unknown id. Revalidates `/`, `/blog`, and the deleted post's `/blog/{slug}`
  (if it was published).

### 4.6 `POST /api/admin/posts/{id}/publish`
- **Auth:** admin. **Body:** none.
- **Behavior:** sets `status='published'`; sets `published_at = now()` **only if**
  currently null (preserves original publish time on re-publish). Bumps `updated_at`.
  **Idempotent** — publishing an already-published post is a `200` no-op (no
  `published_at` change). Revalidates.
- **200** `AdminPostDetail`. **404** unknown id.

### 4.7 `POST /api/admin/posts/{id}/unpublish`
- **Auth:** admin. **Body:** none.
- **Behavior:** sets `status='draft'`, `published_at = null`. Bumps `updated_at`.
  **Idempotent** — unpublishing a draft is a `200` no-op. Revalidates
  (the post must disappear from public lists).
- **200** `AdminPostDetail`. **404** unknown id.

### 4.8 `POST /api/admin/upload`
- **Auth:** admin.
- **Content-Type:** `multipart/form-data`, single field **`file`**.
- **Behavior (order matters — see §5.4 / §7.3):**
  1. Admin gate.
  2. `file = (await request.formData()).get("file")`. Missing/not a File → `422`.
  3. **Empty** (size 0) → `422`.
  4. Size `> MAX_UPLOAD_BYTES` (default `5242880`) → `413`.
  5. Read bytes; **magic-byte sniff**. Unsupported/mismatch → `415`.
  6. Key = `images/{YYYY}/{MM}/{uuid}.{ext}` (server UTC date, `crypto.randomUUID()`,
     ext from detected type — never the client filename).
  7. `env.BLOG_R2.put(key, bytes, { httpMetadata: { contentType } })`.
- **201** `UploadResponse`.
- **413** too large. **415** bad/unsupported type. **422** missing/empty file.

---

## 5. Validation & invariants

### 5.1 Field rules (write body → `422` on violation)

| Field | Rule | On violation / normalization |
|---|---|---|
| `title` | required; `1 <= length(btrim) <= 300` | missing/empty/too long → `422` |
| `slug` | optional; if provided `length(btrim) <= 200`, must slugify-match itself (no spaces/illegal chars); blank/null → `slugify(title)` | invalid chars or `> 200` → `422` |
| `excerpt` | optional; `<= 1000`; blank/null → `""` | `> 1000` → `422` |
| `content_markdown` | optional; `<= 500_000`; blank/null → `""` | `> 500_000` → `422` |
| `cover_image` | optional; valid absolute URL `<= 2048`; `""` → `null` | invalid URL / `> 2048` → `422` |
| `og_image` | optional; valid absolute URL `<= 2048`; `""` → `null` | invalid URL / `> 2048` → `422` |
| `meta_description` | optional; `<= 300`; `""` → `null` | `> 300` → `422` |
| `status` | optional; `"draft"\|"published"` | other → `422` |
| `tags` | optional array; `<= 20` items; each trimmed; drop empties; each `<= 50` chars; dedupe by `slugify(name)` | `> 20` items or any item `> 50` → `422` |

`content_html` is **never** accepted — it is absent from `PostWriteBody`. If a client
sends it, it is ignored (not an error).

### 5.2 Status / `published_at` transition table

Enforces DB check `ck_posts_status_published_at` (`draft ⟺ published_at NULL`,
`published ⟺ published_at NOT NULL`). Handlers never write a combination that violates it.

| Operation | Resulting `status` | Resulting `published_at` |
|---|---|---|
| create `status:"draft"` (default) | `draft` | `null` |
| create `status:"published"` | `published` | `now()` |
| update → `status:"draft"` | `draft` | `null` |
| update → `status:"published"` (was draft) | `published` | `now()` |
| update → `status:"published"` (was published) | `published` | unchanged (preserve) |
| update omits `status` | unchanged | unchanged |
| `publish` (was draft) | `published` | `now()` |
| `publish` (was published) | `published` | unchanged (idempotent) |
| `unpublish` (any) | `draft` | `null` (idempotent) |

### 5.3 Tag sync (atomic)

On create/update, within **one `sql.begin()` transaction** together with the post
write:
1. Normalize names: trim, drop empties, cap 50 chars, dedupe by `slugify(name)`,
   cap 20 total.
2. For each tag: upsert by `slug` (`INSERT ... ON CONFLICT (slug) DO UPDATE`/`DO NOTHING`
   then select id). `name` stored as the first non-empty display form.
3. Replace association set: delete all `post_tags` for the post, insert the new set.
Partial failure rolls back the whole post write.

### 5.4 Draft isolation (public routes)
Every public query filters `status = 'published'` in SQL. A draft slug on
`GET /api/posts/{slug}` returns `404`, not `403`/`200`. Tag counts count published only.

### 5.5 Slug uniqueness → `409`
`uq_posts_slug` is the source of truth. Handlers pre-check for a friendly path **and**
catch the Postgres unique-violation (SQLSTATE `23505`) to map races to `409`. On PUT, a
slug equal to the post's own current slug is not a conflict.

---

## 6. Shared helpers (signatures to build)

### 6.1 `lib/slug.ts` (promoted from `admin-store.ts`)
```ts
/** Thai-safe. Keeps \p{L}\p{M}\p{N} and '-'; \p{M} preserves Thai vowels/tones. */
export function slugify(input: string): string;
```
Behavior identical to the current `admin-store.ts` implementation (trim → lowercase →
spaces to `-` → strip anything not `[\p{L}\p{M}\p{N}-]` with the `u` flag → collapse
`-+` → trim leading/trailing `-`). `admin-store.ts` re-exports from here after promotion.

### 6.2 `lib/reading-time.ts`
```ts
/** reading_time = max(1, ceil(plainTextLength / 1000)). Thai has no word spaces,
 *  so count characters of the markdown stripped of markup, not words. */
export function readingTime(contentMarkdown: string): number;
```
Strips markdown/HTML to plain text (length of visible chars) then applies the formula.
Always `>= 1`.

### 6.3 `lib/upload/validate.ts` (magic-byte)
```ts
export interface DetectedImage {
  mime: "image/jpeg" | "image/png" | "image/gif" | "image/webp";
  ext: "jpg" | "png" | "gif" | "webp";
}

/** Sniff the leading bytes; return the detected image type or null if unsupported. */
export function detectImageType(bytes: Uint8Array): DetectedImage | null;
```
Signatures (reject SVG/HTML/spoofed): JPEG `FF D8 FF`; PNG `89 50 4E 47 0D 0A 1A 0A`;
GIF `47 49 46 38 37 61` / `47 49 46 38 39 61` (`GIF87a`/`GIF89a`); WEBP `52 49 46 46`
at 0..3 **and** `57 45 42 50` at 8..11 (`RIFF`…`WEBP`). Caller maps `null` → `415`.

### 6.4 Admin gate — `lib/auth/admin-gate.ts`
```ts
import type { User } from "@supabase/supabase-js";

/** Discriminated result so handlers can early-return the right status. */
export type AdminGateResult =
  | { ok: true; user: User }
  | { ok: false; status: 401 | 403; detail: string };

/** Reads the Supabase session via the server client, calls getUser(), and
 *  asserts user.email === process.env.ADMIN_EMAIL. No session → 401;
 *  session but wrong email → 403. This is the real security boundary. */
export async function requireAdmin(): Promise<AdminGateResult>;
```
Usage: every `/api/admin/*` handler calls `requireAdmin()` first; on `ok: false` returns
`NextResponse.json({ detail }, { status })`.

---

## 7. Notes on derived fields

### 7.1 `content_html`
Always `markdownToHtml(content_markdown)` from `lib/markdown.ts` at write time and stored
in `posts.content_html`. Never read from or written by the client.

### 7.2 `reading_time`
Not a DB column. Computed via `readingTime(content_markdown)` when serializing a post to
`PostListItem`/`PostDetail`/`AdminPostDetail`. (For list items the backend may read
`content_markdown` or precompute; the wire field is `reading_time`.)

### 7.3 Upload validation order
Admin gate → field present → non-empty (`422`) → size (`413`) → magic-byte (`415`) →
R2 put → `201`. Enforced so size/type errors are deterministic regardless of input.

---

## 8. Revalidation (write handlers)

After a successful create/update/publish/unpublish/delete, and only when the change
affects public output:
- `revalidatePath("/")`
- `revalidatePath("/blog")`
- `revalidatePath("/blog/{slug}")` for the affected slug (both old and new slug on a
  slug-changing PUT; the slug being removed on unpublish/delete).

Draft-only mutations (create draft, edit draft that stays draft) need not revalidate.
A time-based `export const revalidate = 3600` is the safety-net fallback on public pages.

---

## 9. Supabase `@supabase/ssr` client module shape

`lib/supabase/` (new), auth only — never data queries (data goes through Drizzle).

```ts
// lib/supabase/server.ts — for Route Handlers, Server Components, admin gate.
import type { SupabaseClient } from "@supabase/supabase-js";
/** createServerClient from @supabase/ssr wired to next/headers cookies().
 *  getAll/setAll adapters; async because cookies() is async in Next 16. */
export async function createClient(): Promise<SupabaseClient>;

// lib/supabase/client.ts — browser client for the admin login form.
import type { SupabaseClient } from "@supabase/supabase-js";
/** createBrowserClient from @supabase/ssr; used by the login page for
 *  signInWithPassword / signOut. Reads NEXT_PUBLIC_SUPABASE_* vars. */
export function createClient(): SupabaseClient;

// lib/supabase/middleware.ts — session refresh + /admin redirect helper.
import { type NextRequest, NextResponse } from "next/server";
/** Refreshes the Supabase session (getUser) and, for /admin/* (except
 *  /admin/login), redirects unauthenticated requests to
 *  /admin/login?from=<path>. Returns the response carrying refreshed cookies.
 *  UX only — NOT the security boundary (that is requireAdmin()). */
export async function updateSession(request: NextRequest): Promise<NextResponse>;
```

`middleware.ts` (kept; proxy rename deferred — decision #2) calls `updateSession` and
matches `/admin/:path*`. Login flow: browser client `signInWithPassword({ email,
password })`; logout `signOut()`. Public signups disabled in Supabase; the single admin
is created manually; `ADMIN_EMAIL` allowlist is the gate.

---

## 10. Frontend field mapping (rewire boundary)

The API is snake_case; the current frontend mock types are camelCase. The rewire replaces
`lib/mock-posts.ts` / `lib/admin-store.ts` sources with `fetch()` to these routes and maps
fields at the boundary. **Decision #4 changes `Post.tags` from `string[]` to `Tag[]`** on
the public card type.

| API field (snake_case) | Frontend field | Type at boundary | Notes |
|---|---|---|---|
| `content_markdown` | `markdown` (`AdminPost`, `PostInput`) | `string` | admin only |
| `content_html` | `content` (`PostDetail`, `AdminPost`) | `string` | server-derived |
| `cover_image` | `coverImage` | `string \| null` | |
| `published_at` | `publishedAt` | `string` (public) / `string \| null` (admin) | ISO; mock used `"YYYY-MM-DD"` — reader may slice if needed |
| `updated_at` | `updatedAt` | `string` | |
| `created_at` | *(new)* `createdAt` | `string` | admin list/detail |
| `reading_time` | `readingTime` | `number` | `PostDetail` |
| `og_image` | `ogImage` *(field added later)* | `string \| null` | decision #6 |
| `meta_description` | `metaDescription` *(field added later)* | `string \| null` | decision #6 |
| `status` | `status` | `"draft" \| "published"` | admin |
| `tags` (response) | `tags` | `Tag[]` i.e. `{id,name,slug}[]` | **was `string[]`** — update `Post`/`PostCard` |
| `tags` (write) | `tags` | `string[]` of names | `PostInput.tags` stays `string[]` |

**Write mapping** (`PostInput` → `PostWriteBody`): `markdown` → `content_markdown`,
`coverImage` → `cover_image`, `tags` (names) → `tags`, plus `title`, `slug`, `excerpt`,
`status`; `og_image`/`meta_description` sent as `null` until editor fields exist.

**Read mapping:** `PostListItem`/`PostDetail` → the camelCase frontend `Post`/`PostDetail`;
`AdminPostListItem`/`AdminPostDetail` → `AdminPost`. `PostCard`'s tag rendering changes
from `string` chips to `tag.name` (with `tag.slug` for links).

### Seed (decision #5)
A deploy-gated seed script inserts the 9 `MOCK_POSTS` + the 2 `POST_DETAILS` bodies
(and derives HTML for the rest from their excerpt/placeholder) with `status:"published"`,
`published_at` from the mock `publishedAt`, and upserts their tag names. Run once after
migration, behind an explicit flag (not on every deploy).

---

## 11. Drizzle schema status

`lib/db/schema.ts` **already matches** this contract and needs no change:
- `posts`: `uq_posts_slug`, `ck_posts_title_nonempty`, `ck_posts_slug_nonempty`,
  `ck_posts_status_published_at`, indexes `idx_posts_status_published_created`
  (public list) and `idx_posts_updated_created` (admin list). `cover_image`,
  `og_image`, `meta_description` nullable. No `reading_time` column (derived).
- `tags`: `uq_tags_name`, `uq_tags_slug`, non-empty checks.
- `post_tags`: composite PK `pk_post_tags`, FK cascade on both columns,
  `idx_post_tags_tag_post`.
- No `admin` table (Supabase Auth owns users). No RLS (server-side access only).

---

## 12. ADR notes (non-obvious contract decisions)

- **ADR-1 — `401` vs `403` split.** Unauthenticated → `401`; authenticated non-admin →
  `403`. Diverges from the old spec's `401`-only. Rationale: distinguishes "log in" from
  "you are not the admin"; the `ADMIN_EMAIL` allowlist makes `403` meaningful.
- **ADR-2 — invalid pagination is `422`, not clamped.** Surfaces caller bugs rather than
  silently returning a different page than requested.
- **ADR-3 — draft slug → `404` not `403`.** Draft existence must not leak on public
  routes; a draft slug is indistinguishable from a missing one.
- **ADR-4 — `published_at` preserved on re-publish.** Idempotent publish keeps the
  original timestamp so public ordering is stable across admin edits.
- **ADR-5 — `reading_time` derived, not stored.** Avoids a stale column; `content_html`
  is the only derived value persisted (needed for public render without re-parsing).
- **ADR-6 — tags in public list cards.** Decision #4; `PostListItem.tags` is populated so
  the frontend `Post` type carries `Tag[]`, enabling tag chips on cards without an extra
  fetch. Cost: a join/aggregate per list query.
- **ADR-7 — `{ items }` wrapper on `/api/tags`.** Non-paginated but wrapped for shape
  symmetry with paginated responses and forward-compatibility.
