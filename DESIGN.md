# DESIGN.md — Reference: getsymmetry.com

> Analyzed 2026-12-02 via awwwards MCP. Source: https://www.getsymmetry.com/

---

## Tech Stack

| Layer | Technology | Confidence |
|---|---|---|
| Framework | Next.js (App Router) | High |
| UI | React 18/19 | High |
| Animation | **Framer Motion** | High (vendor chunk confirmed) |
| CSS | **CSS Modules** | High (class names: `Component_class__hash`) |
| Deployment | Vercel | High (vercel.live script) |
| CSS Framework | None (custom) | High |
| 3D / WebGL | None | Confirmed absent |
| GSAP | None | Confirmed absent |
| Lottie | None | Confirmed absent |
| Tailwind | None | Confirmed absent |

**Bundle**: 32 chunks, ~804 KB total. Framer Motion lives in `2150-bfe0daf466de1dea.js` (~132KB). External peer dep: `@emotion/is-prop-valid`.

---

## Color Palette

| Token | Hex | RGB | Usage |
|---|---|---|---|
| `--warm-sand` | `#F5F3F2` | `rgb(245, 243, 242)` | Hero bg, card sections bg |
| `--white` | `#FFFFFF` | `rgb(255, 255, 255)` | Body / feature sections bg |
| `--dark-brown` | `#2E2926` | `rgb(46, 41, 38)` | Security panel bg, nav scrim base |
| `--scrim` | `rgba(46,41,38,0.18)` | — | Mobile nav overlay |

Design language: **warm neutral** — not cool gray, not stark white. Cream-adjacent off-whites alternate with pure white to create section rhythm without hard borders.

---

## Page Structure (Desktop — 10,483px)

| # | Section | CSS Module | BG | Height |
|---|---|---|---|---|
| 0 | **Hero** | `.Hero_surface__d1G7e` | `#F5F3F2` | 928px |
| 1 | Spacer | — | `#FFFFFF` | 240px |
| 2 | **Meet Sym** | `.MeetSym_card__PTiwb` | `#F5F3F2` | 360px |
| 3–8 | **Feature Scenes** (Scenes, Deck tasks) | `.Scenes_panel`, `.Deck_stage` | `#FFFFFF` | ~3,500px |
| 9 | **Integrations** | `.Integrations_card__KFBCW` | `#F5F3F2` | 584px |
| 10 | **Social Proof / Testimonials** | — | `#FFFFFF` | 1,200px |
| 11 | **Multiplayer** | `.Multiplayer_card__E44r4` | `#F5F3F2` | 512px |
| 12 | Spacer | — | `#FFFFFF` | 120px |
| 13 | **Security** | `.Security_panel__mGp5Z` | `#2E2926` | 800px |
| 14 | **CTA + Footer** | `.FinalCTA_root`, `.Footer_root` | `#FFFFFF` | 1,227px |

**Rhythm**: warm-sand card → white feature → warm-sand card → white → dark. Never two dark sections back-to-back.

---

## Component Architecture (CSS Modules)

```
Hero
  Hero_root
  Hero_surface        ← warm-sand wrapper
  Hero_shapes         ← decorative shape layer
  Hero_shapesZoom     ← zoom animation target

Deck (hero task UI)
  Deck_stage          ← 3-column card grid
  Deck_frame          ← individual card frame
  Deck_task           ← task item
  Deck_actions        ← action pill row
  Deck_action / Deck_label

MeetSym
  MeetSym_card

Scenes (feature walkthroughs)
  Scenes_panel
  Scenes_head / Scenes_headText
  Scenes_turn / Scenes_turnTo / Scenes_status

Integrations
  Integrations_card

Multiplayer
  Multiplayer_card
  Multiplayer_view
  Multiplayer_plane   ← overflow canvas; clips at mobile

Security
  Security_panel

Nav
  Nav_scrim           ← mobile backdrop

FinalCTA
  FinalCTA_root
  FinalCTA_sentinel   ← scroll anchor / sticky trigger

Footer
  Footer_root
  Footer_strip
  Footer_letters      ← large typographic strip
  Footer_column / Footer_list / Footer_link

Band
  Band_band           ← layout wrapper for sections
```

---

## Motion System

### Engine
- **Framer Motion** for interactive/JS-driven animations
- **CSS Keyframes** (181 animations on page load) for entrance choreography
- **Zero** GSAP, ScrollTrigger, scrub, or native scroll timelines

### Easing Vocabulary

| Curve | Uses | Character |
|---|---|---|
| `cubic-bezier(0.16, 1, 0.3, 1)` | **98** | Fast decel — spring-like, overshoots slightly |
| `cubic-bezier(0.22, 1, 0.36, 1)` | 2 | Slightly softer version |
| `cubic-bezier(0.45, 0, 0.2, 1)` | 1 | Ease-in-out for special cases |

**Primary easing** is `cubic-bezier(0.16, 1, 0.3, 1)` on nearly everything — slow-out, quick start, feels alive.

### Duration Distribution

| Percentile | Duration |
|---|---|
| p25 | 1050ms |
| **median** | **1200ms** |
| p75 | 3600ms |

Animations are **slow and deliberate** — not snappy micro-interactions. The longest (3600ms) are likely looping ambient motions.

### Stagger Choreography (13 groups)

