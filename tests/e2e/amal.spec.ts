import { expect, test, type Page } from "@playwright/test";

/** Tabur Amal Club (SPEC §7.4): program dari host, donasi di (tiruan) Tarahum, angka diperbarui otomatis. */

async function login(page: Page, username: string) {
  await page.goto("/masuk");
  await page.locator(`main form:has(input[value="${username}"]) button`).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"));
}

const angka = async (page: Page) =>
  Number(((await page.getByTestId("terkumpul").textContent()) ?? "").replace(/\D/g, ""));

test("daftar program: hanya program tampil, lengkap dengan target, persentase, dan tombol Beramal Sekarang", async ({
  page,
}) => {
  await page.goto("/amal-club");
  const kartu = page.locator("[data-program]");
  await expect(kartu).toHaveCount(2);
  await expect(page.locator('[data-program="wakaf-asrama-putra"]')).toContainText("Beramal Sekarang");
  await expect(page.locator('[data-program="wakaf-asrama-putra"]').getByRole("progressbar")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Wakaf Sumur Desa");
});

test("Beramal Sekarang membuka fundraiser; donasi berhasil menambah dana tanpa muat ulang, donasi gagal tidak", async ({
  page,
  context,
}) => {
  await page.goto("/amal-club/wakaf-asrama-putra");
  const awal = await angka(page);
  expect(awal).toBeGreaterThan(0);

  const tab = await context.newPage();
  await tab.goto("/amal-club/wakaf-asrama-putra");
  await tab.getByRole("link", { name: "Beramal Sekarang" }).first().click();
  await tab.waitForURL(/\/demo\/tarahum\/FR-DEMO-ASRAMA/);

  // Gagal dulu: tidak mengubah angka.
  await tab.getByRole("button", { name: "Simulasikan gagal" }).click();
  await tab.waitForURL(/hasil=gagal/);

  // Lalu berhasil (nominal bawaan Rp100.000).
  await tab.getByRole("button", { name: "Bayar (tiruan)" }).click();
  await tab.waitForURL(/hasil=berhasil/);

  // Halaman pertama tidak dimuat ulang; angka diperbarui lewat polling.
  await expect.poll(() => angka(page), { timeout: 25_000 }).toBe(awal + 100_000);
});

test("host membuat program baru dan program langsung tampil di Amal Club", async ({ page }) => {
  await login(page, "host");
  await page.goto("/host?tab=amal");
  await page.locator("#am-title-baru").fill("Wakaf Uji E2E");
  await page.locator("#am-target-baru").fill("20000000");
  await page.locator("#am-status-baru").selectOption("tampil");
  await page.locator("#am-url-baru").fill("/demo/tarahum/FR-E2E");
  await page.locator("#am-fid-baru").fill("FR-E2E");
  await page.locator("#am-ms-baru").fill("Tahap awal | 5.000.000");
  await page.getByRole("button", { name: "Simpan program" }).last().click();
  await expect(page.getByText("Program tersimpan.")).toBeVisible();

  await page.goto("/amal-club");
  await expect(page.locator('[data-program="wakaf-uji-e2e"]')).toBeVisible();
  const res = await page.request.get("/amal-club/wakaf-uji-e2e/beramal", { maxRedirects: 0 });
  expect(res.status()).toBe(303);
  expect(res.headers()["location"]).toContain("/demo/tarahum/FR-E2E");
});
