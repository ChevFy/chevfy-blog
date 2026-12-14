import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import type { HealthResponse } from "@/lib/api/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  let database: HealthResponse["database"] = "unconfigured";

  if (process.env.DATABASE_URL) {
    try {
      await db.execute(sql`select 1`);
      database = "up";
    } catch {
      database = "down";
    }
  }

  const body: HealthResponse = {
    status: database === "up" ? "ok" : "degraded",
    database,
  };

  return NextResponse.json(body);
}
