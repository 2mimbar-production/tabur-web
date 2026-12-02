import { config } from "dotenv";
config({ path: ".env.local" });
config();
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { resetDemo } from "@/features/demo/seed";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diisi");
  const sql = postgres(url, { max: 1, prepare: false });
  const db = drizzle(sql, { schema });
  await resetDemo(db);
  await sql.end();
  console.log("Seed demo selesai.");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
