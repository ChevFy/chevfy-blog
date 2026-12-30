# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Personal Thai-language blog. **Everything deploys on Cloudflare** — one Next.js app on Cloudflare Workers (via `@opennextjs/cloudflare`), with the API as Next.js **route handlers** (`app/api/*`), **Supabase** for Postgres + Auth, **Cloudflare R2** for images. There is no separate backend service.

`PLAN.md` is the **authoritative** architecture spec — read it before backend work; it supersedes earlier FastAPI/homelab and Neon drafts (recoverable from git history). `DESIGN.md` is the visual design system (derived from getsymmetry.com).

**Current state:** the full API (`app/api/*` route handlers), Supabase Auth gate, R2 upload, and the frontend rewire are **built and merged** — public pages and the admin UI both read the API, so admin edits now flow to public pages. `frontend-blog/API_CONTRACT.md` is the implemented contract (types, status codes, field map). What remains is **deploy-gated**: a real DB connection string (`DATABASE_URL`/`DIRECT_URL`), a real KV namespace id in `wrangler.jsonc`, running the migration, seeding, and creating the one admin user — see the "Backend" section. With the DB unconfigured the app still boots: public pages fall back to empty, `/api/health` reports `unconfigured`.

## Commands

All commands run from `frontend-blog/`:

```bash
npm run dev       # Start dev server (Turbopack) on http://localhost:3000
npm run build     # Production build + TypeScript check
npm run lint      # ESLint (zero warnings policy — always --max-warnings=0)
npm test          # Vitest unit tests (run once)
npm run test:e2e  # Playwright E2E (auto-starts dev server via webServer)
```

ESLint must be run from `frontend-blog/` to pick up the correct config:
```bash
cd frontend-blog && npx eslint <file> --max-warnings=0
```

Run a single unit test file / E2E test:
```bash
npx vitest run tests/unit/admin-store.test.ts       # one unit file
npx vitest run -t "strips punctuation"              # by test name
npx playwright test crud.spec.ts:44                 # one E2E test by line
```

Backend / database / Cloudflare (also from `frontend-blog/`):
```bash
npm run db:generate   # drizzle-kit generate — schema (lib/db/schema.ts) → SQL in drizzle/ (offline, no DB)
npm run db:migrate    # drizzle-kit migrate — apply to Supabase via DIRECT_URL (needs real creds)
npx tsx scripts/seed.ts --confirm   # load the 9 mock posts as real rows (needs DB; guarded by --confirm/SEED_CONFIRM)
npm run cf:dev        # opennextjs-cloudflare build + wrangler dev — real Workers runtime w/ R2/KV bindings
npm run cf:deploy     # opennextjs-cloudflare build + wrangler deploy
```
**Two local runtimes read two different env files** — they are not interchangeable:
- `npm run dev` (plain `next dev`) reads `.env.local` / `.env*`, and does **not** expose R2/KV bindings or `getCloudflareContext()`. Fine for public pages + Supabase auth; `DATABASE_URL` must be in `.env.local` for the DB to work here.
- `npm run cf:dev` (wrangler) reads `frontend-blog/.dev.vars` only (it ignores `.env*`), and is the **only** way to test R2/KV/`getCloudflareContext()` route handlers (upload, ISR cache).

Both files are gitignored. Duplicate the shared Supabase vars across both. There is also a Supabase MCP server wired at **local** scope (`~/.claude.json`, project-scoped to `vctycctfhkagdwispboc`, full write) — its `mcp__supabase__*` tools (query/inspect/`apply_migration`) appear only after a Claude Code restart.

## Architecture

**Stack:** Next.js 16.4.6 (App Router) · React 19 · Tailwind CSS v4 · TypeScript

