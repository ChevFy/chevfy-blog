# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Personal Thai-language blog. **Everything deploys on Cloudflare** — one Next.js app on Cloudflare Workers (via `@opennextjs/cloudflare`), with the API as Next.js **route handlers** (`app/api/*`), **Supabase** for Postgres + Auth, **Cloudflare R2** for images. There is no separate backend service.

`PLAN.md` is the **authoritative** architecture spec — read it before backend work; it supersedes earlier FastAPI/homelab and Neon drafts (recoverable from git history). `DESIGN.md` is the visual design system (derived from getsymmetry.com).

**Current state:** frontend (public + admin UI) runs on mock data. The backend **foundation** is built (Drizzle schema + migration, Supabase/pooler DB client, Cloudflare/OpenNext config, `/api/health`) but the content/auth/upload route handlers are **not yet written**, and the frontend is **not yet rewired** to the API — see the "Backend" section.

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
npm run cf:dev        # opennextjs-cloudflare build + wrangler dev — real Workers runtime w/ R2/KV bindings
npm run cf:deploy     # opennextjs-cloudflare build + wrangler deploy
```
`npm run dev` (plain `next dev`) does **not** expose the R2/KV bindings — test any route handler that touches R2, KV, or `getCloudflareContext()` under `npm run cf:dev`. Local secrets/vars live in `frontend-blog/.dev.vars` (gitignored; currently placeholders).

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

**Mock data:** All post data lives in `lib/mock-posts.ts`. `MOCK_POSTS` (type `Post[]`) is used by the home and blog list pages. `POST_DETAILS` (type `Record<string, PostDetail>`) holds full HTML content for individual post pages. The rewiring pass will replace these with `fetch()` to the local `/api/*` route handlers (same origin — no `NEXT_PUBLIC_API_URL`).

Public pages (home, `/blog`, `/blog/[slug]`) read `MOCK_POSTS`/`POST_DETAILS` **directly** and are static SSR. The admin area reads a **separate** localStorage store (`lib/admin-store.ts`) seeded from the same mock data. The two are not linked yet — **admin edits do not appear on public pages** until the API becomes the shared source for both.

**Prose styling on post pages:** Use Tailwind arbitrary child selectors on the wrapper `div` — not a custom CSS class. Example:
```tsx
<div className="[&_h2]:font-bold [&_pre]:bg-[#1A1816] [&_pre>code]:text-[#F5F3F2] ...">
```

**Scroll animations:** `AnimateIn` component (IntersectionObserver, `rootMargin: "0px 0px 150px 0px"`) is for homepage grid where items enter below the fold. For full-page lists (e.g. `/blog`), use CSS stagger with `anim-in` class + `animationDelay` inline style directly — avoids invisible items in full-page captures.

**`anim-in` / `anim-ready`** keyframes are defined in `globals.css` using the `sym-enter` animation (Symmetry AI easing `cubic-bezier(0.16, 1, 0.3, 1)`, 1050ms).

**Images:** `next/image` with `fill` for cover images. Unsplash is whitelisted in `next.config.ts`. Add other remote hostnames there before using them.

**Fonts:** `IBM_Plex_Sans_Thai_Looped` as `--font-thai` (primary, Thai subset), Geist as `--font-geist-sans` (Latin fallback). Both wired into `--font-sans` in `globals.css`. Do not use Unicode symbol characters (e.g. `◑`, `☀`) in UI — they fall back to system font and render incorrectly. Use `lucide-react` SVG icons instead.

### Admin area (frontend-only mock)

Lives under `app/admin/*`. It stands in for PLAN.md's planned backend — all state is client-side until FastAPI exists.

- **Auth gate:** `middleware.ts` guards `/admin/*` (except `/admin/login`) and redirects to login with `?from=<path>` when the `admin_token` cookie is missing.
- **Mock auth:** `lib/admin-auth.ts` — `login()` checks demo creds `admin` / `chevfy2026` and sets a *readable* cookie + localStorage flag. This is a stand-in: per PLAN.md the real flow is **Supabase Auth** (`@supabase/ssr`, `signInWithPassword`), with `/admin` gated by an `ADMIN_EMAIL` allowlist and a server-side `getUser()` check as the true boundary (middleware = UX redirect only). Note Next 16.4.6 deprecates the `middleware` filename in favor of `proxy` — address that rename during the auth pass.
- **CRUD store:** `lib/admin-store.ts` exposes `useAdminPosts`, `createPost`, `updatePost`, `deletePost`, `togglePublish`, `slugify`, backed by localStorage and seeded from `MOCK_POSTS`. It uses `useSyncExternalStore` with **lazy hydrate-on-subscribe** — the initial snapshot is the seed on both server and client, and localStorage is read on first subscribe (after mount), so SSR and first client render match (respects the no-`setState`-in-`useEffect` rule). `slugify` keeps `\p{L}\p{M}\p{N}` — the `\p{M}` (combining marks) is required so Thai vowels/tone marks survive (dropping it turns `สวัสดี` into `สวสด`).
- **Content pipeline:** the editor authors **Markdown**. The store keeps both `markdown` (source of truth) and `content` (HTML derived via `lib/markdown.ts` → `marked`). The public render path (`prose-blog` + `dangerouslySetInnerHTML`) is unchanged — it consumes the derived HTML. `marked` passes raw HTML through, so the HTML-authored seed posts round-trip losslessly.
- **Suspense requirement:** client pages that read `useParams`/`useSearchParams` must be wrapped in `<Suspense>` (App Router constraint) — see `app/admin/posts/[id]/edit/page.tsx` and `app/admin/login/page.tsx`.

### Testing

- **Unit (Vitest + happy-dom):** `tests/unit/`, config `vitest.config.ts`. Aliases `@` to the project root; `tests/setup.ts` polyfills `localStorage` (works around a vitest 2 / happy-dom version mismatch where `window.localStorage` is missing `clear`). Store tests call `vi.resetModules()` + dynamic `import()` per test to isolate the module-level store state.
- **E2E (Playwright + Chromium):** `tests/e2e/`, config `playwright.config.ts`. `webServer` auto-starts `npm run dev`. Each test gets a fresh browser context, so the store re-seeds from `MOCK_POSTS` — the seeded 9 posts (ids `"1"`–`"9"`) are the deterministic baseline. Bug fixes should follow the Prove-It pattern (failing test first); this is how the `slugify` and client-nav bugs were caught.

**Commits:** No `Co-Authored-By: Claude` lines ever. Commits appear under ChevFy name only. A project `git` skill (`.claude/skills/git`) encodes this + the Conventional-Commit style.

## Backend (foundation built; routes pending)

The API is Next.js **route handlers** under `app/api/*` deployed on Cloudflare Workers — no separate service. `PLAN.md` holds the full endpoint contract, data model, and validation rules (carried over from the deleted `backend/SPEC.md`; see git history).

**Built so far:**
- `lib/db/schema.ts` — Drizzle `pgTable` defs: `post_status` enum, `posts` / `tags` / `post_tags`, constraints (`ck_posts_status_published_at`, unique slug, cascade FKs) + indexes. **No `admin` table** — Supabase Auth owns users.
- `lib/db/client.ts` — lazy `postgres-js` client with **`prepare: false`** (required for the Supabase Supavisor transaction-mode pooler, `DATABASE_URL`, port 6543), wrapped by Drizzle. `drizzle.config.ts` uses **`DIRECT_URL`** (port 5432) for DDL — the pooler can't run migrations.
- `wrangler.jsonc` — `nodejs_compat`, `BLOG_R2` (R2) + KV (OpenNext ISR incremental cache) bindings, `vars` (`ADMIN_EMAIL`, `CF_R2_PUBLIC_URL`, `MAX_UPLOAD_BYTES`), weekly cron (keeps the free Supabase tier warm). `open-next.config.ts` wires the KV cache; `next.config.ts` appends `initOpenNextCloudflareForDev()`.
- `app/api/health/route.ts` — reports DB reachability without throwing when unconfigured.
- `drizzle/` — the generated initial migration.

**Not yet built (routes pass):** Supabase Auth gate, public `/api/posts*` + `/api/tags*`, admin `/api/admin/posts*` (CRUD + publish/unpublish, atomic `post_tags` replace via `sql.begin()`, `revalidatePath` on write), `/api/admin/upload` → R2 (magic-byte validation), and rewiring the frontend mock stores to the API.

**Invariants (enforce in handlers):** `content_html` is always server-derived from `content_markdown` (client HTML ignored); drafts never appear on public routes; Thai-safe `slugify` keeps `\p{M}`; all data access is server-side only (**no RLS**, no client-side `supabase-js` data queries).

**Before deploy:** real Supabase project + env (now placeholders), a real KV namespace id in `wrangler.jsonc`, run migration, create the one admin user, disable public signups.

## Agents

`.claude/agents/` holds the frontend pipeline (`requirement-analyst`, `ux-ui-designer`, `frontend-programmer`, `debugger`, `qa-tester`, `reviewer`) and the backend pipeline (`backend-requirement-analyst`, `api-designer`, `backend-developer`, `backend-debugger`, `backend-qa`, `backend-reviewer`). Each is wired to its workflow skills and this project's constraints; `ux-ui-designer` also uses the awwwards MCP. Newly added agent files register as spawnable types only after a Claude Code restart.
