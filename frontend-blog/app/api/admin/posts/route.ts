import { desc, eq, sql } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/admin-gate";
import { db } from "@/lib/db/client";
import { posts } from "@/lib/db/schema";
import { markdownToHtml } from "@/lib/markdown";
import type {
  AdminPostListItem,
  Paginated,
  PostStatus,
  ValidationFieldError,
} from "@/lib/api/types";
import {
  errorResponse,
  isUniqueViolation,
  parseJsonObject,
  parsePagination,
  validatePostWriteBody,
  validationErrorResponse,
} from "@/lib/api/validation";
import {
  getTagsByPostIds,
  revalidatePostPaths,
  serializeAdminPostDetail,
  serializeAdminPostListItem,
  syncPostTagsInTx,
} from "@/lib/api/posts-data";

export const runtime = "nodejs";

const ADMIN_DEFAULT_LIMIT = 50;

export async function GET(request: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return errorResponse(gate.status, gate.detail);
  }

  const searchParams = request.nextUrl.searchParams;
  const errors: ValidationFieldError[] = [];

  const pagination = parsePagination(searchParams, ADMIN_DEFAULT_LIMIT);
  if (!pagination.ok) {
    errors.push(...pagination.errors);
  }

  const rawStatus = searchParams.get("status");
  let statusFilter: PostStatus | undefined;
  if (rawStatus !== null) {
    if (rawStatus === "draft" || rawStatus === "published") {
      statusFilter = rawStatus;
    } else {
      errors.push({
        field: "status",
        message: 'must be "draft" or "published"',
      });
    }
  }

  if (errors.length > 0 || !pagination.ok) {
    return validationErrorResponse(errors);
  }

  const { limit, offset } = pagination;
  const whereClause = statusFilter ? eq(posts.status, statusFilter) : undefined;

  try {
    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(posts)
      .where(whereClause);

    const total = countRow?.count ?? 0;

    const rows =
      total === 0
        ? []
        : await db
            .select({
              id: posts.id,
              title: posts.title,
              slug: posts.slug,
              excerpt: posts.excerpt,
              status: posts.status,
              cover_image: posts.cover_image,
              published_at: posts.published_at,
              updated_at: posts.updated_at,
              created_at: posts.created_at,
            })
            .from(posts)
            .where(whereClause)
            .orderBy(desc(posts.updated_at), desc(posts.created_at))
            .limit(limit)
            .offset(offset);

    const tagsByPost = await getTagsByPostIds(rows.map((r) => r.id));

    const payload: Paginated<AdminPostListItem> = {
      items: rows.map((row) =>
        serializeAdminPostListItem(row, tagsByPost.get(row.id) ?? []),
      ),
      total,
      limit,
      offset,
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error("GET /api/admin/posts error:", err);
    return errorResponse(500, "Internal server error");
  }
}

export async function POST(request: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return errorResponse(gate.status, gate.detail);
  }

  const parsed = await parseJsonObject(request);
  if (!parsed.ok) {
    return errorResponse(400, parsed.detail);
  }

  const validated = validatePostWriteBody(parsed.body);
  if (!validated.ok) {
    return validationErrorResponse(validated.errors);
  }

  const data = validated.data;
  const status: PostStatus = data.status ?? "draft";
  const now = new Date();
  const publishedAt = status === "published" ? now : null;
  const contentHtml = markdownToHtml(data.content_markdown);

  try {
    const [existingSlug] = await db
      .select({ id: posts.id })
      .from(posts)
      .where(eq(posts.slug, data.slug))
      .limit(1);

    if (existingSlug) {
      return errorResponse(409, "slug already exists");
    }

    const created = await db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(posts)
        .values({
          title: data.title,
          slug: data.slug,
          excerpt: data.excerpt,
          content_markdown: data.content_markdown,
          content_html: contentHtml,
          cover_image: data.cover_image,
          og_image: data.og_image,
          meta_description: data.meta_description,
          status,
          published_at: publishedAt,
          created_at: now,
          updated_at: now,
        })
        .returning();

      const syncedTags = await syncPostTagsInTx(tx, inserted.id, data.tags);
      return { post: inserted, tags: syncedTags };
    });

    if (created.post.status === "published") {
      revalidatePostPaths([created.post.slug]);
    }

    return NextResponse.json(
      serializeAdminPostDetail(created.post, created.tags),
      { status: 201 },
    );
  } catch (err) {
    if (isUniqueViolation(err, "uq_posts_slug")) {
      return errorResponse(409, "slug already exists");
    }
    console.error("POST /api/admin/posts error:", err);
    return errorResponse(500, "Internal server error");
  }
}
