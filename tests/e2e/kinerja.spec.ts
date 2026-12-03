import { expect, test } from "@playwright/test";

/**
 * Regresi "lag setelah simpan": menyimpan di dashboard host tidak boleh memicu
 * prefetch ulang semua tautan menu (setiap prefetch = satu render serverless + query DB).
 */
test("simpan detail seminar di dashboard host tidak memicu banjir request", async ({ page }) => {
  await page.goto("/masuk");
  await page.locator('main form:has(input[value="owner"]) button').click();
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"));
  await page.goto("/host?tab=konten");
  await page.waitForLoadState("networkidle");

  const form = page
    .locator("form")
    .filter({ has: page.locator('input[name="venue"]') })
    .first();
  await form.locator('input[name="venue"]').fill("Masjid Contoh (contoh)");
  const rsc: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("_rsc=")) rsc.push(r.url());
  });
  await form.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(form.getByText("Tersimpan.")).toBeVisible();
  await page.waitForTimeout(2000);
  expect(rsc, rsc.join("\n")).toHaveLength(0);

  // Navigasi tetap jalan tanpa prefetch.
  await page.getByRole("navigation", { name: "Menu utama" }).first().getByRole("link", { name: "Kelas" }).click();
  await page.waitForURL(/\/kelas$/);
});
