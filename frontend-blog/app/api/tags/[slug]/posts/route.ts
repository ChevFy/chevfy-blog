import { and, desc, eq, sql } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db/client";
import { postTags, posts, tags } from "@/lib/db/schema";
import type { Paginated, PostListItem } from "@/lib/api/types";
import {
  errorResponse,
  parsePagination,
  validationErrorResponse,
} from "@/lib/api/validation";
import { getTagsByPostIds, serializePostListItem } from "@/lib/api/posts-data";

export const runtime = "nodejs";

const PUBLIC_DEFAULT_LIMIT = 20;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const pagination = parsePagination(
    request.nextUrl.searchParams,
    PUBLIC_DEFAULT_LIMIT,
  );
  if (!pagination.ok) {
    return validationErrorResponse(pagination.errors);
  }

  const { limit, offset } = pagination;
  const { slug } = await context.params;

  try {
    const [tag] = await db
      .select({ id: tags.id })
      .from(tags)
      .where(eq(tags.slug, slug))
      .limit(1);

    if (!tag) {
      return errorResponse(404, "Tag not found");
    }

    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(posts)
      .innerJoin(postTags, eq(postTags.post_id, posts.id))
      .where(
        and(eq(postTags.tag_id, tag.id), eq(posts.status, "published")),
      );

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
              cover_image: posts.cover_image,
              content_markdown: posts.content_markdown,
              published_at: posts.published_at,
              created_at: posts.created_at,
            })
            .from(posts)
            .innerJoin(postTags, eq(postTags.post_id, posts.id))
            .where(
              and(eq(postTags.tag_id, tag.id), eq(posts.status, "published")),
            )
            .orderBy(desc(posts.published_at), desc(posts.created_at))
            .limit(limit)
            .offset(offset);

    const tagsByPost = await getTagsByPostIds(rows.map((r) => r.id));

    const payload: Paginated<PostListItem> = {
      items: rows.map((row) =>
        serializePostListItem(row, tagsByPost.get(row.id) ?? []),
      ),
      total,
      limit,
      offset,
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error("GET /api/tags/[slug]/posts error:", err);
    return errorResponse(500, "Internal server error");
  }
}
