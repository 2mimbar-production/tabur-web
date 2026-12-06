import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, username: string) {
  await page.goto("/masuk");
  await page.locator(`main form:has(input[value="${username}"]) button`).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"));
}

/** Fase kelas (keputusan #104): panel host, ruang kelas peserta, dan Kursi Hikmah tiruan terkunci per fase. */
test("ruang kelas peserta dan Kursi Hikmah tiruan mengikuti fase", async ({ page }) => {
  // Seed: kelas contoh di Fase 5 · Kurasi (atau sudah Panen bila alur utama berjalan lebih dulu)
  await login(page, "nadia");
  await page.goto("/kelas/indahkan-lukamu");
  const nav = page.getByRole("navigation", { name: "Fase kelas" });
  await expect(nav.getByRole("link", { name: /Perkenalan/ })).toBeVisible();
  await expect(page.getByText("Sedang berjalan")).toBeVisible();

  // Membuka lagi fase lampau
  await nav.getByRole("link", { name: /Mendengarkan materi/ }).click();
  await expect(page.getByRole("heading", { name: "Simak materi kelas" })).toBeVisible();
  await expect(page.getByText(/video disimak/)).toBeVisible();
  await page.getByRole("link", { name: "Kembali ke fase sekarang" }).click();
  await expect(page.getByText("Sudah lewat")).toHaveCount(0);

  // Kursi Hikmah tiruan: pengumpulan karya ditutup setelah Menulis karya
  await page.goto("/demo/kursi-hikmah/indahkan-lukamu");
  await expect(page.getByText("Karya kelas dikirim saat Fase 4b · Menulis karya dibuka host.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Kumpulkan karya" })).toHaveCount(0);
});

test("host: panel Fase kelas menampilkan fase, daftar periksa, dan riwayat", async ({ page }) => {
  await login(page, "host");
  await page.goto("/host?tab=kelompok");
  await page
    .getByRole("row", { name: /Indahkan Lukamu/ })
    .getByRole("link", { name: "Fase kelas" })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: /Fase kelas · Indahkan Lukamu/ })).toBeVisible();
  // Alur utama bisa sudah menetapkan kelas (Panen); patokan pekan dan penyelesaian hanya tampil sebelum Panen.
  const kini = await page.locator('main ol li[aria-current="step"]').innerText();
  if (kini !== "Panen") {
    await expect(page.getByText(/Pekan ke-\d+ dari patokan 8 pekan/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Penyelesaian fase" })).toBeVisible();
    await expect(page.getByRole("row", { name: /Kelompok 1 Mentor Hasan \d+ \/ \d+/ })).toBeVisible();
  }
  await expect(page.getByRole("heading", { name: "Riwayat fase" })).toBeVisible();
  await expect(
    page
      .getByRole("table")
      .getByText(/Menulis karya/)
      .first(),
  ).toBeVisible();
});