**Key non-obvious facts:**
- Tailwind v4 is CSS-first. No `tailwind.config.js`. Theme tokens go in `app/globals.css` under `@theme inline {}`. Dark mode uses `@custom-variant dark (&:is(.dark *))` — not `darkMode: 'class'`.
- Turbopack handles CSS via `@tailwindcss/turbopack` loader (configured in `next.config.ts`). Do not add PostCSS config.
- Do **not** re-enable `cacheComponents` / `partialPrefetching` in `next.config.ts`. On Next 16.4.6 they break client-side navigation — each nav leaves the previous page's `<main>` in the DOM (duplicate landmarks, breaks accessibility and strict E2E locators). Both were removed; guard with the E2E suite if revisiting.
- ESLint includes `react-hooks/set-state-in-effect` rule — **no `setState` calls directly in `useEffect` bodies**. Use `useSyncExternalStore` for DOM state reads (e.g. dark mode toggle reads `classList`).
- `suppressHydrationWarning` is on `<html>` in `layout.tsx` — required because the FOUC-prevention inline script mutates `className` before React hydrates.

**Dark mode pattern:**
```tsx
// FOUC script in layout.tsx <head> reads localStorage "theme" key
// ThemeToggle uses useSyncExternalStore — not useState + useEffect
const dark = useSyncExternalStore(
  subscribeToDarkClass,          // MutationObserver on <html class>
  () => document.documentElement.classList.contains("dark"),
  () => false,                   // server snapshot — always false
);
// Toggle: classList.toggle("dark") + localStorage.setItem("theme", ...)
```

**Data flow (post-rewire):** the API is the single source for both public and admin.
- **Public pages** (home, `/blog`, `/blog/[slug]`, `generateStaticParams`, `generateMetadata`) are **async Server Components** with `revalidate = 3600`. They do **not** HTTP-fetch their own API (relative fetch has no base URL at build) — they call the server-side data layer in `lib/api/posts-data.ts` **directly**, via the `safe*` wrappers (`safeListPublishedPosts`, `safeGetPublishedPostBySlug`, `safeListPublishedTags`, `safeListPublishedPostSlugs`) which return empty/null when the DB is unconfigured or unreachable **so `next build` never throws**. The public API route handlers call the non-`safe*` variants (propagate errors as 500).
- **Admin area** (client components) uses same-origin `fetch()` against `/api/admin/*` (`credentials: "same-origin"`, `cache: "no-store"`).
- `lib/api/mappers.ts` is the snake_case↔camelCase boundary (`content_markdown↔markdown`, `content_html↔content`, `cover_image↔coverImage`, etc.). **`Post.tags` is `Tag[]` (`{id,name,slug}`) on reads; writes send `tags: string[]` of names.**
- `lib/mock-posts.ts` is **retained only** as the data source for `scripts/seed.ts` (decoupled to a local `MockPost` type); no app code imports it.

**Prose styling on post pages:** Use Tailwind arbitrary child selectors on the wrapper `div` — not a custom CSS class. Example:
```tsx
<div className="[&_h2]:font-bold [&_pre]:bg-[#1A1816] [&_pre>code]:text-[#F5F3F2] ...">
```

**Scroll animations:** `AnimateIn` component (IntersectionObserver, `rootMargin: "0px 0px 150px 0px"`) is for homepage grid where items enter below the fold. For full-page lists (e.g. `/blog`), use CSS stagger with `anim-in` class + `animationDelay` inline style directly — avoids invisible items in full-page captures.

**`anim-in` / `anim-ready`** keyframes are defined in `globals.css` using the `sym-enter` animation (Symmetry AI easing `cubic-bezier(0.16, 1, 0.3, 1)`, 1050ms).

**Images:** `next/image` with `fill` for cover images. Unsplash is whitelisted in `next.config.ts`. Add other remote hostnames there before using them.

**Fonts:** `IBM_Plex_Sans_Thai_Looped` as `--font-thai` (primary, Thai subset), Geist as `--font-geist-sans` (Latin fallback). Both wired into `--font-sans` in `globals.css`. Do not use Unicode symbol characters (e.g. `◑`, `☀`) in UI — they fall back to system font and render incorrectly. Use `lucide-react` SVG icons instead.

### Admin area

Lives under `app/admin/*`. Backed by the live API + Supabase Auth.

