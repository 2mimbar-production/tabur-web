import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, username: string) {
  await page.goto("/masuk");
  await page.locator(`main form:has(input[value="${username}"]) button`).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"));
}

/** Ruang Pertanyaan Live (keputusan #109): bertanya, +1, tutup saat live, tandai dibahas. */
test("Pertanyaan Live: peserta bertanya dan +1, host menutup lalu menandai dibahas", async ({ page }) => {
  // Mulai dari data awal (alur utama bisa sudah menetapkan kelas ke Panen)
  await login(page, "owner");
  await page.goto("/owner?tab=sistem");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Reset data demo" }).click();
  await page.waitForURL(/\/masuk/);

  // Host memundurkan kelas contoh dari Kurasi ke Sesi live (3 langkah)
  await login(page, "host");
  await page.goto("/host?tab=kelompok");
  await page
    .getByRole("row", { name: /Indahkan Lukamu/ })
    .getByRole("link", { name: "Fase kelas" })
    .click();
  for (const ke of ["Menulis karya", "Merangkai ide", "Sesi live"]) {
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: /Mundur ke/ }).click();
    await expect(
      page.getByText(
        `Kelas kembali ke Fase ${ke === "Sesi live" ? "3" : ke === "Merangkai ide" ? "4a" : "4b"} · ${ke}.`,
      ),
    ).toBeVisible();
  }
  // Ruang seed sudah ditutup; host membukanya lagi
  await page.getByRole("link", { name: "Buka Pertanyaan Live" }).click();
  await page.getByRole("button", { name: "Buka lagi pertanyaan" }).click();
  await expect(page.getByRole("button", { name: "Live dimulai: tutup pertanyaan" })).toBeVisible();
  const url = page.url();

  // Nadia bertanya dari ruang kelasnya
  await login(page, "nadia");
  await page.goto("/kelas/indahkan-lukamu");
  await page.getByRole("link", { name: "Pertanyaan Live" }).click();
  await page.getByLabel("Tulis pertanyaanmu").fill("Bagaimana memilih ayat benih yang tepat?");
  await page.getByRole("button", { name: "Kirim pertanyaan" }).click();
  await expect(page.getByText("Pertanyaan terkirim.")).toBeVisible();
  const kartu = page.locator("li", { hasText: "Bagaimana memilih ayat benih yang tepat?" });
  await expect(kartu.getByText("Pertanyaanmu")).toBeVisible();
  await expect(kartu.getByRole("button", { name: /\+1/ })).toHaveCount(0);

  // Rafi memberi +1
  await login(page, "rafi");
  await page.goto(url);
  const k2 = page.locator("li", { hasText: "Bagaimana memilih ayat benih yang tepat?" });
  await k2.getByRole("button", { name: "+1 Saya juga" }).click();
  await expect(k2.getByText("1 orang ingin bertanya")).toBeVisible();
  await expect(k2.getByRole("button", { name: "+1 Kamu ikut bertanya" })).toBeVisible();

  // Host: live dimulai → tutup; tandai dibahas
  await login(page, "host");
  await page.goto(url);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Live dimulai: tutup pertanyaan" }).click();
  await expect(page.getByText(/Ruang ditutup/)).toBeVisible();
  const baris = page.getByRole("row", { name: /Bagaimana memilih ayat benih/ });
  await expect(baris.getByRole("cell").first()).toHaveText("1");
  await baris.getByRole("button", { name: "Tandai dibahas" }).click();
  await expect(
    page.getByRole("region", { name: "Pertanyaan Live" }).last().getByText("Bagaimana memilih ayat benih"),
  ).toBeVisible();

  // Nadia: ruang tertutup, pertanyaannya dibahas, ada notifikasi
  await login(page, "nadia");
  await page.goto(url);
  await expect(page.getByText(/Pertanyaan sudah ditutup/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Kirim pertanyaan" })).toHaveCount(0);
  await page.goto("/notifikasi");
  await expect(page.getByText("Pertanyaanmu dibahas").first()).toBeVisible();
});
