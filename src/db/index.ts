import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const url = process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/tabur";

const globalForDb = globalThis as unknown as { __taburPool?: Pool };

/**
 * Klien runtime memakai `pg` (node-postgres), bukan postgres-js.
 *
 * Insiden 3 Des 2026 (docs/keputusan.md #75): postgres-js memipakan beberapa query di satu
 * koneksi. Transaction pooler Supabase (Supavisor) kadang meneruskan hanya potongan awal
 * pesan, sehingga backend Postgres menunggu selamanya (state active/ClientRead). Slot pooler
 * habis dan seluruh situs menggantung sampai batas 300 detik Vercel. `pg` tidak pernah
 * memipakan: satu klien menjalankan satu query sampai selesai.
 *
 * - Tanpa prepared statement bernama (aman untuk pooler mode transaction).
 * - idleTimeoutMillis: koneksi menganggur dilepas, connectionTimeoutMillis: gagal cepat.
 * - attachDatabasePool: di Vercel, fungsi tetap hidup sampai koneksi menganggur ditutup,
 *   sehingga tidak ada koneksi yang "dibekukan" sambil memegang slot pooler.
 */
/**
 * `pg` membaca `sslmode=require` sebagai verifikasi sertifikat penuh, sedangkan postgres-js
 * (dan libpq) hanya mengenkripsi. Samakan perilakunya: enkripsi tanpa verifikasi CA,
 * kecuali URL meminta `verify-full`/`verify-ca`.
 */
function connectionConfig(raw: string) {
  const u = new URL(raw);
  const mode = u.searchParams.get("sslmode");
  if (!mode || mode === "disable" || mode.startsWith("verify")) return { connectionString: raw };
  u.searchParams.delete("sslmode");
  return { connectionString: u.toString(), ssl: { rejectUnauthorized: false } };
}

function createPool() {
  const p = new Pool({
    ...connectionConfig(url),
    max: Number(process.env.DB_POOL_MAX ?? 5),
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 10_000,
  });
  // Koneksi yang putus dari sisi server tidak boleh menjatuhkan proses.
  p.on("error", (e) => console.error("[db] koneksi pool error", e.message));
  if (process.env.VERCEL) attachDatabasePool(p);
  return p;
}

export const pool = globalForDb.__taburPool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.__taburPool = pool;

export const db = drizzle(pool, { schema });
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export { schema };
