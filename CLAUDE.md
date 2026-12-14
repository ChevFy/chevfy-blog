# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Personal Thai-language blog. Frontend only for now — backend (FastAPI + PostgreSQL + Cloudflare R2) is planned but not yet built. See `PLAN.md` for the full architecture spec and `DESIGN.md` for the visual design system (derived from getsymmetry.com analysis).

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

**Mock data:** All post data lives in `lib/mock-posts.ts`. `MOCK_POSTS` (type `Post[]`) is used by the home and blog list pages. `POST_DETAILS` (type `Record<string, PostDetail>`) holds full HTML content for individual post pages. When the FastAPI backend is ready, replace these with `fetch()` calls to `NEXT_PUBLIC_API_URL`.

Public pages (home, `/blog`, `/blog/[slug]`) read `MOCK_POSTS`/`POST_DETAILS` **directly** and are static SSR. The admin area reads a **separate** localStorage store (`lib/admin-store.ts`) that is seeded from the same mock data. The two are not linked yet — **admin edits do not appear on public pages** until the FastAPI backend becomes the shared source for both.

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
- **Mock auth:** `lib/admin-auth.ts` — `login()` checks demo creds `admin` / `chevfy2026` and sets a *readable* cookie + localStorage flag. This fakes PLAN.md's httpOnly JWT flow; swap `login()` for `fetch('/auth/login')` and keep `middleware.ts` as-is when the backend lands.
- **CRUD store:** `lib/admin-store.ts` exposes `useAdminPosts`, `createPost`, `updatePost`, `deletePost`, `togglePublish`, `slugify`, backed by localStorage and seeded from `MOCK_POSTS`. It uses `useSyncExternalStore` with **lazy hydrate-on-subscribe** — the initial snapshot is the seed on both server and client, and localStorage is read on first subscribe (after mount), so SSR and first client render match (respects the no-`setState`-in-`useEffect` rule). `slugify` keeps `\p{L}\p{M}\p{N}` — the `\p{M}` (combining marks) is required so Thai vowels/tone marks survive (dropping it turns `สวัสดี` into `สวสด`).
- **Content pipeline:** the editor authors **Markdown**. The store keeps both `markdown` (source of truth) and `content` (HTML derived via `lib/markdown.ts` → `marked`). The public render path (`prose-blog` + `dangerouslySetInnerHTML`) is unchanged — it consumes the derived HTML. `marked` passes raw HTML through, so the HTML-authored seed posts round-trip losslessly.
- **Suspense requirement:** client pages that read `useParams`/`useSearchParams` must be wrapped in `<Suspense>` (App Router constraint) — see `app/admin/posts/[id]/edit/page.tsx` and `app/admin/login/page.tsx`.

### Testing

- **Unit (Vitest + happy-dom):** `tests/unit/`, config `vitest.config.ts`. Aliases `@` to the project root; `tests/setup.ts` polyfills `localStorage` (works around a vitest 2 / happy-dom version mismatch where `window.localStorage` is missing `clear`). Store tests call `vi.resetModules()` + dynamic `import()` per test to isolate the module-level store state.
- **E2E (Playwright + Chromium):** `tests/e2e/`, config `playwright.config.ts`. `webServer` auto-starts `npm run dev`. Each test gets a fresh browser context, so the store re-seeds from `MOCK_POSTS` — the seeded 9 posts (ids `"1"`–`"9"`) are the deterministic baseline. Bug fixes should follow the Prove-It pattern (failing test first); this is how the `slugify` and client-nav bugs were caught.

**Commits:** No `Co-Authored-By: Claude` lines ever. Commits appear under ChevFy name only.

## Planned Backend (not yet built)

FastAPI on homelab, exposed via Cloudflare Tunnel. When connecting:
- Base URL from `NEXT_PUBLIC_API_URL` env var
- Public endpoints: `GET /posts`, `GET /posts/{slug}`
- Admin endpoints require httpOnly JWT cookie from `POST /auth/login`
- Images stored on Cloudflare R2, uploaded via `POST /admin/upload`
- See `PLAN.md` for full API spec and DB schema
