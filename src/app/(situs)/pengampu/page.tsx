import Link from "@/components/link";
import { requireCapability } from "@/lib/auth/session";
import { AjakanPertanyaanLive } from "@/components/ajakan-pertanyaan-live";
import { can } from "@/lib/auth/permissions";
import { k } from "@/content/kamus";
import { program } from "@/config/program";
import { FASE_KURASI } from "@/config/fase";
import { pengampuView } from "@/features/kurasi/service";
import { decideAction, pengampuPickAction } from "@/features/kurasi/actions";
import { ActionForm } from "@/components/action-form";
import { ConfirmButton } from "@/components/confirm-button";
import { DaftarSyarat } from "@/components/daftar-syarat";
import { Tabel } from "@/components/tabel";
import { Button, Chip, Empty, Notice, PageTitle } from "@/components/ui";
import { tanggal } from "@/lib/format";

export const metadata = { title: k.kurasi.pengampuJudul };

/** Dashboard pengampu bertabel + daftar syarat Tetapkan (keputusan #113, evaluasi B3). */
export default async function PengampuDashboard() {
  const user = await requireCapability("dashboard.pengampu.read", "/pengampu");
  const editable = can(user.role, "dashboard.pengampu");
  // Kelas tanpa kelompok (draf, pendaftaran) belum punya kurasi; tidak ditampilkan.
  // Kelas yang sudah ditetapkan di bawah supaya kurasi yang berjalan langsung terlihat.
  const view = (await pengampuView())
    .filter((v) => v.groups.length > 0)
    .sort((a, b) => Number(a.decided) - Number(b.decided));

  return (
    <div className="space-y-8">
      <PageTitle title={k.kurasi.pengampuJudul} lede={k.kurasi.pengampuLede(program.maxPengampuPicks)} />
      <AjakanPertanyaanLive user={user} />
      {!editable && <Notice>{k.kurasi.hanyaBaca}</Notice>}
      {view.length === 0 && <Empty>{k.kurasi.belumAdaGrup}</Empty>}
      {view.map((v) => {
        const picks = v.picks.filter((p) => p.pengampuPick).length;
        const menunggu = v.groups.filter((g) => g.status !== "dikirim_mentor");
        const bukanKurasi = v.cls.phase !== FASE_KURASI;
        const siap = !bukanKurasi && menunggu.length === 0;
        return (
          <section key={v.cls.id} aria-labelledby={`k-${v.cls.id}`} className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={`k-${v.cls.id}`} className="font-display text-2xl font-black">
                {v.cls.title}
              </h2>
              <Chip tone={v.decided ? "warn" : "mint"}>
                {v.decided ? k.kurasi.statusGrup.rapor_terbit : k.kurasi.statusGrup.berjalan}
              </Chip>
              <span className="ml-auto text-sm font-semibold">{k.kurasi.pilihan(picks, program.maxPengampuPicks)}</span>
            </div>

            <Tabel label={`${k.kurasi.kelompok} ${v.cls.title}`} kolom={k.kurasi.kolomKelompok}>
              {v.groups.map((g) => (
                <tr key={g.id}>
                  <td className="font-semibold">{g.name}</td>
                  <td className="whitespace-nowrap">{g.mentorName}</td>
                  <td>
                    <Chip tone={g.status === "dikirim_mentor" ? "mint" : "warn"}>{k.kurasi.statusGrup[g.status]}</Chip>
                  </td>
                  <td>{k.kurasi.pilihan(g.pilihanMentor, program.maxMentorPicks)}</td>
                  <td className="whitespace-nowrap">{g.sentAt ? tanggal(g.sentAt) : k.kurasi.belumDikirim}</td>
                </tr>
              ))}
            </Tabel>

            {v.decided ? (
              <Notice tone="mint">{k.kurasi.ditetapkan}</Notice>
            ) : (
              <DaftarSyarat
                judul={k.kurasi.syaratTetapkan}
                butir={[
                  { ok: !bukanKurasi, teks: k.kurasi.syarat.fase },
                  {
                    ok: menunggu.length === 0,
                    teks: k.kurasi.syarat.kelompokTerkirim(v.groups.length - menunggu.length, v.groups.length),
                  },
                  { ok: null, teks: k.kurasi.syarat.pilihanPengampu(picks, program.maxPengampuPicks) },
                ]}
              />
            )}

            <Tabel
              label={`${k.kurasi.kolomPilihan[0]} ${v.cls.title}`}
              kolom={k.kurasi.kolomPilihan}
              kosong={v.picks.length === 0 ? k.kurasi.belumAdaPilihan : undefined}
            >
              {v.picks.map((p) => (
                <tr key={p.id}>
                  <td className="min-w-48">
                    <Link href={`/karya/${p.id}`} className="font-semibold break-words hover:underline">
                      {p.title}
                    </Link>
                    <p className="mt-1 line-clamp-2 max-w-sm text-xs whitespace-normal text-ink-soft">{p.excerpt}</p>
                  </td>
                  <td className="whitespace-nowrap">{p.author}</td>
                  <td className="whitespace-nowrap">{p.groupName}</td>
                  <td>
                    {editable && !v.decided ? (
                      <ActionForm action={pengampuPickAction}>
                        <input type="hidden" name="workId" value={p.id} />
                        <input type="hidden" name="pick" value={p.pengampuPick ? "0" : "1"} />
                        <Button
                          variant={p.pengampuPick ? "primary" : "secondary"}
                          className="min-h-9 px-3"
                          aria-pressed={p.pengampuPick}
                        >
                          {p.pengampuPick ? `✓ ${k.kurasi.dipilih}` : k.kurasi.pilih}
                        </Button>
                      </ActionForm>
                    ) : (
                      p.pengampuPick && <Chip tone="warn">{k.kurasi.dipilih}</Chip>
                    )}
                  </td>
                </tr>
              ))}
            </Tabel>

            {editable && !v.decided && (
              <ActionForm action={decideAction} className="flex flex-wrap items-center gap-3">
                <input type="hidden" name="classId" value={v.cls.id} />
                {siap ? (
                  <ConfirmButton message={k.kurasi.tetapkanKonfirmasi(picks)} variant="primary">
                    {k.kurasi.tetapkan}
                  </ConfirmButton>
                ) : (
                  <Button disabled>{k.kurasi.tetapkan}</Button>
                )}
                {/* TODO(produser): apakah pengampu boleh menetapkan sebelum semua mentor mengirim? Untuk sekarang wajib semua. */}
                <span className={siap ? "text-sm text-ink-soft" : "text-sm text-warn-ink"}>
                  {bukanKurasi
                    ? k.fase.errors.bukanKurasi
                    : menunggu.length > 0
                      ? k.kurasi.menunggu(menunggu.map((g) => `${g.name} (${g.mentorName})`).join(", "))
                      : k.kurasi.siapTetapkan}
                </span>
              </ActionForm>
            )}
          </section>
        );
      })}
    </div>
  );
}
