import { NextResponse, type NextRequest } from "next/server";
import { errorResponse } from "@/lib/api/validation";
import { getPublishedPostBySlug } from "@/lib/api/posts-data";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;

  try {
    const post = await getPublishedPostBySlug(slug);
    if (!post) {
      return errorResponse(404, "Post not found");
    }

    return NextResponse.json(post);
  } catch (err) {
    console.error("GET /api/posts/[slug] error:", err);
    return errorResponse(500, "Internal server error");
  }
}
