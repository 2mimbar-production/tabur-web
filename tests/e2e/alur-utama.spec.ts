import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, username: string) {
  await page.goto("/masuk");
  await page.locator(`main form:has(input[value="${username}"]) button`).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"));
}

/** Alur: tiket → kelas → ide → karya (pohon) → kurasi → rapor + buah emas (SPEC §15 M9). */
test("alur utama petani sampai rapor terbit", async ({ page }) => {
  // 1. Tiket dengan sedekah
  await login(page, "ahmad");
  await page.goto("/seminar/indahkan-lukamu");
  await page.getByRole("button", { name: "Daftar seminar" }).click();
  await expect(page.getByText("Data dari akun Thālib")).toBeVisible();
  const sumber = page.getByRole("radiogroup", { name: "Tahu Tabur dari mana?" });
  await sumber.getByText("Lainnya", { exact: true }).click();
  await page.getByLabel("Tahu Tabur dari mana?: Lainnya").fill("Radio dakwah");
  await page
    .getByRole("radiogroup", { name: "Pernah ikut kajian Ustadz Budi?" })
    .getByText("Belum", { exact: true })
    .click();
  await page.locator("#f-pekerjaan").selectOption("Pendidikan (guru, dosen, pengajar)");
  await page.locator("#f-pertanyaan").fill("Bagaimana menjaga tadabbur saat sibuk?");
  await page.getByRole("group", { name: "Kebutuhan khusus" }).getByText("Membawa anak", { exact: true }).click();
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

  // 2b. Host menempatkan Ahmad ke kelompok (keputusan #87); usulan mengikuti bidang pekerjaannya
  await login(page, "host");
  await page.goto("/host?tab=kelompok");
  await page
    .getByRole("row", { name: /Indahkan Lukamu/ })
    .getByRole("link", { name: "Atur kelompok" })
    .click();
  await page.getByRole("link", { name: /Belum berkelompok/ }).click();
  const pilih = page.getByLabel("Kelompok Ahmad Baru");
  await expect(pilih.locator("option:checked")).toHaveText(/Kelompok 1 · Mentor Hasan/);
  await page.getByRole("button", { name: "Simpan pembagian" }).click();
  await expect(page.getByText("1 petani dipindahkan.")).toBeVisible();

  // 2c. Kelas contoh sedang Kurasi; host mundur ke Menulis karya supaya Ahmad bisa menulis (keputusan #104)
  await page.goto("/host?tab=kelompok");
  await page
    .getByRole("row", { name: /Indahkan Lukamu/ })
    .getByRole("link", { name: "Fase kelas" })
    .click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: /Mundur ke/ }).click();
  await expect(page.getByText(/Kelas kembali ke .*Menulis karya/)).toBeVisible();
  const faseUrl = page.url();

  // Ruang kelas Ahmad mengikuti fase: Menulis karya aktif, fase lampau bisa dibuka lagi
  await login(page, "ahmad");
  await page.goto("/kelas/indahkan-lukamu");
  await expect(page.getByRole("heading", { name: "Tulis karyamu" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Meja mentor" })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Fase kelas" })
    .getByRole("link", { name: /Perkenalan/ })
    .click();
  await expect(page.getByText(/Kamu sedang membuka lagi fase Perkenalan/)).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Fase kelas" }).locator("[aria-disabled]", { hasText: /Kurasi/ }),
  ).toBeVisible();

  // 3. Ide (tahap ide tercatat)
  await page.goto("/demo/kursi-hikmah/indahkan-lukamu");
  await page.locator("#ayat").fill("QS Al-Insyirah: 5–6");
  await page.locator("#bidang").selectOption("psikologi");
  await page.getByRole("button", { name: "Kirim ide" }).click();
  await expect(page.getByText("Terkirim ke Tabur.")).toBeVisible();

  // 4. Karya → pohon baru di kebun (menunggu diperiksa). Formulir terisi dari ide; berkas Word mengisi kotak isi.
  await expect(page.locator("#ayat-karya")).toHaveValue("QS Al-Insyirah: 5–6");
  await page.getByLabel("Unggah berkas (Word, txt, atau PDF)").setInputFiles("tests/fixtures/karya-contoh.docx");
  await expect(page.locator("#isi")).toHaveValue(/Sabar yang Indah/);
  await page.locator("#judul").fill("Kemudahan Setelah Kesulitan");
  await page.locator("#isi").fill("Isi karya uji.");
  await page.locator("#ayat-karya").fill("QS Al-Insyirah: 5–6");
  await page.locator("#bidang-karya").selectOption("psikologi");
  await page.getByRole("button", { name: "Kumpulkan karya" }).click();
  await expect(page.getByText("work.submitted")).toBeVisible();
  await page.goto("/kebun");
  await expect(page.getByText("1 pohon")).toBeVisible();
  await page.getByRole("button", { name: "Daftar pohon" }).click();
  const daftar = page.getByRole("dialog", { name: "Daftar pohon" });
  await expect(daftar.getByText("Kemudahan Setelah Kesulitan")).toBeVisible();
  await expect(daftar.getByText(/Labu · Menunggu diperiksa mentor/)).toBeVisible();
  await page.keyboard.press("Escape");

  // 4b. Host melanjutkan ke Kurasi → pengumpulan karya ditutup, pengumuman otomatis di forum
  await login(page, "host");
  await page.goto(faseUrl);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: /Lanjut ke/ }).click();
  await expect(page.getByText(/Kelas sekarang di .*Kurasi/)).toBeVisible();

  // 5. Mentor: periksa semua karya, pilih karya, lengkapi catatan, kirim
  await login(page, "mentor-hasan");
  await page.goto("/mentor");
  // Berkas asli bisa diunduh mentor
  await expect(
    page.locator("li", { has: page.getByRole("link", { name: "Kemudahan Setelah Kesulitan" }) }).getByRole("link", {
      name: "Berkas asli",
    }),
  ).toHaveAttribute("href", /\/api\/berkas-karya\//);
  const kirim = page.getByRole("button", { name: "Kirim ke pengampu" });
  await expect(kirim).toBeDisabled();
  await expect(page.getByText("Sebelum kirim ke pengampu")).toBeVisible();
  await expect(page.getByText(/karya kelompok ini belum diperiksa/)).toBeVisible();
  while ((await page.getByRole("button", { name: "Tandai diperiksa" }).count()) > 0) {
    const n = await page.getByRole("button", { name: "Tandai diperiksa" }).count();
    await page.getByRole("button", { name: "Tandai diperiksa" }).first().click();
    await expect(page.getByRole("button", { name: "Tandai diperiksa" })).toHaveCount(n - 1);
  }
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
  const baris = page.getByRole("row", { name: /Kemudahan Setelah Kesulitan/ });
  await baris.getByRole("button", { name: "Pilih" }).click();
  await expect(baris.getByRole("button", { name: /Dipilih/ })).toBeVisible();
  // Daftar syarat Tetapkan: semua kelompok terkirim → tombol aktif dengan konfirmasi (evaluasi B3)
  await expect(page.getByText(/Semua kelompok sudah dikirim/)).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Tetapkan" }).click();
  await expect(page.getByText("Sudah ditetapkan")).toBeVisible();

  // 7. Rapor terbit untuk petani
  await login(page, "ahmad");
  await page.goto("/rapor/indahkan-lukamu");
  await expect(page.getByRole("heading", { name: "Catatan mentor" })).toBeVisible();
  await expect(page.getByText(/Buah emas/)).toBeVisible();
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

test("kebun Faiz: lahan penuh → dialog perluas → tulis karya di luar kelas", async ({ page }) => {
  await login(page, "faiz");
  await page.goto("/kebun");
  await expect(page.getByText("12 pohon")).toBeVisible();
  await expect(page.getByText("1 emas")).toBeVisible();
  await expect(page.getByText("Lahan sudah penuh")).toBeVisible();
  await page.getByRole("button", { name: "Tulis karya" }).click();
  const penuh = page.getByRole("alertdialog", { name: "Lahanmu penuh" });
  await expect(penuh).toBeVisible();
  await penuh.getByRole("button", { name: "Perluas lahan" }).click();
  const form = page.getByRole("dialog", { name: "Tulis karya" });
  await expect(form).toBeVisible();
  await form.getByLabel("Judul").fill("Pohon ketiga belas");
  await form.getByLabel("Benih (ayat)").fill("QS Ibrahim: 24");
  await form.getByLabel("Bidang ilmu ayatmu").selectOption("komunikasi");
  await form.getByRole("button", { name: "Kumpulkan dan tanam" }).click();
  await expect(page.getByText("13 pohon")).toBeVisible();
  await expect(page.getByText("Lahan sudah penuh")).toBeHidden();
});

test("kebun teman: pengunjung hanya melihat pohon yang sudah diperiksa", async ({ page }) => {
  await login(page, "nadia");
  await page.goto("/kebun/faiz");
  await page.getByRole("button", { name: "Daftar pohon" }).click();
  const daftar = page.getByRole("dialog", { name: "Daftar pohon" });
  await expect(daftar.getByText("Luka yang Mengajari Sabar")).toBeVisible();
  // Karya di luar kelas dari tes sebelumnya masih menunggu diperiksa → tidak tampil untuk pengunjung
  await expect(daftar.getByText("Pohon ketiga belas")).toBeHidden();
});

test("navigasi 5 tab dan satu tautan Dashboard sesuai peran", async ({ page }) => {
  await login(page, "owner");
  const menu = page.getByRole("navigation", { name: "Menu utama" }).first();
  for (const tab of ["Beranda", "Kelas", "Kebun", "Obrolan", "Akun"])
    await expect(menu.getByRole("link", { name: tab })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Etalase" })).toHaveCount(0);
  await page.goto("/akun");
  await page.getByRole("link", { name: "Dashboard" }).first().click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await page.getByRole("link", { name: /Dashboard owner/ }).click();
  await page.getByRole("link", { name: "Ekspor data" }).click();
  await expect(page.getByRole("link", { name: "Unduh CSV" }).first()).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Unduh CSV" }).first().click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^tabur-seminar-.*\.csv$/);
});

test("host melihat pertanyaan peserta dan kebutuhan khusus", async ({ page }) => {
  await login(page, "host");
  await page.goto("/host?tab=pertanyaan");
  await expect(page.getByText("Bagaimana menjaga tadabbur saat sibuk?")).toBeVisible();
  await page.goto("/host?tab=kehadiran");
  await expect(page.getByText("Kebutuhan khusus peserta")).toBeVisible();
  await expect(page.getByText(/Membawa anak/).first()).toBeVisible();
});

test("mentor: tab Untukku dan Antrean bersama, Ambil karya", async ({ page }) => {
  await login(page, "mentor-yusuf");
  await page.goto("/mentor");
  await expect(page.getByRole("heading", { name: /Antrean bersama/ })).toBeVisible();
  const item = page.locator("li", { hasText: "Pasar dan Amanah" });
  await item.getByRole("button", { name: "Ambil" }).click();
  await expect(
    page.locator("li", { hasText: "Pasar dan Amanah" }).getByRole("button", { name: "Tandai diperiksa" }),
  ).toBeVisible();
});

test("kebun 3D low poly dimuat tanpa error (cadangan 2D bila WebGL tidak ada)", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page, "faiz");
  await page.goto("/kebun");
  const webgl = await page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  if (webgl) await expect(page.locator("canvas").first()).toBeVisible({ timeout: 20_000 });
  else await expect(page.getByRole("group", { name: /Kebun Faiz/ })).toBeVisible();
  await page.waitForTimeout(1500);
  expect(errors).toEqual([]);
});
