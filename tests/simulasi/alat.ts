import fs from "node:fs";
import path from "node:path";
import { expect, type Browser, type Page } from "@playwright/test";

/** Temuan simulator: hambatan yang tidak menghentikan siklus, dicatat untuk docs/temuan-simulasi.md. */
export type Temuan = { langkah: string; peran: string; prioritas: "P1" | "P2" | "P3"; temuan: string };

export const temuan: Temuan[] = [];
/** Halaman tiap peran; difoto bila siklus berhenti. */
export const halaman = new Map<string, Page>();
const galat: string[] = [];

export function catat(langkah: string, peran: string, prioritas: Temuan["prioritas"], isi: string) {
  temuan.push({ langkah, peran, prioritas, temuan: isi });
  console.log(`  ⚑ [${prioritas}] ${langkah} · ${peran}: ${isi}`);
}

/**
 * Pemeriksaan lunak: bila harapan tidak terpenuhi, catat sebagai temuan dan lanjutkan siklus.
 * Dipakai untuk hal yang diharapkan peran tetapi tidak wajib supaya siklus jalan (notifikasi, tautan, keterangan).
 */
export async function harap(
  langkah: string,
  peran: string,
  prioritas: Temuan["prioritas"],
  isi: string,
  cek: () => Promise<unknown>,
) {
  try {
    await cek();
    return true;
  } catch {
    catat(langkah, peran, prioritas, isi);
    return false;
  }
}

/** Satu peran = satu konteks peramban yang tetap masuk sepanjang siklus. Galat konsol dan HTTP 5xx dicatat. */
export async function peran(browser: Browser, username: string) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  page.on("pageerror", (e) => galat.push(`[${username}] ${page.url()} pageerror: ${e.message.slice(0, 160)}`));
  page.on("response", (r) => {
    if (r.status() >= 500) galat.push(`[${username}] HTTP ${r.status()} ${new URL(r.url()).pathname}`);
  });
  halaman.set(username, page);
  await page.goto("/masuk");
  await page.locator(`main form:has(input[value="${username}"]) button`).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"));
  return page;
}

/** Ada notifikasi dengan judul ini di /notifikasi. */
export async function adaNotifikasi(page: Page, judul: string | RegExp) {
  await page.goto("/notifikasi");
  await expect(page.locator("main").getByText(judul).first()).toBeVisible({ timeout: 5_000 });
}

export async function fotoSemua() {
  const dir = path.join("test-results", "simulasi");
  fs.mkdirSync(dir, { recursive: true });
  for (const [nama, p] of halaman)
    await p.screenshot({ path: path.join(dir, `gagal-${nama}.png`), fullPage: true }).catch(() => {});
}

export function simpanHasil() {
  for (const g of new Set(galat)) catat("Umum", "sistem", "P1", `Galat saat simulasi: ${g}`);
  const dir = path.join("test-results", "simulasi");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "temuan.json"), JSON.stringify(temuan, null, 2));
  console.log(`\nSimulasi selesai: ${temuan.length} temuan → ${path.join(dir, "temuan.json")}`);
}
