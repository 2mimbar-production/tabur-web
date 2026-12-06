import { expect, test } from "@playwright/test";

/** Semua halaman utama nyaman di lebar 360 px: tanpa gulir horizontal, bilah bawah tampil. */
const PATHS = [
  "/",
  "/panen-terbaik",
  "/seminar/indahkan-lukamu",
  "/kelas",
  "/kelas/indahkan-lukamu",
  "/kebun",
  "/amal-club",
  "/amal-club/wakaf-asrama-putra",
  "/toko",
  "/akun",
  "/chat",
  "/rapor/indahkan-lukamu",
];

test("halaman utama di 360 px", async ({ page }) => {
  await page.goto("/masuk");
  await page.locator('main form:has(input[value="nadia"]) button').click();
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"));
  for (const p of PATHS) {
    await page.goto(p);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(w, p).toBeLessThanOrEqual(360);
    await expect(page.getByRole("navigation", { name: "Menu utama" }).last()).toBeVisible();
  }
});

/** Dashboard dan editor acara host di 360 px: tabel boleh digeser di dalam kotaknya, halaman tidak. */
test("editor acara dan kelompok host di 360 px", async ({ page }) => {
  await page.goto("/masuk");
  await page.locator('main form:has(input[value="host"]) button').click();
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"));
  await page.goto("/host?tab=acara");
  const ubah = await page.getByRole("link", { name: "Ubah" }).first().getAttribute("href");
  await page.goto("/host?tab=kelompok");
  const atur = await page.getByRole("link", { name: "Atur kelompok" }).first().getAttribute("href");
  const fase = await page.getByRole("link", { name: "Fase kelas" }).first().getAttribute("href");
  for (const p of [
    "/host?tab=acara",
    "/host/acara/seminar/baru",
    "/host/acara/kelas/baru",
    ubah!,
    `${ubah}/peserta`,
    "/host?tab=kelompok",
    atur!,
    fase!,
    "/kelas/indahkan-lukamu/pertanyaan",
    "/mentor",
    "/pengampu",
  ]) {
    await page.goto(p);
    if (p === "/host/acara/seminar/baru") {
      await page.getByRole("button", { name: /Tambah sesi/ }).click();
      await page.getByRole("button", { name: /Tambah pertanyaan/ }).click();
    }
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(w, p).toBeLessThanOrEqual(360);
  }
});

/** Ruang kelas peserta (fase) dan Kursi Hikmah tiruan di 360 px. */
test("ruang kelas peserta di 360 px", async ({ page }) => {
  await page.goto("/masuk");
  await page.locator('main form:has(input[value="nadia"]) button').click();
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"));
  for (const p of [
    "/kelas/indahkan-lukamu",
    "/kelas/indahkan-lukamu?fase=materi",
    "/demo/kursi-hikmah/indahkan-lukamu",
  ]) {
    await page.goto(p);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(w, p).toBeLessThanOrEqual(360);
  }
});
