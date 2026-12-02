/**
 * Dipakai saat build di Vercel: migrasi lalu isi data demo bila basis data masih kosong.
 * Tidak melakukan apa-apa bila DATABASE_URL belum diisi.
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();
import { count } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as schema from "./schema";
import { seedDemo } from "@/features/demo/seed";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.warn("[prepare] DATABASE_URL kosong; migrasi dilewati.");
    return;
  }
  const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  const db = drizzle(sql, { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("[prepare] Migrasi selesai.");
  const [{ n }] = (await db.select({ n: count() }).from(schema.users)) as [{ n: number }];
  if (n === 0 && process.env.DEMO_MODE === "true") {
    await seedDemo(db);
    console.log("[prepare] Data demo diisi.");
  }
  await sql.end();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