Most common stagger delta: **80ms** between siblings. Used for:
- Deck task cards entering (16+ siblings, 80ms delta)
- Integration logos (11+ items, 80ms delta)
- SVG path draws (13+ paths, 80ms delta)
- Some sequence delays up to **2200–2260ms** for multi-beat narrative timing

### Trigger Pattern
No GSAP ScrollTrigger detected → entrance animations driven by **Intersection Observer** (class-toggle or Framer Motion `whileInView`).

---

## Responsive Behavior

| Breakpoint | Key Changes |
|---|---|
| Desktop (1440px) | Full 3-column Deck, full Multiplayer_plane |
| Mobile (390px) | Nav scrim added; Hero/Deck overflows clipped; Multiplayer_plane clips 130px; footer strip clips 14px; small-text warnings in Scenes/Deck labels |

Mobile issues noted (not blocking):
- `Deck_label` text renders at 0px font-size on mobile (hidden by design or CSS animation not yet played)
- `Scenes_status` at 11px (below 12px min)
- Footer links 17px tap target (below 24px recommended)
- `FinalCTA_sentinel` overflows 1050px on mobile (intentional full-bleed)

---

## Hero Animation Detail

The Hero uses a **`Deck_stage`** — a floating card grid with multiple layers (`l1`, `l2`, `l3`, `l4` left; `m1`, `m2` middle; `r1`, `r2`, `r3`, `r4` right), each with 0/1/2 state variants (`-0.svg`, `-1.svg`, `-2.svg`). Cards cycle through states to simulate live AI task work.

```
art/hero/
  l1-0.svg, l1-1.svg, l1-2.svg
  l2-0.svg, l2-1.svg
  ...
  r4-0.svg, r4-1.svg
art/hero-cards/   ← card-view variants
art/every-task/logos/outlook.webp  ← integration logos
```

Hero shapes (`Hero_shapes` / `Hero_shapesZoom`) are decorative geometric forms that zoom/fade on entry.

---

## Visual Design Language

- **No hard borders** between sections — alternating warm-sand and white creates depth
- **Card-based UI demos** as hero artwork (not screenshots, not 3D — live SVG composites)
- **Typography**: large editorial headings, tight letter-spacing, warm brown on light
- **Dark section** (Security) uses `#2E2926` — warm brown-black, not cold dark gray
- **Footer** has large typographic letter strip (`Footer_letters`) — oversized decorative type
- **Integrations** section: logo grid (webp format, delayed stagger)
- **Multiplayer** section: plane/canvas metaphor showing parallel agent threads

---

## /careers Page

**Structure** (3,207px):
| Band | CSS Module | BG | Height |
|---|---|---|---|
| Intro hero | `.Careers_intro__LVWOA` | `#F5F3F2` (warm sand) | 648px |
| Open roles + Why Join + CTA + Footer | — | `#FFFFFF` | 2,559px |

**Visual breakdown** (from screenshot):
- **Tag pill**: small rounded pill "Careers" label above heading — `border: 1px solid #2E2926`, pill shape, tiny text
- **Headline**: large editorial — "We're building the future of context-aware AI." — same typeface, tight leading
- **Subheading**: single line, muted — "Join us to redefine how humans and AI collaborate."
- **CTA button**: dark rounded pill — `bg: #2E2926`, white text — "See open roles"
- **Job list**: borderless rows, role title bold + meta tags (Engineering · Seattle HQ · Full time · On-site) in muted smaller text; external link arrow `↗` on right
- **Why Join cards**: 2×2 grid, soft pastel backgrounds — sky blue, pale yellow, pale green, pale blue-gray; each has colored dot icon + bold title + body text
- **CTA section**: centered — "Let the work find itself." heading + subheading + teal/blue pill button
- **Decorative shapes**: bottom-left green semicircle, bottom-right yellow semicircle — matching homepage hero shapes

**Motion** (careers page):
- 34 CSS keyframe animations (vs 181 on home — simpler page)
- 1 stagger group: footer links at **60ms** delta (vs 80ms on home)
- Same easing vocabulary as home
- No GSAP, no scroll scrub

**Nav** (confirmed from screenshot):
- Logo: Symmetry mark (colorful 4-square icon) + "Symmetry" wordmark
- Left items: `Product` | `Integrations` | `Security` (homepage anchor links)
- Right items: `Book a demo` (ghost/outline pill) | `Get early access` (dark pill, primary CTA)

**Footer** (confirmed from screenshot):
- 3 columns: **Company** (Careers, Contact) | **Trust** (Privacy) | **Social**
- Large typographic "Symmetry" letters strip below
- Copyright: "Symmetry AI, Inc. ©2026"

---

## Key Design Decisions to Replicate

1. **CSS Modules** naming: `ComponentName_className__hash` — use CSS Modules, not Tailwind
2. **Framer Motion `whileInView`** for scroll entrances, not GSAP
3. **80ms stagger** as default sibling delay
4. **`cubic-bezier(0.16, 1, 0.3, 1)`** as the single primary easing — apply to almost everything
5. **1050–1200ms duration** for entrance animations — resist the urge to go faster
6. **Warm palette only** — `#F5F3F2`, `#FFFFFF`, `#2E2926`; no cold grays, no blues
7. **SVG-first illustration** — no raster screenshots in hero
8. **Section alternation** = `warm-sand → white → warm-sand → white → dark`
9. **No scroll-linked animations** — all entrances are viewport-triggered, not scrubbed
10. **Oversized footer type** as a visual signature
