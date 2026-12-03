import { chromium, expect, test, type Page } from "@playwright/test";
import { cameraLaunch, qrVideo } from "./qr-video";

/** Laman panitia (SPEC §6.1a): scan QR dari kamera palsu berisi QR e-tiket. */

async function login(page: Page, username: string) {
  await page.goto("/masuk");
  await page.locator(`main form:has(input[value="${username}"]) button`).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"));
}

/** Peramban terpisah dengan kamera palsu yang menampilkan QR satu kode tiket. */
async function cameraPage(baseURL: string | undefined, code: string) {
  const browser = await chromium.launch(cameraLaunch(qrVideo(code)));
  const context = await browser.newContext({ baseURL, permissions: ["camera"] });
  const page = await context.newPage();
  return { page, close: () => browser.close() };
}

test("scan tiket sah: hijau lalu kuning saat dipindai ulang", async ({ baseURL }) => {
  // TBR-DEMO06 milik Aisyah Nur, berstatus aktif di data demo.
  const { page, close } = await cameraPage(baseURL, "TBR-DEMO06");
  try {
    await login(page, "panitia");
    await page.goto("/panitia");
    await page.waitForURL(/\/panitia\/indahkan-lukamu$/);
    const hijau = page.locator('[data-hasil="hijau"]');
    await expect(hijau).toBeVisible({ timeout: 20_000 });
    await expect(hijau).toContainText("Silakan masuk");
    await expect(hijau).toContainText("Aisyah Nur");
    await expect(hijau).toBeHidden({ timeout: 10_000 });
    // QR masih di depan kamera: setelah jeda, terbaca lagi sebagai "Sudah masuk".
    const kuning = page.locator('[data-hasil="kuning"]');
    await expect(kuning).toBeVisible({ timeout: 20_000 });
    await expect(kuning).toContainText("Sudah masuk");
    await expect(kuning).toContainText("oleh Panitia Tabur");
    // Privasi: tidak ada email atau WhatsApp di laman panitia.
    await expect(page.locator("body")).not.toContainText("@contoh.test");
    await expect(page.locator("body")).not.toContainText("0800-");
  } finally {
    await close();
  }
});

test("scan tiket hangus: merah, tidak berlaku", async ({ baseURL }) => {
  const { page, close } = await cameraPage(baseURL, "TBR-DEMO11");
  try {
    await login(page, "panitia");
    await page.goto("/panitia/indahkan-lukamu");
    const merah = page.locator('[data-hasil="merah"]');
    await expect(merah).toBeVisible({ timeout: 20_000 });
    await expect(merah).toContainText("Tidak berlaku");
    await expect(merah).toContainText("Tiket sudah hangus.");
  } finally {
    await close();
  }
});

test("cari manual: tandai hadir lalu batalkan", async ({ page }) => {
  await login(page, "panitia");
  await page.goto("/panitia/indahkan-lukamu");
  await page.getByPlaceholder("Kode tiket atau nama").fill("Umar");
  await page.getByRole("button", { name: "Tandai hadir" }).click();
  const hijau = page.locator('[data-hasil="hijau"]');
  await expect(hijau).toContainText("Umar Fadhil");
  await hijau.click();
  page.once("dialog", (d) => d.accept());
  await page.locator("li", { hasText: "Umar Fadhil" }).getByRole("button", { name: "Batalkan" }).first().click();
  await expect(page.getByText("Check-in Umar Fadhil dibatalkan.")).toBeVisible();
});

test("akun yang bukan panitia ditolak", async ({ page }) => {
  await login(page, "faiz");
  await page.goto("/panitia/indahkan-lukamu");
  await expect(page).toHaveURL(/\/akses-ditolak/);
  const res = await page.request.get("/api/panitia/indahkan-lukamu");
  expect(res.status()).toBe(403);
});

test("host: tab Panitia dan Kehadiran", async ({ page }) => {
  await login(page, "host");
  await page.goto("/host?tab=panitia");
  await expect(page.locator("#isi").getByText("Panitia Tabur")).toBeVisible();
  await page.getByPlaceholder("Cari akun (nama atau email)").fill("maryam");
  await page.getByRole("button", { name: "Cari", exact: true }).click();
  await page.locator("li", { hasText: "Maryam Baru" }).getByRole("button", { name: "Tambah" }).click();
  await expect(page.getByText("Panitia ditambahkan.")).toBeVisible();
  await page.goto("/host?tab=kehadiran");
  await expect(page.getByRole("heading", { name: "Daftar hadir" })).toBeVisible();
  await expect(page.locator("#isi").getByText("Aisyah Nur").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pertanyaan untuk Ustadz Budi" })).toBeVisible();
});

test("offline: pindaian diantrekan lalu terkirim saat online", async ({ page, context }) => {
  await login(page, "panitia");
  await page.goto("/panitia/indahkan-lukamu");
  // Tunggu daftar tiket tersimpan di HP (total > 0), baru putus jaringan.
  await expect(page.getByTestId("penghitung")).toContainText(/\/\s*[1-9]/);
  await context.setOffline(true);
  await page.getByPlaceholder("Kode tiket atau nama").fill("Dimas");
  await page.getByRole("button", { name: "Tandai hadir" }).click();
  const hijau = page.locator('[data-hasil="hijau"]');
  await expect(hijau).toContainText("Dimas Saputra");
  await hijau.click();
  await expect(page.getByText("Offline · 1 menunggu dikirim")).toBeVisible();
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByText(/menunggu dikirim/)).toBeHidden({ timeout: 15_000 });
  // Tercatat di server.
  const res = await page.request.get("/api/panitia/indahkan-lukamu");
  const data = (await res.json()) as { tickets: { name: string; status: string; checkedInByName: string }[] };
  expect(data.tickets.find((t) => t.name === "Dimas Saputra")).toMatchObject({
    status: "hadir",
    checkedInByName: "Panitia Tabur",
  });
});
