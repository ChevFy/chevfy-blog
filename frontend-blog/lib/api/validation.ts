import { NextResponse } from "next/server";
import type {
  ErrorEnvelope,
  PostStatus,
  ValidationErrorEnvelope,
  ValidationFieldError,
} from "@/lib/api/types";
import { slugify } from "@/lib/slug";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STRICT_INT_REGEX = /^-?\d+$/;

export const MAX_LIMIT = 100;
export const MAX_TITLE_LEN = 300;
export const MAX_SLUG_LEN = 200;
export const MAX_EXCERPT_LEN = 1000;
export const MAX_MARKDOWN_LEN = 500_000;
export const MAX_URL_LEN = 2048;
export const MAX_META_DESC_LEN = 300;
export const MAX_TAGS_COUNT = 20;
export const MAX_TAG_NAME_LEN = 50;

export function errorResponse(
  status: number,
  detail: string,
): NextResponse<ErrorEnvelope> {
  return NextResponse.json({ detail }, { status });
}

export function validationErrorResponse(
  errors: ValidationFieldError[],
  detail = "Validation failed",
): NextResponse<ValidationErrorEnvelope> {
  return NextResponse.json({ detail, errors }, { status: 422 });
}

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

export function parsePagination(
  searchParams: URLSearchParams,
  defaultLimit: number,
):
  | { ok: true; limit: number; offset: number }
  | { ok: false; errors: ValidationFieldError[] } {
  const errors: ValidationFieldError[] = [];
  let limit = defaultLimit;
  let offset = 0;

  const rawLimit = searchParams.get("limit");
  if (rawLimit !== null) {
    if (!STRICT_INT_REGEX.test(rawLimit)) {
      errors.push({ field: "limit", message: "must be an integer" });
    } else {
      const parsed = Number(rawLimit);
      if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > MAX_LIMIT) {
        errors.push({
          field: "limit",
          message: `must be between 1 and ${MAX_LIMIT}`,
        });
      } else {
        limit = parsed;
      }
    }
  }

  const rawOffset = searchParams.get("offset");
  if (rawOffset !== null) {
    if (!STRICT_INT_REGEX.test(rawOffset)) {
      errors.push({ field: "offset", message: "must be an integer" });
    } else {
      const parsed = Number(rawOffset);
      if (!Number.isSafeInteger(parsed) || parsed < 0) {
        errors.push({ field: "offset", message: "must be >= 0" });
      } else {
        offset = parsed;
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, limit, offset };
}

export interface NormalizedTagInput {
  name: string;
  slug: string;
}

export interface ValidatedPostWrite {
  title: string;
  slug: string;
  excerpt: string;
  content_markdown: string;
  cover_image: string | null;
  og_image: string | null;
  meta_description: string | null;
  status: PostStatus | undefined;
  tags: NormalizedTagInput[];
}

function validateOptionalUrl(
  raw: unknown,
  field: string,
  errors: ValidationFieldError[],
): string | null {
  if (raw === undefined || raw === null) {
    return null;
  }
  if (typeof raw !== "string") {
    errors.push({ field, message: "must be a string or null" });
    return null;
  }
  const trimmed = raw.trim();
  if (trimmed === "") {
    return null;
  }
  if (trimmed.length > MAX_URL_LEN) {
    errors.push({
      field,
      message: `must be at most ${MAX_URL_LEN} characters`,
    });
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      errors.push({ field, message: "must be a valid http(s) URL" });
      return null;
    }
  } catch {
    errors.push({ field, message: "must be a valid absolute URL" });
    return null;
  }
  return trimmed;
}

