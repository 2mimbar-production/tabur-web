import { expect, test, type Locator, type Page } from "@playwright/test";
import { adaNotifikasi, catat, fotoSemua, harap, peran, simpanHasil } from "./alat";

/**
 * Simulator satu siklus (docs/alur-acara-peta.md, docs/temuan-simulasi.md).
 * Host membuat kelas + seminar baru → tiket → check-in → tutup seminar → beli kelas → kelompok →
 * semua fase (Perkenalan … Kurasi) → Tetapkan → Panen → rapor. Waktu dimajukan dengan jam demo.
 * Langkah wajib memakai expect (siklus berhenti bila gagal); harapan peran memakai harap() dan dicatat sebagai temuan.
 */

const KELAS = "Kelas Simulasi Siklus";
const SEMINAR = "Seminar Simulasi Siklus";
const KELOMPOK = "Kelompok Simulasi";

async function pilihOpsi(select: Locator, teks: RegExp) {
  const value = await select.locator("option", { hasText: teks }).first().getAttribute("value");
  await select.selectOption(value!);
}

async function konfirmasi(page: Page, tombol: Locator) {
  page.once("dialog", (d) => d.accept());
  await tombol.click();
}

test.afterEach(async ({}, info) => {
  if (info.status !== info.expectedStatus) await fotoSemua();
});
test.afterAll(() => simpanHasil());

