import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema> & {
  $client: postgres.Sql;
};

interface CachedDb {
  url: string;
  db: Database;
}

// OpenNext exposes the current request's context here (same symbol that
// getCloudflareContext() reads); `ctx` is a distinct object per request.
const CLOUDFLARE_CONTEXT = Symbol.for("__cloudflare-context__");
const NODE_CACHE = Symbol.for("chevfy-blog.db");

const globals = globalThis as unknown as {
  [CLOUDFLARE_CONTEXT]?: { ctx?: object };
  [NODE_CACHE]?: CachedDb;
};

const requestCache = new WeakMap<object, CachedDb>();

function isWorkersRuntime(): boolean {
  return (
    typeof navigator !== "undefined" &&
    navigator.userAgent === "Cloudflare-Workers"
  );
}

function createDb(url: string, options?: { idle_timeout: number }): CachedDb {
  const client = postgres(url, {
    prepare: false,
    // Supavisor transaction pooler + serverless/parallel-SSG: one connection per
    // instance. Higher values multiply across build workers / Worker isolates and
    // exhaust the free-tier pooler cap (SSG then hangs). 1 is the recommended value.
    max: 1,
    // Skip the type lookup, which opens a second connection despite `max: 1`.
    // Remove if the schema gains array or domain columns.
    fetch_types: false,
    connect_timeout: 10,
    ...options,
  });
  return { url, db: drizzle(client, { schema }) };
}

/**
 * Returns the shared client for the current scope. The scope matters:
 * - Workers: one client per REQUEST. The runtime closes TCP sockets when a
 *   request ends, so a client kept across requests has a dead socket.
 * - Node (`next dev`, `next build`, scripts): one client per PROCESS. Sockets
 *   stay open, so a client per call leaks a connection per query until Postgres
 *   refuses new ones (53300). Kept on globalThis to survive HMR and because
 *   Next bundles this module more than once.
 */
export function getDb(): Database {
  // During `next build` (Node, parallel SSG workers) use the DIRECT/session
  // connection (port 5432) — it has a far higher connection cap than the
  // Supavisor transaction pooler, which saturates and cancels queries (57014)
  // when many workers prerender at once. At runtime (Workers) NEXT_PHASE is
  // unset, so we use DATABASE_URL (the pooler), as required there.
  const isBuild = process.env.NEXT_PHASE === "phase-production-build";
  const url = (isBuild && process.env.DIRECT_URL) || process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not configured");
  }

  if (isWorkersRuntime()) {
    const ctx = globals[CLOUDFLARE_CONTEXT]?.ctx;
    if (!ctx) return createDb(url).db;

    let cached = requestCache.get(ctx);
    if (!cached) {
      cached = createDb(url);
      requestCache.set(ctx, cached);
    }
    return cached.db;
  }

  let cached = globals[NODE_CACHE];
  if (cached?.url !== url) {
    cached = createDb(url, { idle_timeout: 20 });
    globals[NODE_CACHE] = cached;
  }
  return cached!.db;
}

export const db: Database = new Proxy({} as Database, {
  get(_target, prop) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