export function validatePostWriteBody(
  body: Record<string, unknown>,
):
  | { ok: true; data: ValidatedPostWrite }
  | { ok: false; errors: ValidationFieldError[] } {
  const errors: ValidationFieldError[] = [];

  // title
  let title = "";
  if (typeof body.title !== "string") {
    errors.push({ field: "title", message: "is required and must be a string" });
  } else {
    title = body.title.trim();
    if (title.length === 0) {
      errors.push({ field: "title", message: "must not be empty" });
    } else if (title.length > MAX_TITLE_LEN) {
      errors.push({
        field: "title",
        message: `must be at most ${MAX_TITLE_LEN} characters`,
      });
    }
  }

  // slug
  let resolvedSlug = "";
  if (body.slug === undefined || body.slug === null) {
    if (title.length > 0) {
      resolvedSlug = slugify(title);
      if (resolvedSlug.length === 0) {
        errors.push({
          field: "slug",
          message: "could not derive a valid slug from title",
        });
      } else if (resolvedSlug.length > MAX_SLUG_LEN) {
        errors.push({
          field: "slug",
          message: `must be at most ${MAX_SLUG_LEN} characters`,
        });
      }
    }
  } else if (typeof body.slug !== "string") {
    errors.push({ field: "slug", message: "must be a string or null" });
  } else {
    const trimmedSlug = body.slug.trim();
    if (trimmedSlug.length === 0) {
      if (title.length > 0) {
        resolvedSlug = slugify(title);
        if (resolvedSlug.length === 0) {
          errors.push({
            field: "slug",
            message: "could not derive a valid slug from title",
          });
        } else if (resolvedSlug.length > MAX_SLUG_LEN) {
          errors.push({
            field: "slug",
            message: `must be at most ${MAX_SLUG_LEN} characters`,
          });
        }
      }
    } else if (trimmedSlug.length > MAX_SLUG_LEN) {
      errors.push({
        field: "slug",
        message: `must be at most ${MAX_SLUG_LEN} characters`,
      });
    } else if (slugify(trimmedSlug) !== trimmedSlug) {
      errors.push({
        field: "slug",
        message:
          "must be lowercase and contain only letters, Thai marks, numbers, and single dashes",
      });
    } else {
      resolvedSlug = trimmedSlug;
    }
  }

  // excerpt
  let excerpt = "";
  if (body.excerpt !== undefined && body.excerpt !== null) {
    if (typeof body.excerpt !== "string") {
      errors.push({ field: "excerpt", message: "must be a string or null" });
    } else if (body.excerpt.trim() === "") {
      excerpt = "";
    } else if (body.excerpt.length > MAX_EXCERPT_LEN) {
      errors.push({
        field: "excerpt",
        message: `must be at most ${MAX_EXCERPT_LEN} characters`,
      });
    } else {
      excerpt = body.excerpt;
    }
  }

  // content_markdown
  let contentMarkdown = "";
  if (body.content_markdown !== undefined && body.content_markdown !== null) {
    if (typeof body.content_markdown !== "string") {
      errors.push({
        field: "content_markdown",
        message: "must be a string or null",
      });
    } else if (body.content_markdown.length > MAX_MARKDOWN_LEN) {
      errors.push({
        field: "content_markdown",
        message: `must be at most ${MAX_MARKDOWN_LEN} characters`,
      });
    } else if (body.content_markdown.trim() === "") {
      contentMarkdown = "";
    } else {
      contentMarkdown = body.content_markdown;
    }
  }

  // cover_image & og_image
  const coverImage = validateOptionalUrl(body.cover_image, "cover_image", errors);
  const ogImage = validateOptionalUrl(body.og_image, "og_image", errors);

  // meta_description
  let metaDescription: string | null = null;
  if (body.meta_description !== undefined && body.meta_description !== null) {
    if (typeof body.meta_description !== "string") {
      errors.push({
        field: "meta_description",
        message: "must be a string or null",
      });
    } else {
      const trimmed = body.meta_description.trim();
      if (trimmed === "") {
        metaDescription = null;
      } else if (trimmed.length > MAX_META_DESC_LEN) {
        errors.push({
          field: "meta_description",
          message: `must be at most ${MAX_META_DESC_LEN} characters`,
        });
      } else {
        metaDescription = trimmed;
      }
    }
  }

  // status
  let status: PostStatus | undefined;
  if (body.status !== undefined) {
    if (body.status === "draft" || body.status === "published") {
      status = body.status;
    } else {
      errors.push({
        field: "status",
        message: 'must be "draft" or "published"',
      });
    }
  }

  // tags
  const normalizedTags: NormalizedTagInput[] = [];
  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags)) {
      errors.push({ field: "tags", message: "must be an array of strings" });
    } else {
      if (body.tags.length > MAX_TAGS_COUNT) {
        errors.push({
          field: "tags",
          message: `must have at most ${MAX_TAGS_COUNT} items`,
        });
      }
      const seenSlugs = new Set<string>();
      for (let i = 0; i < body.tags.length; i++) {
        const rawTag = body.tags[i];
        if (typeof rawTag !== "string") {
          errors.push({ field: `tags[${i}]`, message: "must be a string" });
          continue;
        }
        const trimmed = rawTag.trim();
        if (trimmed === "") continue;
        if (trimmed.length > MAX_TAG_NAME_LEN) {
          errors.push({
            field: `tags[${i}]`,
            message: `must be at most ${MAX_TAG_NAME_LEN} characters`,
          });
          continue;
        }
        const tagSlug = slugify(trimmed);
        if (tagSlug.length === 0) {
          errors.push({
            field: `tags[${i}]`,
            message: "must contain at least one letter or number",
          });
          continue;
        }
        if (!seenSlugs.has(tagSlug)) {
          seenSlugs.add(tagSlug);
          normalizedTags.push({ name: trimmed, slug: tagSlug });
        }
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      title,
      slug: resolvedSlug,
      excerpt,
      content_markdown: contentMarkdown,
      cover_image: coverImage,
      og_image: ogImage,
      meta_description: metaDescription,
      status,
      tags: normalizedTags,
    },
  };
}

export async function parseJsonObject(
  request: Request,
): Promise<
  { ok: true; body: Record<string, unknown> } | { ok: false; detail: string }
> {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return { ok: false, detail: "Invalid JSON body" };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, detail: "Request body must be a JSON object" };
  }

  return { ok: true, body: parsed as Record<string, unknown> };
}

interface PgErrorInfo {
  code: string;
  constraint?: string;
}

export function extractPgError(err: unknown): PgErrorInfo | null {
  let current: unknown = err;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth++) {
    const rec = current as Record<string, unknown>;
    if (typeof rec.code === "string") {
      const constraint =
        typeof rec.constraint_name === "string"
          ? rec.constraint_name
          : typeof rec.constraint === "string"
            ? rec.constraint
            : undefined;
      return { code: rec.code, constraint };
    }
    current = rec.cause;
  }
  return null;
}

export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  const pgErr = extractPgError(err);
  if (!pgErr || pgErr.code !== "23505") return false;
  if (constraint && pgErr.constraint && pgErr.constraint !== constraint) {
    return false;
  }
  return true;
}
