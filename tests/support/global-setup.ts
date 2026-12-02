import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

/** Siapkan basis data uji: migrasi saja (seed dilakukan per berkas tes integrasi). */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/tabur_test";
  const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    await sql`select 1`;
  } catch {
    console.warn("[tes] Basis data uji tidak tersedia; tes integrasi akan dilewati.");
    process.env.TABUR_NO_TEST_DB = "1";
    await sql.end();
    return;
  }
  await sql.unsafe(
    "DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS drizzle CASCADE;",
  );
  await migrate(drizzle(sql), { migrationsFolder: "./drizzle" });
  await sql.end();
}