test("satu siklus kelas dari persiapan sampai panen", async ({ browser }) => {
  const host = await peran(browser, "host");
  const owner = await peran(browser, "owner");
  const panitia = await peran(browser, "panitia-2");
  const maryam = await peran(browser, "maryam");
  const ahmad = await peran(browser, "ahmad");
  const mentor = await peran(browser, "mentor-zahra");
  const pengampu = await peran(browser, "pengampu");

  const majukan = async (hari: number) => {
    await owner.goto("/owner?tab=sistem");
    await owner.locator("#jam-hari").fill(String(hari));
    await owner.getByRole("button", { name: "Majukan waktu" }).click();
    await expect(owner.getByText(/Waktu dimajukan|dimajukan/i).first()).toBeVisible();
  };

  let kelasSlug = "";
  let seminarSlug = "";
  let faseUrl = "";

  await test.step("Fase 0 · Persiapan: host membuat kelas dan seminar", async () => {
    await host.goto("/host/acara/kelas/baru");
    await host.locator("#title").fill(KELAS);
    await host.locator("#cycleNo").fill("9");
    await host.locator("#price").fill("150000");
    await host.locator("#status").selectOption("buka");
    await host.getByRole("button", { name: "Buat", exact: true }).click();
    await host.waitForURL(/\/host\/acara\/kelas\/[0-9a-f-]{36}/);
    kelasSlug = (await host.getByRole("link", { name: "Lihat laman" }).getAttribute("href"))!.split("/").pop()!;

    await host.goto("/host/acara/seminar/baru");
    await host.locator("#title").fill(SEMINAR);
    await host.locator("#speaker").fill("Ustadz Budi Ashari");
    await host.locator("#startsAt").fill("2026-12-10T08:00");
    await host.locator("#capacity").fill("40");
    await pilihOpsi(host.locator("#classId"), new RegExp(KELAS));
    await host.locator("#status").selectOption("buka");
    await host.getByRole("button", { name: "Buat", exact: true }).click();
    await host.waitForURL(/\/host\/acara\/seminar\/[0-9a-f-]{36}/);
    seminarSlug = (await host.getByRole("link", { name: "Lihat laman" }).getAttribute("href"))!.split("/").pop()!;

    // Host menugaskan Panitia Kedua di seminar baru
    await host.goto(`/host?tab=panitia&seminar=${seminarSlug}`);
    await host.getByPlaceholder("Cari akun (nama atau email)").fill("Panitia Kedua");
    await host.getByRole("button", { name: "Cari", exact: true }).click();
    await host.locator("li", { hasText: "Panitia Kedua" }).getByRole("button", { name: "Tambah" }).click();
    await expect(host.getByText("Panitia ditambahkan.")).toBeVisible();
    await harap("0.3", "panitia", "P3", "Panitia tidak diberi tahu saat ditugaskan di seminar baru.", () =>
      adaNotifikasi(panitia, /panitia|ditugaskan/i),
    );
    await harap("0.3", "panitia", "P2", "Akun panitia tidak punya jalan ke Laman panitia (evaluasi B4).", async () => {
      await panitia.goto("/akun");
      await panitia.getByRole("link", { name: "Dashboard" }).first().click({ timeout: 3_000 });
      // Dashboard satu pintu: panitia tanpa dashboard lain langsung dibawa ke /panitia
      await panitia.waitForURL(/\/panitia/, { timeout: 5_000 });
    });
  });

  await test.step("Fase 1 · Menabur: tiket, check-in, tutup seminar", async () => {
    for (const [tani, nama] of [
      [maryam, "Maryam"],
      [ahmad, "Ahmad"],
    ] as const) {
      await tani.goto(`/seminar/${seminarSlug}`);
      await tani.getByRole("button", { name: "Daftar seminar" }).click();
      await tani.getByRole("radiogroup", { name: "Tahu Tabur dari mana?" }).getByText("Teman", { exact: true }).click();
      await tani
        .getByRole("radiogroup", { name: "Pernah ikut kajian Ustadz Budi?" })
        .getByText("Belum", { exact: true })
        .click();
      await tani.locator("#f-pekerjaan").selectOption({ index: 2 });
      await tani.getByText("Saya paham tiket hangus").click();
      await tani.getByRole("button", { name: "Lanjut" }).click();
      await tani.getByText("Nanti saja", { exact: true }).click();
      await tani.getByRole("button", { name: "Lanjut" }).click();
      await tani.getByRole("button", { name: "Ambil tiket" }).click();
      await expect(tani.getByText("Aktif", { exact: true }), nama).toBeVisible();
    }

    // Panitia membuka /panitia: seminar baru harus bisa dipilih
    await panitia.goto("/panitia");
    const lamanScan = `/panitia/${seminarSlug}`;
    await harap("1.1", "panitia", "P2", "/panitia tidak menautkan ke seminar yang baru ditugaskan.", () =>
      expect(panitia.locator(`main a[href="${lamanScan}"]`).first()).toBeVisible({ timeout: 3_000 }),
    );
    await panitia.goto(lamanScan);
    await panitia.getByPlaceholder("Kode tiket atau nama").fill("Maryam");
    await panitia.getByRole("button", { name: "Tandai hadir" }).click();
    await expect(panitia.locator('[data-hasil="hijau"]')).toContainText("Maryam Baru");

    await host.goto(`/host?tab=kehadiran&seminar=${seminarSlug}`);
    await expect(host.locator("#isi").getByText("Maryam Baru").first()).toBeVisible();
    await majukan(1);
    await konfirmasi(host, host.getByRole("button", { name: "Tutup seminar" }));
    await expect(host.getByText(/ditutup|hangus/i).first()).toBeVisible();

    await harap(
      "1.3",
      "petani",
      "P2",
      "Peserta yang hadir tidak diajak ke kelas lanjutan setelah seminar ditutup.",
      () => adaNotifikasi(maryam, new RegExp(`${KELAS}|kelas`, "i")),
    );
    await harap("1.3", "petani", "P3", "Peserta yang tiketnya hangus tidak diberi tahu.", () =>
      adaNotifikasi(ahmad, /hangus/i),
    );
  });

  await test.step("Fase 2 · Pendaftaran kelas dan kelompok", async () => {
    for (const tani of [maryam, ahmad]) {
      await tani.goto(`/kelas/${kelasSlug}`);
      await tani.getByText("tidak dapat di-refund").click();
      await tani.getByText("data kelas saya masuk analitik").click();
      await tani.getByRole("button", { name: "Bayar sekarang" }).click();
      await tani.waitForURL(/\/demo\/bayar\//);
      await tani.getByRole("button", { name: "Berhasil" }).click();
      await expect(tani.getByRole("link", { name: "Masuk kelas" })).toBeVisible();
    }

    await host.goto("/host?tab=kelompok");
    const baris = host.getByRole("row", { name: new RegExp(KELAS) });
    await harap(
      "2.1",
      "host",
      "P2",
      "Tab host tidak menunjukkan ada petani yang belum berkelompok di kelas baru.",
      () => expect(host.getByText(/belum berkelompok/i).first()).toBeVisible({ timeout: 3_000 }),
    );
    faseUrl = new URL((await baris.getByRole("link", { name: "Fase kelas" }).getAttribute("href"))!, host.url()).href;
    await baris.getByRole("link", { name: "Atur kelompok" }).click();
    await host.locator("#kb-name").fill(KELOMPOK);
    await pilihOpsi(host.locator("#kb-mentor"), /Mentor Zahra/);
    await host.getByRole("button", { name: "Buat kelompok" }).click();
    await expect(host.getByText("Kelompok dibuat.")).toBeVisible();
    await host.getByRole("link", { name: /Belum berkelompok/ }).click();
    await host.getByRole("button", { name: "Simpan pembagian" }).click();
    await expect(host.getByText("2 petani dipindahkan.")).toBeVisible();

    await harap("2.2", "mentor", "P2", "Mentor tidak diberi tahu saat mendapat kelompok baru.", () =>
      adaNotifikasi(mentor, new RegExp(`${KELOMPOK}|kelompok`, "i")),
    );
    await harap("2.2", "petani", "P3", "Petani tidak diberi tahu siapa mentornya.", () =>
      adaNotifikasi(maryam, /mentor|kelompok/i),
    );
  });

  const lanjut = async (ke: RegExp) => {
    await host.goto(faseUrl);
    await konfirmasi(host, host.getByRole("button", { name: /Lanjut ke/ }));
    await expect(host.getByText(ke).first()).toBeVisible();
  };

  await test.step("Fase kelas 1 · Perkenalan", async () => {
    await lanjut(/Perkenalan/);
    await maryam.goto(`/kelas/${kelasSlug}`);
    await expect(maryam.getByRole("navigation", { name: "Fase kelas" })).toBeVisible();
    await harap("2.3", "petani", "P2", "Pengumuman fase Perkenalan tidak sampai ke notifikasi petani.", () =>
      adaNotifikasi(maryam, /Pengumuman/),
    );
    await maryam.goto("/chat");
    await maryam
      .getByRole("button", { name: /forum-umum/ })
      .first()
      .click();
    await maryam.getByPlaceholder("Tulis pesan…").fill("Assalamu'alaikum, saya Maryam dari Bandung.");
    await maryam.getByRole("button", { name: "Kirim", exact: true }).click();
    await expect(maryam.getByText("saya Maryam dari Bandung").first()).toBeVisible();
  });

  await test.step("Fase kelas 2 · Mendengarkan materi", async () => {
    await majukan(5);
    await lanjut(/Mendengarkan materi/);
    // Materi tersusun per bab (details bersarang): buka semua, lalu tandai tiap video.
    const simak = async (tani: Page, semua: boolean) => {
      await tani.goto(`/demo/kursi-hikmah/${kelasSlug}`);
      await tani.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
      const tombol = tani.locator("details:not(:has(details))").getByRole("button", { name: "Tandai disimak" });
      const n = await tombol.count();
      expect(n, "jumlah video di KH tiruan").toBeGreaterThan(1);
      for (let i = 0; i < (semua ? n : 1); i++) {
        await tombol.nth(i).click();
        await expect(tani.getByText("Terkirim ke Tabur.").first()).toBeVisible();
      }
    };
    await simak(maryam, true);
    // Ahmad baru menyimak satu video → host melihat 1 dari 2 peserta selesai
    await simak(ahmad, false);
    await host.goto(faseUrl);
    await harap("2.4", "host", "P2", "Panel fase tidak menunjukkan 1 dari 2 peserta selesai menyimak.", () =>
      expect(host.getByRole("row", { name: new RegExp(`${KELOMPOK}.*1 / 2`) })).toBeVisible({ timeout: 3_000 }),
    );
  });

  await test.step("Fase kelas 3 · Sesi live dan Pertanyaan Live", async () => {
    await majukan(7);
    await lanjut(/Sesi live/);
    await maryam.goto(`/kelas/${kelasSlug}`);
    await maryam.getByRole("link", { name: "Pertanyaan Live" }).click();
    await maryam.waitForURL(/\/pertanyaan$/);
    const ruang = maryam.url();
    await maryam.getByLabel("Tulis pertanyaanmu").fill("Bagaimana tadabbur saat lelah bekerja?");
    await maryam.getByRole("button", { name: "Kirim pertanyaan" }).click();
    await expect(maryam.getByText("Pertanyaan terkirim.")).toBeVisible();
    await ahmad.goto(ruang);
    await ahmad
      .locator("li", { hasText: "Bagaimana tadabbur saat lelah" })
      .getByRole("button", { name: "+1 Saya juga" })
      .click();
    await expect(ahmad.getByText("1 orang ingin bertanya")).toBeVisible();

    await mentor.goto("/mentor");
    await harap("3.1", "mentor", "P2", "Dashboard mentor tidak mengajak ke Pertanyaan Live kelas baru.", () =>
      expect(mentor.locator(`main a[href="/kelas/${kelasSlug}/pertanyaan"]`).first()).toBeVisible({ timeout: 3_000 }),
    );
    await mentor.goto(ruang);
    await konfirmasi(mentor, mentor.getByRole("button", { name: "Live dimulai: tutup pertanyaan" }));
    await expect(mentor.getByText(/Ruang ditutup/)).toBeVisible();

    await pengampu.goto(ruang);
    await pengampu
      .getByRole("row", { name: /Bagaimana tadabbur saat lelah/ })
      .getByRole("button", { name: "Tandai dibahas" })
      .click();
    await harap("3.2", "petani", "P2", "Penanya tidak diberi tahu pertanyaannya dibahas.", () =>
      adaNotifikasi(maryam, "Pertanyaanmu dibahas"),
    );

    await maryam.goto(`/demo/kursi-hikmah/${kelasSlug}`);
    const hadir = maryam.getByRole("button", { name: "Hadir live" });
    if ((await hadir.count()) > 0) {
      await hadir.first().click();
      await expect(maryam.getByText("Terkirim ke Tabur.").first()).toBeVisible();
    } else catat("3.3", "petani", "P3", "Kelas baru tidak punya jadwal sesi live di Kursi Hikmah tiruan.");
  });

  await test.step("Fase kelas 4a · Merangkai ide + Meja mentor", async () => {
    await majukan(5);
    await lanjut(/Merangkai ide/);
    for (const tani of [maryam, ahmad]) {
      await tani.goto(`/demo/kursi-hikmah/${kelasSlug}`);
      await tani.locator("#ayat").fill("QS Ar-Ra'd: 28");
      await tani.locator("#bidang").selectOption("psikologi");
      await tani.getByRole("button", { name: "Kirim ide" }).click();
      await expect(tani.getByText("Terkirim ke Tabur.").first()).toBeVisible();
    }
    await maryam.goto(`/kelas/${kelasSlug}`);
    await maryam.getByRole("link", { name: "Meja mentor" }).click();
    await maryam.getByPlaceholder("Tulis pesan…").fill("Mentor, apakah boleh menulis puisi?");
    await maryam.getByRole("button", { name: "Kirim", exact: true }).click();
    await expect(maryam.getByText("apakah boleh menulis puisi").first()).toBeVisible();

    await mentor.goto("/notifikasi");
    const notif = mentor.getByRole("link", { name: /Meja mentor|meja-mentor|Maryam/ }).first();
    if (
      await harap("4.1", "mentor", "P2", "Mentor tidak mendapat notifikasi pertanyaan di Meja mentor.", () =>
        expect(notif).toBeVisible({ timeout: 3_000 }),
      )
    ) {
      await notif.click();
    } else {
      await mentor.goto("/chat");
      await mentor
        .getByRole("button", { name: /meja-mentor/ })
        .first()
        .click();
    }
    await expect(mentor.getByText("apakah boleh menulis puisi").first()).toBeVisible();
    await mentor.getByPlaceholder("Tulis pesan…").fill("Boleh, asal ayatnya jelas menjadi benih.");
    await mentor.getByRole("button", { name: "Kirim", exact: true }).click();
    await expect(mentor.getByText("asal ayatnya jelas").first()).toBeVisible();
  });

  await test.step("Fase kelas 4b · Menulis karya (unggah berkas)", async () => {
    await majukan(7);
    await lanjut(/Menulis karya/);
    await maryam.goto(`/demo/kursi-hikmah/${kelasSlug}`);
    await expect(maryam.locator("#ayat-karya")).toHaveValue("QS Ar-Ra'd: 28");
    await maryam.getByLabel("Unggah berkas (Word, txt, atau PDF)").setInputFiles({
      name: "tenang.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Hati yang Tenang\n\nDengan mengingat Allah, hati menjadi tenang."),
    });
    await expect(maryam.locator("#isi")).toHaveValue(/hati menjadi tenang/);
    await maryam.locator("#judul").fill("Hati yang Tenang");
    await maryam.getByRole("button", { name: "Kumpulkan karya" }).click();
    await expect(maryam.getByText("work.submitted")).toBeVisible();

    await ahmad.goto(`/demo/kursi-hikmah/${kelasSlug}`);
    await ahmad.locator("#judul").fill("Zikir di Tengah Kemacetan");
    await ahmad.locator("#isi").fill("Kemacetan menjadi waktu mengingat Allah.");
    await ahmad.getByRole("button", { name: "Kumpulkan karya" }).click();
    await expect(ahmad.getByText("work.submitted")).toBeVisible();

    await harap("4.2", "mentor", "P2", "Mentor tidak diberi tahu ada karya baru dari kelompoknya.", () =>
      adaNotifikasi(mentor, /karya/i),
    );
    await maryam.goto("/kebun");
    await harap("4.3", "petani", "P3", "Kebun petani tidak menampilkan pohon dari karya kelas.", () =>
      expect(maryam.getByText(/1 pohon/)).toBeVisible({ timeout: 3_000 }),
    );
  });

  await test.step("Fase kelas 5 · Kurasi oleh mentor", async () => {
    await majukan(7);
    await lanjut(/Kurasi/);
    await mentor.goto("/mentor");
    const bagian = mentor.locator("section", { has: mentor.getByRole("heading", { name: KELOMPOK }) });
    await expect(bagian.getByText("Sebelum kirim ke pengampu")).toBeVisible();
    while ((await bagian.getByRole("button", { name: "Tandai diperiksa" }).count()) > 0) {
      const n = await bagian.getByRole("button", { name: "Tandai diperiksa" }).count();
      await bagian.getByRole("button", { name: "Tandai diperiksa" }).first().click();
      await expect(bagian.getByRole("button", { name: "Tandai diperiksa" })).toHaveCount(n - 1);
    }
    const karya = bagian.locator("li", { has: mentor.getByRole("link", { name: "Hati yang Tenang" }) });
    await karya.getByRole("button", { name: "Pilih" }).click();
    await expect(karya.getByRole("button", { name: /Dipilih/ })).toBeVisible();
    const notes = bagian.locator("textarea[name=note]");
    for (let i = 0; i < (await notes.count()); i++) {
      const t = notes.nth(i);
      await t.fill(`Catatan simulasi ${i + 1}: ayat dipahami, tulisan runtut.`);
      await t.locator("xpath=ancestor::form").getByRole("button", { name: "Simpan catatan" }).click();
      await expect(t.locator("xpath=ancestor::form").getByText("Tersimpan.")).toBeVisible();
    }
    await mentor.reload();
    await bagian.getByRole("button", { name: "Kirim ke pengampu" }).click();
    await expect(bagian.getByText("Sudah dikirim ke pengampu")).toBeVisible();

    await harap("4.4", "pengampu", "P2", "Pengampu tidak diberi tahu ada kelompok yang dikirim mentor.", () =>
      adaNotifikasi(pengampu, /dikirim|kurasi|pilihan/i),
    );
    await harap("4.5", "petani", "P3", "Petani tidak diberi tahu karyanya sudah diperiksa.", () =>
      adaNotifikasi(maryam, /diperiksa/i),
    );
  });

  await test.step("Panen · pengampu menetapkan, rapor terbit", async () => {
    await pengampu.goto("/pengampu");
    const bagian = pengampu.locator("section", { has: pengampu.getByRole("heading", { name: KELAS }) });
    await expect(bagian.getByText(/Semua kelompok sudah dikirim/)).toBeVisible();
    const baris = bagian.getByRole("row", { name: /Hati yang Tenang/ });
    await baris.getByRole("button", { name: "Pilih" }).click();
    await expect(baris.getByRole("button", { name: /Dipilih/ })).toBeVisible();
    await konfirmasi(pengampu, bagian.getByRole("button", { name: "Tetapkan" }));
    await expect(bagian.getByText("Sudah ditetapkan")).toBeVisible();

    await adaNotifikasi(maryam, "Rapor terbit");
    await maryam.goto(`/rapor/${kelasSlug}`);
    await expect(maryam.getByRole("heading", { name: "Catatan mentor" })).toBeVisible();
    await expect(maryam.getByText(/Buah emas/)).toBeVisible();
    await ahmad.goto(`/rapor/${kelasSlug}`);
    await expect(ahmad.getByRole("heading", { name: "Catatan mentor" })).toBeVisible();

    await maryam.goto(`/kelas/${kelasSlug}`);
    await harap("5.1", "petani", "P2", "Ruang kelas tidak menunjukkan fase Panen setelah ditetapkan.", () =>
      expect(maryam.locator('[aria-current="step"]', { hasText: "Panen" })).toBeVisible({ timeout: 3_000 }),
    );
    await maryam.goto("/panen-terbaik");
    await harap("5.2", "petani", "P2", "Karya emas siklus baru tidak muncul di Panen Terbaik.", () =>
      expect(maryam.getByText("Hati yang Tenang").first()).toBeVisible({ timeout: 3_000 }),
    );
    await host.goto(faseUrl);
    await harap("5.3", "host", "P3", "Panel fase host tidak menunjukkan kelas sudah Panen.", () =>
      expect(host.locator('main ol li[aria-current="step"]')).toHaveText("Panen", { timeout: 3_000 }),
    );
  });
});
