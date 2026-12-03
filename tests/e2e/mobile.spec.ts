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
