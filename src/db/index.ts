import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/tabur";

const globalForDb = globalThis as unknown as { __taburSql?: ReturnType<typeof postgres> };

// prepare:false supaya cocok dengan connection pooler Supabase (mode transaction).
export const sqlClient =
  globalForDb.__taburSql ?? postgres(url, { prepare: false, max: Number(process.env.DB_POOL_MAX ?? 5) });
if (process.env.NODE_ENV !== "production") globalForDb.__taburSql = sqlClient;

export const db = drizzle(sqlClient, { schema });
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export { schema };
