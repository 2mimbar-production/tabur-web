import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, username: string) {
  await page.goto("/masuk");
  await page.locator(`main form:has(input[value="${username}"]) button`).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"));
}

/** Keputusan #88: host mengirim pengumuman di forum → tersemat + notifikasi ke peserta kelas. */
test("host mengirim pengumuman di forum, petani menerimanya", async ({ browser }) => {
  const host = await browser.newPage();
  await login(host, "host");
  await host.goto("/chat");
  await host
    .getByRole("button", { name: /forum-umum/ })
    .first()
    .click();
  const isi = `Live tadabbur Kamis 20.00 WIB (${Date.now().toString(36)})`;
  await host.getByText("Kirim sebagai pengumuman").click();
  await expect(host.getByText("Disematkan di forum dan dikirim ke HP semua peserta kelas.")).toBeVisible();
  await host.getByPlaceholder("Tulis pengumuman…").fill(isi);
  await host.getByRole("button", { name: "Kirim pengumuman" }).click();
  await expect(host.getByText(/Pengumuman terkirim ke \d+ orang\./)).toBeVisible();
  await expect(host.getByPlaceholder("Tulis pesan…")).toBeVisible(); // kembali ke pesan biasa

  const tani = await browser.newPage();
  await login(tani, "nadia");
  await tani.goto("/notifikasi");
  await expect(tani.getByText("Pengumuman Indahkan Lukamu").first()).toBeVisible();
  await tani.goto("/chat");
  await tani
    .getByRole("button", { name: /forum-umum/ })
    .first()
    .click();
  const pesan = tani.locator("article", { hasText: isi });
  await expect(pesan.getByText("Pengumuman", { exact: true })).toBeVisible();
  await expect(tani.getByText(`Pengumuman: ${isi}`)).toBeVisible();
  // Petani tidak punya pilihan pengumuman
  await expect(tani.getByText("Kirim sebagai pengumuman")).toHaveCount(0);
});
