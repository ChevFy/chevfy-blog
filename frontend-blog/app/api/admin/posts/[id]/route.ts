import { and, eq, ne } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/admin-gate";
import { db } from "@/lib/db/client";
import { posts } from "@/lib/db/schema";
import { markdownToHtml } from "@/lib/markdown";
import type { PostStatus } from "@/lib/api/types";
import {
  errorResponse,
  isUniqueViolation,
  isValidUuid,
  parseJsonObject,
  validatePostWriteBody,
  validationErrorResponse,
} from "@/lib/api/validation";
import {
  getTagsForPost,
  revalidatePostPaths,
  serializeAdminPostDetail,
  syncPostTagsInTx,
} from "@/lib/api/posts-data";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return errorResponse(gate.status, gate.detail);
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return validationErrorResponse([
      { field: "id", message: "must be a valid UUID" },
    ]);
  }

  try {
    const [post] = await db
      .select()
      .from(posts)
      .where(eq(posts.id, id))
      .limit(1);

    if (!post) {
      return errorResponse(404, "Post not found");
    }

    const postTagList = await getTagsForPost(post.id);
    return NextResponse.json(serializeAdminPostDetail(post, postTagList));
  } catch (err) {
    console.error("GET /api/admin/posts/[id] error:", err);
    return errorResponse(500, "Internal server error");
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return errorResponse(gate.status, gate.detail);
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return validationErrorResponse([
      { field: "id", message: "must be a valid UUID" },
    ]);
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

  try {
    const [existing] = await db
      .select()
      .from(posts)
      .where(eq(posts.id, id))
      .limit(1);

    if (!existing) {
      return errorResponse(404, "Post not found");
    }

    if (data.slug !== existing.slug) {
      const [conflict] = await db
        .select({ id: posts.id })
        .from(posts)
        .where(and(eq(posts.slug, data.slug), ne(posts.id, id)))
        .limit(1);

      if (conflict) {
        return errorResponse(409, "slug already exists");
      }
    }

    const now = new Date();
    const nextStatus: PostStatus = data.status ?? existing.status;
    let nextPublishedAt: Date | null;
    if (nextStatus === "draft") {
      nextPublishedAt = null;
    } else if (existing.status === "published") {
      nextPublishedAt = existing.published_at ?? now;
    } else {
      nextPublishedAt = now;
    }

    const contentHtml = markdownToHtml(data.content_markdown);

    const result = await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(posts)
        .set({
          title: data.title,
          slug: data.slug,
          excerpt: data.excerpt,
          content_markdown: data.content_markdown,
          content_html: contentHtml,
          cover_image: data.cover_image,
          og_image: data.og_image,
          meta_description: data.meta_description,
          status: nextStatus,
          published_at: nextPublishedAt,
          updated_at: now,
        })
        .where(eq(posts.id, id))
        .returning();

      if (!updated) {
        return null;
      }

      const syncedTags = await syncPostTagsInTx(tx, updated.id, data.tags);
      return { post: updated, tags: syncedTags };
    });

    if (!result) {
      return errorResponse(404, "Post not found");
    }

    if (existing.status === "published" || result.post.status === "published") {
      const slugsToRevalidate = [result.post.slug];
      if (existing.status === "published" && existing.slug !== result.post.slug) {
        slugsToRevalidate.push(existing.slug);
      }
      revalidatePostPaths(slugsToRevalidate);
    }

    return NextResponse.json(serializeAdminPostDetail(result.post, result.tags));
  } catch (err) {
    if (isUniqueViolation(err, "uq_posts_slug")) {
      return errorResponse(409, "slug already exists");
    }
    console.error("PUT /api/admin/posts/[id] error:", err);
    return errorResponse(500, "Internal server error");
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return errorResponse(gate.status, gate.detail);
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return validationErrorResponse([
      { field: "id", message: "must be a valid UUID" },
    ]);
  }

  try {
    const [deleted] = await db
      .delete(posts)
      .where(eq(posts.id, id))
      .returning({
        id: posts.id,
        slug: posts.slug,
        status: posts.status,
      });

    if (!deleted) {
      return errorResponse(404, "Post not found");
    }

    if (deleted.status === "published") {
      revalidatePostPaths([deleted.slug]);
    }

    return new NextResponse(null, { status: 204 });
  } catch (err) {
    console.error("DELETE /api/admin/posts/[id] error:", err);
    return errorResponse(500, "Internal server error");
  }
}
