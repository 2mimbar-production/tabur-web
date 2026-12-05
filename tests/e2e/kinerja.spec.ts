import { expect, test } from "@playwright/test";

/**
 * Regresi "lag setelah simpan": menyimpan di editor acara host tidak boleh memicu
 * prefetch ulang semua tautan menu (setiap prefetch = satu render serverless + query DB).
 */
test("simpan detail seminar di editor acara host tidak memicu banjir request", async ({ page }) => {
  await page.goto("/masuk");
  await page.locator('main form:has(input[value="owner"]) button').click();
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"));
  await page.goto("/host?tab=acara");
  await page.getByRole("link", { name: "Ubah" }).first().click();
  await page.waitForURL(/\/host\/acara\/seminar\//);
  await page.waitForLoadState("networkidle");

  await page.getByLabel("Tempat", { exact: true }).fill("Masjid Contoh (contoh)");
  const rsc: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("_rsc=")) rsc.push(r.url());
  });
  await page.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(page.getByText("Tersimpan. Laman publik sudah diperbarui.")).toBeVisible();
  await page.waitForTimeout(2000);
  expect(rsc, rsc.join("\n")).toHaveLength(0);

  // Navigasi tetap jalan tanpa prefetch.
  await page.getByRole("navigation", { name: "Menu utama" }).first().getByRole("link", { name: "Kelas" }).click();
  await page.waitForURL(/\/kelas$/);
});
