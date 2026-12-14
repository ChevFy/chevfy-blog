import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";

export const dynamic = "force-dynamic";

export async function GET() {
  let database: "ok" | "unreachable" = "unreachable";

  try {
    await db.execute(sql`select 1`);
    database = "ok";
  } catch {
    database = "unreachable";
  }

  return NextResponse.json({
    status: "ok",
    database,
  });
}
