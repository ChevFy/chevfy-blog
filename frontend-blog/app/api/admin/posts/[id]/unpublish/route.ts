import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/admin-gate";
import { db } from "@/lib/db/client";
import { posts } from "@/lib/db/schema";
import {
  errorResponse,
  isValidUuid,
  validationErrorResponse,
} from "@/lib/api/validation";
import {
  getTagsForPost,
  revalidatePostPaths,
  serializeAdminPostDetail,
} from "@/lib/api/posts-data";

export const runtime = "nodejs";

export async function POST(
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
    const [existing] = await db
      .select()
      .from(posts)
      .where(eq(posts.id, id))
      .limit(1);

    if (!existing) {
      return errorResponse(404, "Post not found");
    }

    let post = existing;
    if (existing.status !== "draft" || existing.published_at !== null) {
      const now = new Date();
      const [updated] = await db
        .update(posts)
        .set({
          status: "draft",
          published_at: null,
          updated_at: now,
        })
        .where(eq(posts.id, id))
        .returning();

      if (!updated) {
        return errorResponse(404, "Post not found");
      }
      post = updated;
      revalidatePostPaths([post.slug]);
    }

    const postTagList = await getTagsForPost(post.id);
    return NextResponse.json(serializeAdminPostDetail(post, postTagList));
  } catch (err) {
    console.error("POST /api/admin/posts/[id]/unpublish error:", err);
    return errorResponse(500, "Internal server error");
  }
}