- **Auth gate (defense-in-depth):** `middleware.ts` (via `lib/supabase/middleware.ts` `updateSession`) refreshes the Supabase session and redirects `/admin/*` (except `/admin/login`) to login with `?from=<path>` — **UX only**. The real boundary is server-side: `requireAdmin()` (`lib/auth/admin-gate.ts`) runs `getUser()` + an `ADMIN_EMAIL` allowlist check at the top of **every** `/api/admin/*` handler (`401` no session, `403` non-allowlisted email). Never trust middleware alone. (The `middleware`→`proxy` filename rename Next 16.4.6 deprecates is intentionally **deferred** — keep `middleware.ts`.)
- **Auth client:** `lib/admin-auth.ts` `login()`/`logout()` call the `@supabase/ssr` browser client's `signInWithPassword`/`signOut`. Clients live in `lib/supabase/{server,client,middleware}.ts`; they read `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` (a new-style `sb_publishable_…` key goes in the `ANON_KEY` slot — supabase-js v2 accepts it there, no code change).
- **CRUD store:** `lib/admin-store.ts` keeps the same exported surface (`useAdminPosts`, `getPost`, `createPost`, `updatePost`, `deletePost`, `togglePublish`, `slugify`) but now `fetch()`es `/api/admin/*` instead of localStorage. `slugify` re-exports from `lib/slug.ts`; it keeps `\p{L}\p{M}\p{N}` — the `\p{M}` (combining marks) is required so Thai vowels/tone marks survive (dropping it turns `สวัสดี` into `สวสด`).
- **Content pipeline:** the editor authors **Markdown**; the server stores both `content_markdown` (source) and `content_html` (derived). `content_html` is **always re-derived server-side** via `lib/markdown.ts` — client-supplied HTML is ignored — and **sanitized with a `sanitize-html` allowlist** (prose + fenced-code tags) to block stored XSS while letting HTML-authored posts round-trip. The public render path is `prose-blog` + `dangerouslySetInnerHTML` over that sanitized HTML. `PostEditor` also imports `markdownToHtml` for the live preview (pulls `sanitize-html` into the admin client chunk — admin-only, acceptable).
- **Upload:** `PostEditor` cover field uploads to `POST /api/admin/upload` (multipart `file`) and stores the returned R2 URL; handles `413`/`415`/`422` in the UI.
- **Suspense requirement:** client pages that read `useParams`/`useSearchParams` must be wrapped in `<Suspense>` (App Router constraint) — see `app/admin/posts/[id]/edit/page.tsx`, `app/admin/login/page.tsx`, and `app/blog/page.tsx` (`BlogList`). Data-fetching effects (e.g. `EditPostClient`) must `setState` only inside async `.then()`/`.catch()` callbacks and be abort-guarded — never a bare `setState` in the effect body.

### Testing

- **Unit (Vitest + happy-dom):** `tests/unit/`, config `vitest.config.ts`. Aliases `@` to the project root; `tests/setup.ts` polyfills `localStorage` (works around a vitest 2 / happy-dom version mismatch where `window.localStorage` is missing `clear`). Store tests call `vi.resetModules()` + dynamic `import()` per test to isolate the module-level store state.
- **E2E (Playwright + Chromium):** `tests/e2e/`, config `playwright.config.ts`. `webServer` auto-starts `npm run dev`. The middleware-redirect and wrong-credentials specs run without a backend; the login/CRUD specs **require a live Supabase + DB** and are gated behind `E2E_LIVE_BACKEND=1` (`test.skip` otherwise) — `helpers.ts` drives the Supabase email/password form (`ADMIN_EMAIL`/`ADMIN_PASSWORD` env-overridable). Do not un-skip or weaken them without a live backend. Bug fixes should follow the Prove-It pattern (failing test first). Watch for a stale `next-server` squatting on port 3000 — `reuseExistingServer` will reuse a foreign one and produce spurious failures; kill it first.

**Commits:** No `Co-Authored-By: Claude` lines ever. Commits appear under ChevFy name only. A project `git` skill (`.claude/skills/git`) encodes this + the Conventional-Commit style.

## Backend (built)

The API is Next.js **route handlers** under `app/api/*` on Cloudflare Workers — no separate service. `PLAN.md` is the architecture spec; `frontend-blog/API_CONTRACT.md` is the implemented contract (routes, request/response types, status codes, error envelopes, helper signatures, field map).

