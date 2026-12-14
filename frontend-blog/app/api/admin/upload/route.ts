import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/admin-gate";
import type { UploadResponse } from "@/lib/api/types";
import {
  errorResponse,
  validationErrorResponse,
} from "@/lib/api/validation";
import { detectImageType } from "@/lib/upload/validate";

export const runtime = "nodejs";

const DEFAULT_MAX_UPLOAD_BYTES = 5_242_880; // 5 MiB

function resolveMaxUploadBytes(rawValue: string | undefined): number {
  if (!rawValue) return DEFAULT_MAX_UPLOAD_BYTES;
  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_MAX_UPLOAD_BYTES;
  }
  return Math.floor(parsed);
}

export async function POST(request: NextRequest) {
  // 1. Admin gate
  const gate = await requireAdmin();
  if (!gate.ok) {
    return errorResponse(gate.status, gate.detail);
  }

  // 2. Read multipart formData and check `file` field presence
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse(400, "Invalid multipart/form-data body");
  }

  const entry = formData.get("file");
  if (!(entry instanceof File)) {
    return validationErrorResponse([
      { field: "file", message: "file is required" },
    ]);
  }

  // 3. Empty file -> 422
  if (entry.size === 0) {
    return validationErrorResponse([
      { field: "file", message: "file must not be empty" },
    ]);
  }

  let cfEnv: CloudflareEnv | undefined;
  try {
    const ctx = await getCloudflareContext({ async: true });
    cfEnv = ctx.env;
  } catch {
    cfEnv = undefined;
  }

  const maxUploadBytes = resolveMaxUploadBytes(
    cfEnv?.MAX_UPLOAD_BYTES ?? process.env.MAX_UPLOAD_BYTES,
  );

  // 4. Size limit -> 413
  if (entry.size > maxUploadBytes) {
    return errorResponse(
      413,
      `File exceeds maximum allowed size of ${maxUploadBytes} bytes`,
    );
  }

  // 5. Read bytes and verify actual byte length + magic-byte signature -> 415
  const bytes = new Uint8Array(await entry.arrayBuffer());
  if (bytes.byteLength === 0) {
    return validationErrorResponse([
      { field: "file", message: "file must not be empty" },
    ]);
  }
  if (bytes.byteLength > maxUploadBytes) {
    return errorResponse(
      413,
      `File exceeds maximum allowed size of ${maxUploadBytes} bytes`,
    );
  }

  const detected = detectImageType(bytes);
  if (!detected) {
    return errorResponse(
      415,
      "Unsupported image type; allowed types: image/jpeg, image/png, image/gif, image/webp",
    );
  }

  // 6. Generate safe R2 key: images/{YYYY}/{MM}/{uuid}.{ext} (never client filename)
  const now = new Date();
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const key = `images/${yyyy}/${mm}/${crypto.randomUUID()}.${detected.ext}`;

  // 7. Put into Cloudflare R2 via binding
  const r2 = cfEnv?.BLOG_R2;
  if (!r2) {
    return errorResponse(500, "R2 storage binding BLOG_R2 is not configured");
  }

  const publicBaseUrl = (
    cfEnv?.CF_R2_PUBLIC_URL ??
    process.env.CF_R2_PUBLIC_URL ??
    ""
  ).replace(/\/+$/, "");

  if (!publicBaseUrl) {
    return errorResponse(500, "CF_R2_PUBLIC_URL is not configured");
  }

  try {
    await r2.put(key, bytes, {
      httpMetadata: { contentType: detected.mime },
    });
  } catch (err) {
    console.error("POST /api/admin/upload R2 put error:", err);
    return errorResponse(500, "Failed to upload image to storage");
  }

  const payload: UploadResponse = {
    url: `${publicBaseUrl}/${key}`,
    filename: key,
    content_type: detected.mime,
    size: bytes.byteLength,
  };

  return NextResponse.json(payload, { status: 201 });
}
