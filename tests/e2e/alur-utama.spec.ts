import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, username: string) {
  await page.goto("/masuk");
  await page.locator(`main form:has(input[value="${username}"]) button`).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"));
}

/** Alur: tiket → kelas → ide → karya → kurasi → rapor (SPEC §15 M9). */
test("alur utama petani sampai rapor terbit", async ({ page }) => {
  // 1. Tiket dengan sedekah
  await login(page, "ahmad");
  await page.goto("/seminar/indahkan-lukamu");
  await page.getByRole("button", { name: "Daftar seminar" }).click();
  await expect(page.getByText("Data dari akun Thālib")).toBeVisible();
  await page.locator("#f-pekerjaan").selectOption("Karyawan");
  await page.locator("#f-sumber").selectOption("YouTube");
  await page.getByText("Belum", { exact: true }).click();
  await page.getByText("Saya paham tiket hangus").click();
  await page.getByRole("button", { name: "Lanjut" }).click();
  await page.getByText("Rp25.000").click();
  await expect(page.getByText("Madrasah Al-Fatih, disalurkan melalui Tarahum")).toBeVisible();
  await page.getByRole("button", { name: "Lanjut" }).click();
  await page.getByRole("button", { name: "Lanjut ke pembayaran sedekah" }).click();
  await page.waitForURL(/\/demo\/bayar\//);
  await page.getByRole("button", { name: "Berhasil" }).click();
  await page.getByRole("link", { name: "Lihat e-tiket" }).click();
  await expect(page.getByText("Aktif", { exact: true })).toBeVisible();
  await expect(page.getByText("undangan khusus")).toBeVisible();

  // 2. Kelas
  await page.goto("/kelas/indahkan-lukamu");
  const bayar = page.getByRole("button", { name: "Bayar sekarang" });
  await expect(bayar).toBeDisabled();
  await page.getByText("tidak dapat di-refund").click();
  await page.getByText("data kelas saya masuk analitik").click();
  await bayar.click();
  await page.waitForURL(/\/demo\/bayar\//);
  await page.getByRole("button", { name: "Berhasil" }).click();
  await page.getByRole("link", { name: "Masuk kelas" }).click();
  await expect(page.getByText("Kamu memasuki Kursi Hikmah")).toBeVisible();

  // 3. Ide → benih
  await page.goto("/demo/kursi-hikmah/indahkan-lukamu");
  await page.locator("#ayat").fill("QS Al-Insyirah: 5–6");
  await page.locator("#bidang").selectOption("psikologi");
  await page.getByRole("button", { name: "Kirim ide" }).click();
  await expect(page.getByText("Terkirim ke Tabur.")).toBeVisible();

  await page.goto("/kebun");
  await page.getByRole("button", { name: /^Petak 2:/ }).click();
  await page.getByRole("button", { name: "Tanam di petak 2" }).click();
  await expect(page.getByText("Benih ditanam")).toBeVisible();

  // 4. Karya → buah
  await page.goto("/demo/kursi-hikmah/indahkan-lukamu");
  await page.locator("#judul").fill("Kemudahan Setelah Kesulitan");
  await page.locator("#isi").fill("Isi karya uji.");
  await page.getByRole("button", { name: "Kumpulkan karya" }).click();
  await expect(page.getByText("Terkirim ke Tabur.")).toBeVisible();
  await page.goto("/kebun");
  await expect(page.getByRole("link", { name: "Kemudahan Setelah Kesulitan" })).toBeVisible();

  // 5. Mentor: pilih karya, lengkapi catatan, kirim
  await login(page, "mentor-hasan");
  await page.goto("/mentor");
  const kartu = page.locator("li", { has: page.getByRole("link", { name: "Kemudahan Setelah Kesulitan" }) }).first();
  await kartu.getByRole("button", { name: "Pilih" }).click();
  await expect(kartu.getByRole("button", { name: /Dipilih/ })).toBeVisible();
  const notes = page.locator("textarea[name=note]");
  for (let i = 0; i < (await notes.count()); i++) {
    const t = notes.nth(i);
    if (!(await t.inputValue()).trim()) {
      await t.fill(`Catatan uji ${i}`);
      await t.locator("xpath=ancestor::form").getByRole("button", { name: "Simpan catatan" }).click();
      await expect(t.locator("xpath=ancestor::form").getByText("Tersimpan.")).toBeVisible();
    }
  }
  await page.reload();
  await page.getByRole("button", { name: "Kirim ke pengampu" }).click();
  await expect(page.getByText("Sudah dikirim ke pengampu")).toBeVisible();

  // 6. Pengampu: pilih & tetapkan
  await login(page, "pengampu");
  await page.goto("/pengampu");
  const pick = page.locator("li", { hasText: "Kemudahan Setelah Kesulitan" }).getByRole("button", { name: "Pilih" });
  await pick.click();
  await expect(
    page.locator("li", { hasText: "Kemudahan Setelah Kesulitan" }).getByRole("button", { name: /Dipilih/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Tetapkan" }).click();
  await expect(page.getByText("Sudah ditetapkan")).toBeVisible();

  // 7. Rapor terbit untuk petani
  await login(page, "ahmad");
  await page.goto("/rapor/indahkan-lukamu");
  await expect(page.getByRole("heading", { name: "Catatan mentor" })).toBeVisible();
  await expect(page.getByText("Pilihan pengampu")).toBeVisible();
  await page.goto("/notifikasi");
  await expect(page.getByText("Rapor terbit").first()).toBeVisible();
});

test("petani tidak bisa membuka dashboard owner/host", async ({ page }) => {
  await login(page, "faiz");
  for (const path of ["/owner", "/host", "/mentor", "/pengampu"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/akses-ditolak/);
  }
});
