import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const postgresMock = vi.hoisted(() => vi.fn());
vi.mock("postgres", () => ({ default: postgresMock }));
vi.mock("drizzle-orm/postgres-js", () => ({
  drizzle: (client: unknown) => ({ $client: client }),
}));

const CONTEXT = Symbol.for("__cloudflare-context__");
const NODE_CACHE = Symbol.for("chevfy-blog.db");
const globals = globalThis as unknown as Record<symbol, unknown>;

async function loadGetDb() {
  vi.resetModules();
  return (await import("@/lib/db/client")).getDb;
}

describe("getDb connection reuse", () => {
  beforeEach(() => {
    postgresMock.mockReset().mockImplementation(() => ({}));
    delete globals[CONTEXT];
    delete globals[NODE_CACHE];
    vi.stubEnv("DATABASE_URL", "postgres://example.invalid/db");
  });

  afterEach(() => {
    delete globals[CONTEXT];
    delete globals[NODE_CACHE];
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("opens one client per process in Node, even across module reloads", async () => {
    vi.stubGlobal("navigator", { userAgent: "Node.js/26" });
    const first = (await loadGetDb())();
    const getDb = await loadGetDb();

    expect(getDb()).toBe(first);
    expect(getDb()).toBe(first);
    expect(postgresMock).toHaveBeenCalledTimes(1);
  });

  it("on Workers shares a client within a request but never across requests", async () => {
    vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" });
    const getDb = await loadGetDb();

    globals[CONTEXT] = { ctx: {} };
    const first = getDb();
    expect(getDb()).toBe(first);

    globals[CONTEXT] = { ctx: {} };
    expect(getDb()).not.toBe(first);
    expect(postgresMock).toHaveBeenCalledTimes(2);
  });

  it("never shares a client on Workers without a request context", async () => {
    vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" });
    const getDb = await loadGetDb();
    expect(getDb()).not.toBe(getDb());
  });

  it("limits each Node client to one connection that closes when idle", async () => {
    vi.stubGlobal("navigator", { userAgent: "Node.js/26" });
    (await loadGetDb())();
    expect(postgresMock).toHaveBeenCalledWith(
      "postgres://example.invalid/db",
      expect.objectContaining({
        max: 1,
        fetch_types: false,
        prepare: false,
        idle_timeout: 20,
      }),
    );
  });

  it("throws when DATABASE_URL is missing", async () => {
    vi.stubEnv("DATABASE_URL", "");
    const getDb = await loadGetDb();
    expect(() => getDb()).toThrow("DATABASE_URL is not configured");
  });
});
