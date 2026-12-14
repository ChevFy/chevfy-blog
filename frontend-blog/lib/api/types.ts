// ── Error envelopes ───────────────────────────────────────────────────────
/** App / domain errors: 400, 401, 403, 404, 409, 413, 415, 500. */
export interface ErrorEnvelope {
  detail: string;
}

/** Field validation errors: always HTTP 422. */
export interface ValidationErrorEnvelope {
  detail: string;
  errors: ValidationFieldError[];
}

export interface ValidationFieldError {
  field: string;
  message: string;
}

// ── Primitives ────────────────────────────────────────────────────────────
export type PostStatus = "draft" | "published";

export interface Tag {
  id: string;
  name: string;
  slug: string;
}

// ── Pagination wrapper ────────────────────────────────────────────────────
export interface Paginated<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

// ── Public read models ────────────────────────────────────────────────────
/** Card in GET /api/posts and GET /api/tags/{slug}/posts. No body fields. */
export interface PostListItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  cover_image: string | null;
  published_at: string;
  reading_time: number;
  tags: Tag[];
}

/** GET /api/posts/{slug}. Rendered HTML only — never markdown, never draft. */
export interface PostDetail {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content_html: string;
  cover_image: string | null;
  og_image: string | null;
  meta_description: string | null;
  published_at: string;
  updated_at: string;
  reading_time: number;
  tags: Tag[];
}

/** GET /api/tags — tags that have >= 1 published post. */
export interface TagWithCount extends Tag {
  post_count: number;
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
  published_at: string | null;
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
  content_markdown: string;
  content_html: string;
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

// ── Admin write models ────────────────────────────────────────────────────
/** Body for POST and PUT /api/admin/posts[/{id}]. content_html is NEVER accepted. */
export interface PostWriteBody {
  title: string;
  slug?: string | null;
  excerpt?: string | null;
  content_markdown?: string | null;
  cover_image?: string | null;
  og_image?: string | null;
  meta_description?: string | null;
  status?: PostStatus;
  tags?: string[];
}

// ── Upload ────────────────────────────────────────────────────────────────
export interface UploadResponse {
  url: string;
  filename: string;
  content_type: string;
  size: number;
}

// ── Health ────────────────────────────────────────────────────────────────
export interface HealthResponse {
  status: "ok" | "degraded";
  database: "up" | "down" | "unconfigured";
}
