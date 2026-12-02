# chevfy-blog — Personal Blog Platform

## Overview

Personal blog with single admin login. Admin writes posts in WYSIWYG (Tiptap) editor that exports Markdown. Images drag-drop/paste → auto-upload to Cloudflare R2 and inserted at cursor position.

---

## Architecture

```
Vercel (Next.js 15)
  └─► Cloudflare Tunnel → FastAPI (Homelab Docker)
                              └─► PostgreSQL (Homelab Docker)
                              └─► Cloudflare R2 (image storage)
```

---

## Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router), TypeScript, Tailwind CSS |
| Editor | Tiptap v2 (WYSIWYG → Markdown), drag-drop + paste image |
| Backend | FastAPI (Python 3.12), Pydantic v2, SQLAlchemy 2.0 |
| Database | PostgreSQL 16 (Docker Compose, Homelab) |
| Auth | Single admin, JWT in httpOnly cookie, bcrypt, creds in `.env` |
| Image | Cloudflare R2 (S3-compatible), presigned URLs |
| Hosting FE | Vercel |
| Hosting BE | Homelab Docker Compose + Cloudflare Tunnel |
| Domain | Custom domain on Cloudflare DNS |

---

## Database Schema

### `posts`
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| title | TEXT | |
| slug | TEXT UNIQUE | auto-generated from title |
| content | TEXT | Markdown/HTML from Tiptap |
| excerpt | TEXT | auto or manual |
| cover_image | TEXT | R2 URL |
| og_image | TEXT | R2 URL (SEO) |
| meta_description | TEXT | SEO |
| status | ENUM | `draft` \| `published` |
| published_at | TIMESTAMPTZ | null if draft |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

### `tags`
| Column | Type |
|---|---|
| id | UUID PK |
| name | TEXT UNIQUE |
| slug | TEXT UNIQUE |

### `post_tags`
| Column | Type |
|---|---|
| post_id | UUID FK |
| tag_id | UUID FK |

### `admin`
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| username | TEXT | from `.env` seed |
| password_hash | TEXT | bcrypt |

---

## API Endpoints (FastAPI)

### Auth
| Method | Path | Description |
|---|---|---|
| POST | `/auth/login` | username + password → set httpOnly JWT cookie |
| POST | `/auth/logout` | clear cookie |
| GET | `/auth/me` | verify cookie, return admin info |

### Posts (public)
| Method | Path | Description |
|---|---|---|
| GET | `/posts` | list published posts (paginated) |
| GET | `/posts/{slug}` | single published post |
| GET | `/tags` | list all tags |
| GET | `/tags/{slug}/posts` | posts by tag |

### Posts (admin, requires JWT cookie)
| Method | Path | Description |
|---|---|---|
| GET | `/admin/posts` | list all posts (draft + published) |
| POST | `/admin/posts` | create post |
| PUT | `/admin/posts/{id}` | update post |
| DELETE | `/admin/posts/{id}` | delete post |
| POST | `/admin/posts/{id}/publish` | set status = published |
| POST | `/admin/posts/{id}/unpublish` | set status = draft |

### Images (admin)
| Method | Path | Description |
|---|---|---|
| POST | `/admin/upload` | upload image → R2 → return URL |

---

## Frontend Pages

### Public
| Route | Description |
|---|---|
| `/` | Home — latest posts grid |
| `/blog/[slug]` | Post detail page |
| `/blog` | All posts list (paginated) |
| `/tags/[slug]` | Posts filtered by tag |

### Admin (protected, redirect to `/admin/login` if no JWT)
| Route | Description |
|---|---|
| `/admin/login` | Login form |
| `/admin` | Dashboard — post list (draft + published) |
| `/admin/posts/new` | New post editor |
| `/admin/posts/[id]/edit` | Edit post |

---

## Editor Spec (Tiptap)

- Extensions: `StarterKit`, `Image`, `Link`, `Placeholder`, `CharacterCount`
- Image flow: paste / drag-drop → intercept → POST `/admin/upload` → insert R2 URL at cursor
- Output: `editor.getHTML()` stored in DB, rendered with `prose` Tailwind class on public pages
- Toolbar: Bold, Italic, Heading (H1-H3), Quote, Code, Link, Image upload button, Divider

---

## Auth Flow

1. Admin POST `/auth/login` with `{username, password}`
2. Backend verify bcrypt hash, sign JWT (1-day expiry)
3. Set `Set-Cookie: token=<jwt>; HttpOnly; SameSite=Strict; Secure`
4. Frontend Next.js middleware checks cookie on every `/admin/*` route
5. If no valid cookie → redirect `/admin/login`

---

## Image Upload Flow

1. User paste / drag image into Tiptap editor
2. Editor intercepts `handleDrop` / `handlePaste`
3. Frontend POST `/admin/upload` multipart form with file
4. FastAPI upload to R2 via `boto3` (S3-compatible)
5. Return `{ url: "https://r2.yourdomain.com/images/xxx.jpg" }`
6. Tiptap insert `<img src={url}>` at cursor

---

## Docker Compose (Homelab)

```yaml
services:
  api:
    build: ./backend
    env_file: .env
    ports:
      - "8000:8000"
    depends_on:
      - db
    restart: unless-stopped

  db:
    image: postgres:16-alpine
    volumes:
      - postgres_data:/var/lib/postgresql/data
    env_file: .env
    restart: unless-stopped

volumes:
  postgres_data:
```

Cloudflare Tunnel expose `localhost:8000` → `api.yourdomain.com`

---

## Environment Variables

### Backend `.env`
```
DATABASE_URL=postgresql+asyncpg://user:pass@db:5432/blog
JWT_SECRET=<random 64 char>
JWT_EXPIRY_HOURS=24

ADMIN_USERNAME=admin
ADMIN_PASSWORD_HASH=<bcrypt hash>

CF_R2_ACCOUNT_ID=
CF_R2_ACCESS_KEY_ID=
CF_R2_SECRET_ACCESS_KEY=
CF_R2_BUCKET_NAME=
CF_R2_PUBLIC_URL=https://r2.yourdomain.com
```

### Frontend `.env.local` (Vercel)
```
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
```

---

## SEO

- Each post has `meta_description` + `og_image` fields
- Next.js `generateMetadata()` per post page
- `/sitemap.xml` auto-generated from published posts
- `/robots.txt` allow all, disallow `/admin`

---

## Dark Mode

- Tailwind `darkMode: 'class'`
- System preference auto-detect on first load (`prefers-color-scheme`)
- Toggle button in navbar, persist in `localStorage`

---

## Implementation Order

1. **Backend scaffold** — FastAPI + Docker Compose + PostgreSQL + Alembic migrations
2. **Auth** — login endpoint, JWT cookie, seed admin from `.env`
3. **Post CRUD** — admin endpoints + public read endpoints
4. **Image upload** — R2 integration
5. **Frontend scaffold** — Next.js 15, Tailwind, layout, dark mode
6. **Public pages** — home, post list, post detail, tag filter
7. **Admin pages** — login, dashboard, post list
8. **Editor** — Tiptap integration, image upload hook
9. **SEO** — metadata, sitemap, robots
10. **Cloudflare Tunnel** — wire up homelab backend
11. **Deploy** — Vercel frontend, verify end-to-end
