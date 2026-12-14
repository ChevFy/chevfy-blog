# Design Brief — "Share as Story" (แชร์เป็น Story)

Feature: reader-facing button on `/blog/[slug]` that renders a 1080×1920 PNG story
card from the post's own fields and shares it via the OS share sheet (mobile) or
downloads it (desktop). One template, auto-composed. Scope is **locked** — this
brief is implementation guidance only, for frontend-programmer.

Hand-off target: `frontend-programmer`. This document does not contain app code.

---

## 0. Evidence basis

- **Design system** — `DESIGN.md` (getsymmetry.com, captured 2026-12-02) and
  `app/globals.css` `@theme inline` / `:root` tokens. Palette, easing, and font
  wiring below are quoted from those files, not invented.
- **Awwwards MCP** — queried for story-card / share-poster references
  (`search_sites`: "instagram story share card", "editorial vertical poster",
  "share generate download poster"). The corpus returned **no strong match**
  (closest tags: `typography`, `big-background-images`, `microinteractions`;
  loose hits `share`, `*-microsite`). **Decision:** the card is a fixed brand
  artifact, not a themed web surface, so its layout is driven by the Instagram
  Story spec + chevfy tokens rather than a foreign reference. The BUTTON and
  TOAST reuse the project's own established motion DNA (`--ease-sym`
  `cubic-bezier(0.16,1,0.3,1)`, ~1050ms entrance) — this is the single primary
  easing used on ~98% of the reference system (DESIGN.md, Motion System).
- **Existing patterns reused** — icon set `lucide-react` (`PostEditor.tsx`
  imports `Upload`, `X`); `role="alert"` for error text (`PostEditor.tsx:312`);
  post-header meta row structure (`app/blog/[slug]/page.tsx:94-114`).
- **Post fields available** (`lib/api/types.ts` `PostDetail`): `title`,
  `coverImage` (`cover_image`, nullable), `tags: Tag[]`, `publishedAt`,
  `readingTime`, `excerpt`, `slug`. The card uses `title`, `coverImage`,
  `tags[0]` only.

---

## 1. The card — fixed canvas (1080 × 1920)

**The card is NOT theme-dependent.** It is one fixed brand design in both light
and dark app mode. Build it with hard-coded hex, not CSS variables, because
`html-to-image` serializes computed styles and we want zero ambiguity.

Brand hex (from `globals.css` `--sym-*`):
`--sym-sand #F5F3F2`, `--sym-white #FFFFFF`, `--sym-dark #2E2926`.

### 1.1 Canvas & safe area

| Property | Value |
|---|---|
| Canvas | 1080 × 1920 px, `position: relative`, `overflow: hidden` |
| IG safe-area top inset | 250 px (status bar / avatar / close button live here) |
| IG safe-area bottom inset | 250 px (reply bar / share CTA live here) |
| Usable vertical band | y = 250 → 1670 (1420 px tall) |
| Horizontal content margin | 96 px left & right (content width 888 px) |

**Rule:** every critical element (title, tag chip, footer wordmark) must sit
fully inside y ∈ [250, 1670]. The cover image may bleed to the edges; it is
decorative, not critical.

### 1.2 Variant A — WITH cover image (default)

Layer stack, bottom → top:

1. **Cover image** — `position:absolute; inset:0 0 auto 0; width:1080; height:1114`
   (top ~58% of canvas), `object-fit:cover; object-position:center`.
   Served as a data URL (see §5.2), never a remote `<img src>`.
2. **Scrim gradient** — a full-canvas overlay that fades the dark-brown up over
   the lower region so the title reads on any cover:
   - `position:absolute; inset:0`
   - `background: linear-gradient(to top,
       #2E2926 0%,
       #2E2926 42%,
       rgba(46,41,38,0.92) 55%,
       rgba(46,41,38,0.55) 66%,
       rgba(46,41,38,0.0) 78%)`
   - Reads as: solid dark-brown behind the entire content block, feathering to
     transparent before it reaches the cover's focal top third. 0% = canvas
     bottom (y 1920), 78% = y ≈ 420.
