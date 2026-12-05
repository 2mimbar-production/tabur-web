import { expect, test, type Page } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";

async function login(page: Page, username: string) {
  await page.goto("/masuk");
  await page.locator(`main form:has(input[value="${username}"]) button`).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"));
}

// PNG 1×1 hijau
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

/** Keputusan #86: host membuat seminar dari dashboard tanpa mengubah kode, petani langsung bisa mengambil tiket. */
test("host membuat seminar lengkap, petani mengambil tiketnya", async ({ browser }) => {
  const host = await browser.newPage();
  await login(host, "host");
  await host.goto("/host?tab=acara");
  await host.getByRole("link", { name: /Seminar baru/ }).click();

  const judul = `Seminar E2E ${Date.now().toString(36)}`;
  await host.getByLabel("Judul", { exact: true }).fill(judul);
  await host.getByLabel("Pembicara", { exact: true }).fill("Ustadz Budi Ashari");
  const file = path.join(os.tmpdir(), "sampul-e2e.png");
  fs.writeFileSync(file, PNG);
  await host.locator("input[type=file]").setInputFiles(file);
  await expect(host.locator('img[src^="/api/gambar/"]')).toBeVisible();
  await host.getByLabel("Deskripsi", { exact: true }).fill("Paragraf satu.\n\nParagraf dua.");
  await host.getByRole("button", { name: /Tambah sesi/ }).click();
  await host.getByLabel("Jam 1", { exact: true }).fill("08.00");
  await host.getByLabel("Sesi 1", { exact: true }).fill("Bedah tema");
  await host.getByLabel("Tanggal dan jam mulai").fill("2026-12-20T08:00");
  await host.getByLabel("Kuota tiket").fill("50");

  await host.getByRole("button", { name: /Tambah pertanyaan/ }).click();
  const baru = host.locator("li", { has: host.getByText("Jenis jawaban") }).last();
  await baru.getByLabel("Pertanyaan", { exact: true }).fill("Ukuran kaos");
  await baru.getByLabel("Jenis jawaban").selectOption("radio");
  await baru.getByLabel("Pilihan (satu per baris)").fill("S\nM\nL");
  await baru.getByLabel("Wajib diisi").check();
  await host.getByLabel("Status", { exact: true }).selectOption("buka");
  await host.getByRole("button", { name: "Buat", exact: true }).click();
  await host.waitForURL(/\/host\/acara\/seminar\/[0-9a-f-]{36}\?baru=1/);
  await expect(host.getByText("Acara dibuat.")).toBeVisible();
  const pesertaUrl = host.url().replace(/\?.*$/, "") + "/peserta";
  const laman = await host.getByRole("link", { name: "Lihat laman" }).getAttribute("href");

  // Kuota di bawah 1 ditolak browser sebelum terkirim; isian host tetap ada
  await host.getByLabel("Kuota tiket").fill("0");
  await host.getByLabel("Tema", { exact: true }).fill("Tema yang tidak boleh hilang");
  await host.getByRole("button", { name: "Simpan", exact: true }).click();
  expect(await host.locator("#capacity").evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(false);
  await expect(host.getByLabel("Tema", { exact: true })).toHaveValue("Tema yang tidak boleh hilang");
  await host.getByLabel("Kuota tiket").fill("50");
  await host.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(host.getByText("Tersimpan. Laman publik sudah diperbarui.")).toBeVisible();

  // Petani melihat laman dan mengambil tiket dengan pertanyaan baru
  const tani = await browser.newPage();
  await login(tani, "maryam");
  await tani.goto(laman!);
  await expect(tani.getByRole("heading", { level: 1, name: judul })).toBeVisible();
  await expect(tani.getByText("Bedah tema")).toBeVisible();
  await expect(tani.getByText("20 Desember 2026 pukul 08.00")).toBeVisible();
  await tani.getByRole("button", { name: "Daftar seminar" }).click();
  await tani.getByRole("radiogroup", { name: "Tahu Tabur dari mana?" }).getByText("Teman", { exact: true }).click();
  await tani
    .getByRole("radiogroup", { name: "Pernah ikut kajian Ustadz Budi?" })
    .getByText("Rutin", { exact: true })
    .click();
  await tani.locator("#f-pekerjaan").selectOption("Kesehatan");
  await tani.getByRole("radiogroup", { name: "Ukuran kaos" }).getByText("M", { exact: true }).click();
  await tani.getByText("Saya paham tiket hangus").click();
  await tani.getByRole("button", { name: "Lanjut" }).click();
  await tani.getByText("Nanti saja", { exact: true }).click();
  await tani.getByRole("button", { name: "Lanjut" }).click();
  await tani.getByRole("button", { name: "Ambil tiket" }).click();
  await expect(tani.getByText("Aktif", { exact: true })).toBeVisible();

  // Galat server (kelas dibuka tanpa harga) tidak menghapus isian host
  await host.goto("/host/acara/kelas/baru");
  await host.getByLabel("Judul", { exact: true }).fill("Kelas E2E tanpa harga");
  await host.getByLabel("Status", { exact: true }).selectOption("buka");
  await host.getByRole("button", { name: "Buat", exact: true }).click();
  await expect(
    host
      .getByText(/harga/i)
      .filter({ hasText: /dulu|isi/i })
      .first(),
  ).toBeVisible();
  await expect(host.getByLabel("Judul", { exact: true })).toHaveValue("Kelas E2E tanpa harga");

  // Host melihat Maryam di tabel peserta
  await host.goto(pesertaUrl);
  await expect(host.getByRole("cell", { name: "Maryam Baru" })).toBeVisible();
});
