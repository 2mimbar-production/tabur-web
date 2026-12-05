import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { env } from "@/lib/env";
import { getSetting, setSetting } from "@/features/owner/admin";
import { jalankanTugasHarian } from "@/features/jobs/harian";
import { track } from "@/lib/analytics";

export const JAM_DEMO_SETTING = "demo_jam_maju_hari";
export const JAM_DEMO_MAKS_HARI = 60;

/**
 * Jam demo: "memajukan waktu N hari" dengan menggeser MUNDUR semua kolom waktu di skema public
 * sebanyak N hari, lalu menjalankan tugas harian. Hasilnya sama dengan N hari berlalu, tanpa
 * mengubah `new Date()` di logika dan tanpa jam palsu di produksi (keputusan #91).
 * Hanya aktif bila DEMO_MODE.
 */
export async function majukanWaktu(hari: number, actorId: string | null) {
  if (!env.demoMode) throw new Error("Jam demo hanya untuk mode demo");
  const n = Math.trunc(hari);
  if (!(n >= 1 && n <= JAM_DEMO_MAKS_HARI)) throw new Error(`Hari harus 1–${JAM_DEMO_MAKS_HARI}`);
  const cols = (await db.execute(sql`
    select table_name, column_name from information_schema.columns
    where table_schema = 'public' and data_type in ('timestamp with time zone', 'timestamp without time zone', 'date')
    order by table_name, column_name
  `)) as unknown as
    { rows?: { table_name: string; column_name: string }[] } | { table_name: string; column_name: string }[];
  const rows = Array.isArray(cols) ? cols : (cols.rows ?? []);
  const perTabel = new Map<string, string[]>();
  for (const r of rows) {
    if (!/^[a-z_][a-z0-9_]*$/.test(r.table_name) || !/^[a-z_][a-z0-9_]*$/.test(r.column_name)) continue;
    perTabel.set(r.table_name, [...(perTabel.get(r.table_name) ?? []), r.column_name]);
  }
  await db.transaction(async (tx) => {
    for (const [tabel, kolom] of perTabel) {
      const set = kolom.map((c) => `"${c}" = "${c}" - interval '${n} days'`).join(", ");
      await tx.execute(sql.raw(`update "${tabel}" set ${set}`));
    }
  });
  const total = (await getSetting<number>(JAM_DEMO_SETTING, 0)) + n;
  await setSetting(JAM_DEMO_SETTING, total);
  const tugas = await jalankanTugasHarian();
  await track("demo.clock_advanced", { hari: n, total }, actorId);
  return { total, tugas };
}

export async function jamDemoTotal() {
  return env.demoMode ? getSetting<number>(JAM_DEMO_SETTING, 0) : 0;
}