3. **Content block** — the tag chip, title, footer. Absolutely positioned (see
   below). All text in `--font-thai` stack; color warm-sand `#F5F3F2`.

Content block positions (absolute, from canvas top-left):

| Element | Position | Spec |
|---|---|---|
| Tag chip | top: 1140, left: 96 | see §1.4 |
| Title block | top: 1232, left: 96, width: 888 | see §1.3 |
| Footer | bottom: 250 (i.e. top ≈ 1590), left: 96 | see §1.5 |

The title's 4-line max (632 px, see §1.3) runs 1232 → ≤1864, but it is clamped
so the realistic bottom of a 4-line title is ~1536, leaving clearance above the
footer at 1590. Title and footer never collide because title is clamped and
footer is pinned to the bottom safe edge.

### 1.3 Title block

| Property | Value |
|---|---|
| Font family | `var(--font-thai)` → IBM Plex Sans Thai Looped (Latin fallback Geist) |
| Font size | **68 px FIXED** (no auto-shrink — locked) |
| Font weight | 700 |
| Line height | 1.28 (≈ 87 px per line) |
| Letter spacing | 0 (Thai; do not tighten — tight tracking breaks Thai mark stacking) |
| Color | `#F5F3F2` |
| Max lines | **4**, then ellipsis |
| Width | 888 px |

Clamp with the standard 4-line pattern:
`display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:4; overflow:hidden`.
4 lines × 87 px ≈ 348 px → title block max height ~632 px (reserve this; do not
let it push the footer).

> Thai note: `line-clamp` ellipsis on Thai is acceptable here. Do **not** apply
> `word-break:break-all` — Thai has no spaces and the browser's line-breaker must
> handle wrapping. Leave `word-break:normal; overflow-wrap:normal`.

### 1.4 Tag chip (first tag only)

Render only `tags[0]`. If `tags` is empty, omit the chip and shift the title
block up to top: 1180 (close the 92 px gap).

| Property | Value |
|---|---|
| Shape | pill, `border-radius: 9999px` |
| Padding | 14 px 32 px |
| Border | `1.5px solid rgba(245,243,242,0.45)` |
| Background | `rgba(245,243,242,0.08)` |
| Text | tag name, `--font-thai`, 28 px, weight 500, color `#F5F3F2` |
| Letter spacing | 0 |

