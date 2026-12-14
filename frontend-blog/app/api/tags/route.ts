import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api/validation";
import { listPublishedTags } from "@/lib/api/posts-data";

export const runtime = "nodejs";

export async function GET() {
  try {
    const rows = await listPublishedTags();
    return NextResponse.json({ items: rows });
  } catch (err) {
    console.error("GET /api/tags error:", err);
    return errorResponse(500, "Internal server error");
  }
}