**DB layer:** `lib/db/schema.ts` — Drizzle `pgTable` defs (`post_status` enum, `posts`/`tags`/`post_tags`, `ck_posts_status_published_at`, unique slug, cascade FKs, indexes). **No `admin` table** — Supabase Auth owns users. `lib/db/client.ts` — lazy `postgres-js` client, **shared per request on Workers and per process in Node** (never one per query: that leaks connections until Postgres returns `53300`; never across Workers requests: the socket is dead), with **`prepare: false`** (required for the Supavisor transaction-mode pooler, `DATABASE_URL`, port 6543); `drizzle.config.ts` uses **`DIRECT_URL`** (port 5432) for DDL (the pooler can't migrate). `drizzle/` holds the generated migration.

**Route handlers** (all `runtime = "nodejs"`): public `/api/posts`, `/api/posts/[slug]`, `/api/tags`, `/api/tags/[slug]/posts`; admin (gated) `/api/admin/posts` (+ `[id]`, `[id]/publish`, `[id]/unpublish`), `/api/admin/upload`; `/api/health`. Shared logic in `lib/api/` (`types`, `validation`, `posts-data`), `lib/slug.ts`, `lib/reading-time.ts`, `lib/upload/validate.ts`, `lib/auth/admin-gate.ts`, `lib/supabase/*`.

**Cloudflare:** `wrangler.jsonc` — `nodejs_compat`, `BLOG_R2` (R2) + KV (OpenNext ISR cache) bindings, `vars` (`ADMIN_EMAIL`, `CF_R2_PUBLIC_URL`, `MAX_UPLOAD_BYTES`), weekly cron (keeps the free Supabase tier warm). `open-next.config.ts` wires the KV cache; `next.config.ts` appends `initOpenNextCloudflareForDev()`.

**Invariants (enforced in handlers — preserve when editing):** `content_html` is always server-derived from `content_markdown` and sanitized (client HTML ignored); drafts never appear on public routes (`/api/posts/{slug}` → `404` for a draft); `status ⟺ published_at` per `ck_posts_status_published_at`; slug `409` catches Postgres `23505` (race-safe); field bounds → `422` envelope; tags upsert + `post_tags` replace are **atomic in one `db.transaction()`**, resolved **strictly by slug**; publish/unpublish idempotent; writes call `revalidatePath('/')`/`('/blog')`/`('/blog/{slug}')`; upload order gate→present→size(`413`)→magic-byte(`415`)→R2 put, key `images/{YYYY}/{MM}/{uuid}.{ext}` (never client filename); all data access server-side only (**no RLS**, no client-side `supabase-js` data queries).

**Before deploy (remaining):** real `DATABASE_URL`/`DIRECT_URL`, a real KV namespace id in `wrangler.jsonc`, R2 bucket + `CF_R2_PUBLIC_URL`; `npm run db:migrate`; `npx tsx scripts/seed.ts --confirm`; create the one admin user + disable public signups in the Supabase dashboard; smoke-test under `npm run cf:dev`.

## Agents

`.claude/agents/` holds the frontend pipeline (`requirement-analyst`, `ux-ui-designer`, `frontend-programmer`, `debugger`, `qa-tester`, `reviewer`) and the backend pipeline (`backend-requirement-analyst`, `api-designer`, `backend-developer`, `backend-debugger`, `backend-qa`, `backend-reviewer`). Each is wired to its workflow skills and this project's constraints; `ux-ui-designer` also uses the awwwards MCP. Newly added agent files register as spawnable types only after a Claude Code restart.

## Work log

- 2026-12-31: Fixed 500s / false 404s in `npm run dev` caused by `getDb()` opening a new connection on every query until Supabase ran out of slots. Client is now scoped per request (Workers) or per process (Node); covered by `tests/unit/db-client.test.ts`.
- 2026-12-31: Creating a post on production failed with `write CONNECTION_CLOSED` from the Supabase pooler. A client shared across Worker requests reproduces this error in local wrangler; the deployed build probably already used one client per query, so its exact trigger is unconfirmed. Both are replaced by one client per request in `lib/db/client.ts`, with `fetch_types: false` (no second connection) and `serverExternalPackages: ["postgres"]` (`workerd` build; does not fix it alone). Never use `db` inside a `db.transaction()` callback: with `max: 1` it deadlocks. Confirm on production by saving several posts in a row.
