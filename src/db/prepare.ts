/**
 * Dipakai saat build di Vercel: migrasi, lalu (mode demo) isi data demo bila basis data
 * kosong atau versi seed berubah.
 * Tidak melakukan apa-apa bila DATABASE_URL belum diisi.
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();
import { count, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as schema from "./schema";
import { DEMO_SEED_SETTING, DEMO_SEED_VERSION, resetDemo } from "@/features/demo/seed";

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
  if (process.env.DEMO_MODE === "true") {
    const [{ n }] = (await db.select({ n: count() }).from(schema.users)) as [{ n: number }];
    const [v] = await db
      .select()
      .from(schema.appSettings)
      .where(eq(schema.appSettings.key, DEMO_SEED_SETTING))
      .limit(1);
    // Isi ulang data demo bila kosong atau versi seed berubah (mis. setelah aturan kebun baru).
    if (n === 0 || v?.value !== DEMO_SEED_VERSION) {
      await resetDemo(db);
      console.log(`[prepare] Data demo diisi ulang (versi ${DEMO_SEED_VERSION}).`);
    }
  }
  await sql.end();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
