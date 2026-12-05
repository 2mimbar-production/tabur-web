import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, username: string) {
  await page.goto("/masuk");
  await page.locator(`main form:has(input[value="${username}"]) button`).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"));
}

/** Keputusan #87 + evaluasi C2: host membuat kelompok, mengganti mentor; owner tidak bisa menurunkan mentor aktif. */
test("host membuat kelompok dan mengganti mentor; owner diminta pengganti dulu", async ({ browser }) => {
  const host = await browser.newPage();
  await login(host, "host");
  await host.goto("/host?tab=kelompok");
  await host
    .getByRole("row", { name: /Indahkan Lukamu/ })
    .getByRole("link", { name: "Atur kelompok" })
    .click();
  await host.waitForURL(/\/host\/kelompok\//);

  // Kelompok baru dengan fokus bidang
  await host.locator("#kb-name").fill("Kelompok Kesehatan");
  await host.locator("#kb-mentor").selectOption({ label: "Mentor Zahra (memegang 1)" });
  await host.locator("#kb-focus").selectOption("Kesehatan");
  await host.getByRole("button", { name: "Buat kelompok" }).click();
  await expect(host.getByText("Kelompok dibuat.")).toBeVisible();
  const baris = host.getByRole("row").filter({ has: host.locator('input[value="Kelompok Kesehatan"]') });
  await expect(baris).toBeVisible();

  // Owner mencoba menurunkan Mentor Yusuf → diminta pengganti
  const owner = await browser.newPage();
  await login(owner, "owner");
  await owner.goto("/owner?tab=peran");
  const yusuf = owner.locator("li").filter({ hasText: "Mentor Yusuf" });
  await yusuf.locator('select[name="role"]').selectOption("petani");
  await yusuf.getByRole("button").click();
  await expect(owner.getByText(/Mentor Yusuf masih mentor Kelompok 3/)).toBeVisible();

  // Host mengganti mentor Kelompok 3 ke Hasan
  const k3 = host.getByRole("row").filter({ has: host.locator('input[value="Kelompok 3"]') });
  await k3.getByLabel("Mentor", { exact: true }).selectOption({ label: "Mentor Hasan (memegang 1)" });
  await k3.getByRole("button", { name: "Simpan" }).click();
  await expect(k3.getByRole("status")).toHaveText("✓");

  // Kelompok kosong bisa dihapus
  host.once("dialog", (d) => d.accept());
  await baris.getByRole("button", { name: "Hapus" }).click();
  await expect(host.getByText("Kelompok dihapus.")).toBeVisible();

  // Sekarang owner bisa menurunkan Yusuf
  await owner.reload();
  const yusuf2 = owner.locator("li").filter({ hasText: "Mentor Yusuf" });
  await yusuf2.locator('select[name="role"]').selectOption("petani");
  await yusuf2.getByRole("button").click();
  await expect(owner.getByText(/masih mentor/)).toBeHidden();
});
