import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema> & {
  $client: postgres.Sql;
};

let cachedDb: Database | undefined;
let cachedUrl: string | undefined;

export function getDb(): Database {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured");
  }

  if (cachedDb && cachedUrl === connectionString) {
    return cachedDb;
  }

  const client = postgres(connectionString, {
    prepare: false,
    max: 5,
    connect_timeout: 5,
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
