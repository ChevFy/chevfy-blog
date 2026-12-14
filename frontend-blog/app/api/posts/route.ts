import { NextResponse, type NextRequest } from "next/server";
import {
  errorResponse,
  parsePagination,
  validationErrorResponse,
} from "@/lib/api/validation";
import { listPublishedPosts } from "@/lib/api/posts-data";

export const runtime = "nodejs";

const PUBLIC_DEFAULT_LIMIT = 20;

export async function GET(request: NextRequest) {
  const pagination = parsePagination(
    request.nextUrl.searchParams,
    PUBLIC_DEFAULT_LIMIT,
  );
  if (!pagination.ok) {
    return validationErrorResponse(pagination.errors);
  }

  const { limit, offset } = pagination;

  try {
    const payload = await listPublishedPosts({ limit, offset });
    return NextResponse.json(payload);
  } catch (err) {
    console.error("GET /api/posts error:", err);
    return errorResponse(500, "Internal server error");
  }
}