Mirrors the careers-page tag pill (DESIGN.md: "border 1px solid, pill shape,
tiny text") adapted to the dark card with inverted (sand-on-dark) treatment.

### 1.5 Footer wordmark (NO logo asset)

Text wordmark only — there is no logo file.

| Element | Spec |
|---|---|
| Primary | "ChevFy" — `--font-thai`, 40 px, weight 700, color `#F5F3F2`, letter-spacing 0.5px |
| Divider | a 1px × 28px vertical rule `rgba(245,243,242,0.3)`, 20px horizontal margins; OR drop and stack if you prefer — rule preferred |
| Secondary | "chevfy.com" — 30 px, weight 400, color `rgba(245,243,242,0.7)` |
| Layout | single horizontal row, `display:flex; align-items:center; gap:20px` |

### 1.6 Variant B — NO cover image (fallback)

Triggered when `post.coverImage` is null/empty.

| Layer | Spec |
|---|---|
| Background | solid `#F5F3F2` (full canvas, no image, no scrim) |
| Tag chip | same geometry as §1.4 but **inverted**: border `1.5px solid rgba(46,41,38,0.25)`, bg `rgba(46,41,38,0.05)`, text `#2E2926` |
| Title | §1.3 geometry, color `#2E2926` (dark-brown on sand), 68px fixed, 4-line clamp |
| Footer | §1.5 geometry; "ChevFy" `#2E2926`, divider `rgba(46,41,38,0.25)`, "chevfy.com" `rgba(46,41,38,0.6)` |
| Vertical layout | because there's no cover, center the content block vertically within the safe band: tag at top 620, title at top 712, footer pinned bottom 250 (unchanged) |

This keeps the fallback on-brand (warm-sand field + dark-brown editorial type —
the exact hero rhythm of the reference system, DESIGN.md §Color Palette).

---

## 2. Share button (on the post page)

### 2.1 Placement

Insert into the post header meta row at `app/blog/[slug]/page.tsx` lines 110-114
(the `time · reading-time` flex row). Append the button to the **right end** of
that row, pushed with `ml-auto` (or wrap the existing text in a left group and
the button in a right group with `justify-between`). It is a **client component**
(`"use client"`) that receives the post's `title`, `coverImage`, `tags`,
`slug` as props from the server page.

Keep it in the meta row (not floating) so it inherits the row's responsive
behavior and sits "near date/tags" per spec.

### 2.2 Anatomy

- `lucide-react` icon `Share2` (16 px, `strokeWidth={1.75}`), then label
  "แชร์เป็น Story". No Unicode symbol glyphs (project rule).
- `<button type="button">`, pill shape, `rounded-full`.

### 2.3 Light + dark (the BUTTON follows app theme)

Base (idle):

| | Light | Dark |
|---|---|---|
| Text + icon | `#2E2926` @ 70% → `text-[#2E2926]/70` | `#F5F3F2` @ 70% → `dark:text-[#F5F3F2]/70` |
| Border | `border border-[#2E2926]/15` | `dark:border-[#F5F3F2]/15` |
| Background | transparent | transparent |
| Padding / type | `px-3.5 py-1.5 text-xs font-medium gap-1.5` | same |

This matches the existing tag-link chips in the same header
(`page.tsx:99`: `border-[#2E2926]/12 … dark:border-[#F5F3F2]/12`) — the button is
one size up (text-xs vs 11px) to read as an action, not a tag.

### 2.4 Interaction states

| State | Visual | Behavior / a11y |
|---|---|---|
| **idle** | base (§2.3) | `aria-label="แชร์บทความนี้เป็น Story"` |
| **hover** | border → `/40`, text → full `#2E2926` / `#F5F3F2`; `transition-colors duration-200` | pointer only; see hover census note |
| **focus-visible** | `outline-2 outline-offset-2 outline-[#2E2926] dark:outline-[#F5F3F2]` (use `focus-visible:` so mouse clicks don't ring) | keyboard reachable in normal tab order |
| **active** | `scale-[0.97]` via `active:scale-[0.97] transition-transform` | — |
| **working** (rendering PNG) | icon swaps to `Loader2` with `animate-spin` (respects reduced-motion, see §4); label → "กำลังสร้าง…"; `opacity-80`; `pointer-events-none` | `aria-busy="true"`, `disabled` attribute set so re-click is blocked |
| **success (mobile)** | returns to idle after the share sheet resolves/cancels | no toast on mobile — the OS sheet is the feedback |
| **success (desktop)** | returns to idle; fire the toast (§3) | — |
| **error** | returns to idle; icon briefly `AlertCircle` for ~1.5s then back to `Share2`; show inline toast variant (§3 error) | `role="alert"` on the message (matches `PostEditor.tsx:312`) |
| **disabled** | only used transiently = the working state; never a permanently disabled resting state | — |

Minimum tap target: the button must be ≥ 44×44 px effective (WCAG 2.2 AA 2.5.8).
`py-1.5` + `text-xs` ≈ 30 px tall → add `min-h-[44px]` (or vertical hit-area
padding) on touch; acceptable to keep the visual pill smaller with an invisible
expanded hit area. Width is naturally > 44 px from the label.

### 2.5 Entrance

The button is part of the already-rendered header; **no separate entrance
animation**. Do not wrap it in `AnimateIn` — the post header is above the fold
and static. (Per CLAUDE.md: `AnimateIn` is for below-the-fold grids.)

---

## 3. Desktop toast

Shown only on the **desktop/download** path, after the PNG is saved.

| Property | Value |
|---|---|
| Message | "บันทึกรูปแล้ว — อัปโหลดขึ้น Story ได้เลย" |
| Trigger | file download resolved |
| Dismiss | auto after **4000 ms**; also dismissible by click/Esc |
| Position | fixed, bottom-center: `fixed bottom-6 left-1/2 -translate-x-1/2 z-50` |

Appearance (follows app theme — the toast is UI, not brand card):

| | Light | Dark |
|---|---|---|
| Background | `#2E2926` | `#F5F3F2` |
| Text | `#F5F3F2` | `#2E2926` |
| Icon | `lucide-react` `CheckCircle2` 16px, success tint = text color | same |
| Shape | `rounded-full px-5 py-2.5 text-sm shadow-lg` | same |

Entrance motion: slide-up + fade using the project easing —
`animation: sym-enter 1050ms cubic-bezier(0.16,1,0.3,1)` is too slow for a toast;
use the **fast** variant: translateY(16px)→0 + opacity 0→1 over **400 ms**
(`--dur-fast` is 600ms; 400 reads snappier for a transient) with
`--ease-sym`. Exit: fade+translateY(8px) over 250 ms.

Error toast variant (used by §2.4 error): same geometry, background
`#B4443A`-free — reuse the project's red (`text-red-500` family is used in
`PostEditor.tsx`); set bg to a readable red `#9B2C2C` with `#F5F3F2` text and
`AlertCircle` icon, message "สร้างรูปไม่สำเร็จ ลองใหม่อีกครั้ง". `role="alert"`.

Accessibility: wrap the toast region in `aria-live="polite"` (success) /
`role="alert"` (error) so screen readers announce it. Do not steal focus.

A single toast at a time; a new render dismisses the previous.

---

## 4. Motion & reduced-motion

- **Primary easing everywhere:** `cubic-bezier(0.16,1,0.3,1)` (`--ease-sym`) —
  the system's single dominant curve (DESIGN.md Motion System, 98 uses).
- Spinner (`Loader2 animate-spin`), active `scale`, and toast slide:
  all gated by `prefers-reduced-motion`.
  - Reduced-motion: **no spinner rotation** (show a static `Loader2` or the
    label "กำลังสร้าง…" alone), **no scale**, toast **fades only** (no
    translate), and the error-icon flip is instant (no transition).
  - Honor via Tailwind `motion-reduce:` variants and/or the CSS media query, the
    same way the rest of the UI does.

---

## 5. html-to-image capture constraints (critical for frontend-programmer)

These determine whether the PNG is correct, so they are part of the design
contract, not an afterthought.

### 5.1 Off-screen render node
- Build the 1080×1920 card as a real DOM node mounted off-screen:
  `position:fixed; left:-99999px; top:0; width:1080px; height:1920px;
  pointer-events:none`. Do **not** use `display:none` or `visibility:hidden`
  (html-to-image can't measure/paint a hidden node) and do **not** use CSS
  `transform: scale()` to shrink a preview — capture at true 1080×1920 then let
  the lib output full res (`pixelRatio: 1`, width/height 1080/1920).

### 5.2 Fonts must be ready before capture
- The card depends on IBM Plex Sans Thai Looped for correct Thai shaping.
  Before calling `toPng`, **`await document.fonts.ready`** AND explicitly ensure
  the Thai face at 700 weight 68px is loaded (`document.fonts.load('700 68px
  "<thai-family>"')`) — otherwise the first capture renders in the fallback and
  Thai marks misstack. The webfont is already loaded on the page via `next/font`
  (`--font-thai`), so this is a readiness gate, not a new font load.
- html-to-image inlines fonts by reading stylesheets; `next/font` self-hosts the
  files same-origin, so inlining works without CORS issues.

### 5.3 Cover image must be CORS-clean / inlined
- The cover is a remote URL (Unsplash or R2). A tainted canvas will make `toPng`
  throw. **Fetch the cover as a blob and convert to a data URL**, set that as the
  card image `src`, and `await` its `onload` before capture. Do not rely on
  `crossOrigin` alone. If the fetch fails → fall back to **Variant B** (no-cover
  card) rather than erroring the whole flow.

### 5.4 No un-serializable CSS
- Avoid `backdrop-filter`, CSS `filter`, external `mask`/`clip-path` refs,
  `box-shadow` on the captured card (html-to-image support is unreliable) — the
  card spec above intentionally uses only solid fills, a linear-gradient, border,
  and `-webkit-line-clamp`, all of which serialize cleanly.
- The scrim is a plain `linear-gradient` background (serializes fine). The
  line-clamp uses `-webkit-box` which html-to-image preserves.
- Use px units throughout the card (not rem/vw) so output is resolution-stable
  regardless of the host page's root font size.

### 5.5 Library load & share flow
- Dynamically `import('html-to-image')` **on click** (keeps it out of the main
  bundle). Set `working` state before the import resolves.
- Platform branch:
  - **Mobile / share-capable:** if `navigator.canShare?.({ files: [file] })`,
    build a `File` from the PNG blob and call `navigator.share({ files, title })`.
    No toast.
  - **Desktop / no file-share:** trigger a download (`<a download>` with object
    URL; revoke after). Filename `chevfy-<slug>-story.png`. Then show the §3
    toast.
- Wrap in try/catch; a user-cancelled share (`AbortError`) is **not** an error —
  silently return to idle. Any real failure → error state + error toast (§3).

---

## 6. Accessibility summary (WCAG 2.2 AA)

- **Contrast:**
  - Card title sand `#F5F3F2` on solid dark-brown `#2E2926` ≈ **12.3:1** (AAA).
    The scrim guarantees the title always sits over ≥ 92% opaque dark-brown, so
    the cover image never degrades contrast below AA.
  - Fallback title dark-brown on sand ≈ **12.3:1** (AAA).
  - Button idle text at 70% opacity on the page bg still clears 4.5:1 in both
    themes (same treatment as existing header tag links); hover/focus go to 100%.
  - Toast: sand-on-brown / brown-on-sand ≈ 12.3:1.
- **Focus order:** button is a native `<button>` in DOM order within the header —
  reachable after the tags/title, before the body. `focus-visible` ring in both
  themes.
- **Target size:** ≥ 44×44 px effective hit area (§2.4).
- **Live regions:** success `aria-live="polite"`, error `role="alert"`.
- **Reduced motion:** §4 — spinner, scale, toast-translate all removed.
- **Labels:** `aria-label` on the button; `aria-busy` during render; the card
  itself is off-screen and `aria-hidden="true"` (it's a render target, not
  content — exclude it from the a11y tree and from tab order).
- **No color-only signaling:** working/error states also change the label text
  and icon, not just color.

---

## 7. Build checklist (for frontend-programmer)

1. New client component (e.g. `components/ShareStoryButton.tsx`) + a `StoryCard`
   render-node sub-component (the 1080×1920 markup, px-styled, hard-coded hex).
2. Wire it into the meta row of `app/blog/[slug]/page.tsx` (pass `title`,
   `coverImage`, `tags`, `slug`; mark the server page unchanged otherwise).
3. Dynamic `import('html-to-image')` on click; `document.fonts.ready` +
   explicit Thai-weight load; cover → data URL with Variant-B fallback.
4. Capture at true 1080×1920; branch share vs download; toast on desktop.
5. States per §2.4; toast per §3; reduced-motion per §4.
6. Verify: `npm run lint` (zero warnings), `npm run build`, and a manual mobile
   (share sheet) + desktop (download + toast) pass. Confirm Thai title shaping in
   the PNG (no misstacked vowels/tone marks) and 4-line clamp with ellipsis.

No new palette, no new easing, no logo asset, no Unicode glyphs.
