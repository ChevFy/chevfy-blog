import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema> & {
  $client: postgres.Sql;
};

let cachedDb: Database | undefined;
let cachedUrl: string | undefined;

export function getDb(): Database {
  // During `next build` (Node, parallel SSG workers) use the DIRECT/session
  // connection (port 5432) — it has a far higher connection cap than the
  // Supavisor transaction pooler, which saturates and cancels queries (57014)
  // when many workers prerender at once. At runtime (Workers) NEXT_PHASE is
  // unset, so we use DATABASE_URL (the pooler), as required there.
  const isBuild = process.env.NEXT_PHASE === "phase-production-build";
  const connectionString =
    (isBuild && process.env.DIRECT_URL) || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured");
  }

  if (cachedDb && cachedUrl === connectionString) {
    return cachedDb;
  }

  const client = postgres(connectionString, {
    prepare: false,
    // Supavisor transaction pooler + serverless/parallel-SSG: one connection per
    // instance. Higher values multiply across build workers / Worker isolates and
    // exhaust the free-tier pooler cap (SSG then hangs). 1 is the recommended value.
    max: 1,
    connect_timeout: 10,
  });

  cachedDb = drizzle(client, { schema });
  cachedUrl = connectionString;
  return cachedDb;
}

export const db: Database = new Proxy({} as Database, {
  get(_target, prop) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
