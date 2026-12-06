import { notFound } from "next/navigation";
import Link from "@/components/link";
import { requireCapability } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { BIDANG_PEKERJAAN } from "@/config/isian-tiket";
import { daftarMentor, dataKelompok } from "@/features/host/kelompok";
import {
  buatKelompokAction,
  hapusKelompokAction,
  simpanPembagianAction,
  ubahKelompokAction,
} from "@/features/host/kelompok-actions";
import { Tabel } from "@/components/tabel";
import { ActionForm } from "@/components/action-form";
import { ConfirmButton } from "@/components/confirm-button";
import { Button, ButtonLink, Chip, Field, Input, Notice, Select, cx } from "@/components/ui";
import { KepalaAcara } from "../../acara/kepala";
import { Bagian, FormAcara } from "../../acara/bagian";
import { FormBaris } from "../../acara/form-baris";

export const metadata = { title: k.host.tab.kelompok };

const g = k.host.kelompok;

export default async function KelompokKelas({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ f?: string; info?: string }>;
}) {
  const { id } = await params;
  await requireCapability("group.manage", `/host/kelompok/${id}`);
  const [d, mentors, sp] = await Promise.all([dataKelompok(id), daftarMentor(), searchParams]);
  if (!d) notFound();
  const belum = d.peserta.filter((p) => !p.groupId);
  const hanyaBelum = sp.f === "belum";
  const rows = hanyaBelum ? belum : d.peserta;
  const namaKelompok = new Map(d.kelompok.map((x) => [x.id, x.name]));

  const pilihMentor = (nilai?: string, form?: string) => (
    <Select name="mentorId" defaultValue={nilai ?? ""} form={form} required aria-label={g.mentor} className="w-52">
      <option value="" disabled>
        {g.pilihMentor}
      </option>
      {mentors.map((m) => (
        <option key={m.id} value={m.id}>
          {g.mentorMemegang(m.name, m.memegang)}
        </option>
      ))}
    </Select>
  );
  const pilihFokus = (nilai?: string | null, form?: string) => (
    <Select name="focus" defaultValue={nilai ?? ""} form={form} aria-label={g.fokus} className="w-52">
      <option value="">{g.tanpaFokus}</option>
      {BIDANG_PEKERJAAN.map((b) => (
        <option key={b} value={b}>
          {b}
        </option>
      ))}
    </Select>
  );

  return (
    <div className="space-y-5">
      <KepalaAcara
        judul={g.judul(d.kelas.title)}
        kembali={{ href: "/host?tab=kelompok", label: g.kembali }}
        aksi={
          <ButtonLink href={`/host/acara/kelas/${d.kelas.id}/peserta`} variant="secondary">
            {k.host.acara.peserta}
          </ButtonLink>
        }
      />
      {sp.info && <Notice tone="mint">{sp.info}</Notice>}
      {belum.length > 0 && <Notice>{g.perluDiatur(belum.length)}</Notice>}

      <Bagian judul={g.bagian.kelompok}>
        <Tabel label={g.bagian.kelompok} kolom={g.kolom} kosong={d.kelompok.length === 0 ? g.kosong : undefined}>
          {d.kelompok.map((x) => {
            const fid = `kg-${x.id}`;
            return (
              <tr key={x.id}>
                <td>
                  <input type="hidden" name="groupId" value={x.id} form={fid} />
                  <Input name="name" defaultValue={x.name} form={fid} required aria-label={g.nama} className="w-36" />
                </td>
                <td>{pilihMentor(x.mentorId, fid)}</td>
                <td>{pilihFokus(x.focus, fid)}</td>
                <td className={cx("whitespace-nowrap tabular-nums", x.anggota >= d.kapasitas && "text-danger")}>
                  {g.anggota(x.anggota, d.kapasitas)}
                </td>
                <td>
                  <Chip tone={x.terkunci ? "abu" : "mint"} className="whitespace-nowrap">
                    {g.kurasi[x.kurasi]}
                  </Chip>
                </td>
                <td>
                  <div className="flex items-center gap-2">
                    <FormBaris id={fid} action={ubahKelompokAction} />
                    {x.anggota === 0 && (
                      <form action={hapusKelompokAction}>
                        <input type="hidden" name="groupId" value={x.id} />
                        <input type="hidden" name="classId" value={d.kelas.id} />
                        <ConfirmButton message={g.hapusKonfirmasi}>{g.hapus}</ConfirmButton>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </Tabel>
        <p className="text-xs text-ink-soft">{g.gantiMentorHint}</p>
      </Bagian>

      <Bagian judul={g.bagian.baru}>
        <ActionForm action={buatKelompokAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
          <input type="hidden" name="classId" value={d.kelas.id} />
          <Field label={g.nama} htmlFor="kb-name">
            <Input id="kb-name" name="name" required defaultValue={g.namaContoh(d.kelompok.length + 1)} />
          </Field>
          <Field label={g.mentor} htmlFor="kb-mentor">
            <Select id="kb-mentor" name="mentorId" required defaultValue="">
              <option value="" disabled>
                {g.pilihMentor}
              </option>
              {mentors.map((m) => (
                <option key={m.id} value={m.id}>
                  {g.mentorMemegang(m.name, m.memegang)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={g.fokus} htmlFor="kb-focus" hint={g.fokusHint}>
            <Select id="kb-focus" name="focus" defaultValue="">
              <option value="">{g.tanpaFokus}</option>
              {BIDANG_PEKERJAAN.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </Select>
          </Field>
          <div className="lg:pb-6">
            <Button>{g.buat}</Button>
          </div>
        </ActionForm>
      </Bagian>

      <Bagian judul={g.bagian.bidang}>
        <Tabel
          label={g.bagian.bidang}
          kolom={g.kolomBidang}
          kosong={d.sebaran.length === 0 ? g.kosongPeserta : undefined}
        >
          {d.sebaran.map((s) => (
            <tr key={s.bidang ?? "-"}>
              <td className="whitespace-normal">
                {s.bidang ?? <span className="text-ink-soft">{g.bidangKosong}</span>}
              </td>
              <td className={cx("tabular-nums", s.belum > 0 && "font-semibold text-danger")}>{s.belum}</td>
              <td className="tabular-nums">{s.sudah}</td>
            </tr>
          ))}
        </Tabel>
      </Bagian>

      <section className="space-y-3" id="pembagian">
        <h2 className="font-display text-xl font-black">{g.bagian.pembagian}</h2>
        <nav className="flex flex-wrap gap-2" aria-label={g.bagian.pembagian}>
          {(
            [
              ["semua", g.filter.semua, d.peserta.length],
              ["belum", g.filter.belum, belum.length],
            ] as const
          ).map(([f, label, n]) => {
            const aktif = (f === "belum") === hanyaBelum;
            return (
              <Link
                key={f}
                href={`/host/kelompok/${d.kelas.id}${f === "belum" ? "?f=belum" : ""}#pembagian`}
                aria-current={aktif ? "true" : undefined}
                className={cx(
                  "rounded-full px-3 py-1.5 text-sm font-semibold",
                  aktif ? "bg-mint text-green-700" : "border border-line bg-white",
                )}
              >
                {label} ({n})
              </Link>
            );
          })}
        </nav>
        {belum.length > 0 && (
          <p className="text-sm text-ink-soft">{d.kelompok.length ? g.usulanLede : g.tanpaUsulan}</p>
        )}
        <FormAcara action={simpanPembagianAction} baru={false} label={g.simpanPembagian}>
          <input type="hidden" name="classId" value={d.kelas.id} />
          <Tabel
            label={g.bagian.pembagian}
            kolom={g.kolomPeserta}
            kosong={rows.length === 0 ? g.kosongPeserta : undefined}
          >
            {rows.map((p) => {
              const asal = p.groupId ? d.kelompok.find((x) => x.id === p.groupId) : null;
              const terkunci = !!asal?.terkunci;
              const nilai = p.groupId ?? p.usulan ?? "";
              return (
                <tr key={p.id}>
                  <td className="font-semibold">{p.name}</td>
                  <td>{p.city ?? ""}</td>
                  <td className="whitespace-normal">
                    {p.bidang ?? <span className="text-ink-soft">{g.bidangKosong}</span>}
                  </td>
                  <td>
                    <Chip tone={p.status === "terbuka" ? "mint" : "warn"}>{g.statusKelas[p.status]}</Chip>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <Select
                        // Kunci ikut usulan: setelah kelompok pertama dibuat, pilihan terisi tanpa muat ulang (temuan simulasi S1).
                        key={`${p.id}:${nilai}`}
                        name={`g:${p.id}`}
                        defaultValue={nilai}
                        disabled={terkunci}
                        aria-label={`${g.kolomPeserta[4]} ${p.name}`}
                        className={cx("w-64 disabled:opacity-60", !p.groupId && "border-warn")}
                      >
                        <option value="">{g.belumBerkelompok}</option>
                        {d.kelompok.map((x) => (
                          <option key={x.id} value={x.id} disabled={x.terkunci && x.id !== p.groupId}>
                            {x.name} · {x.mentor} ({x.anggota}/{d.kapasitas})
                          </option>
                        ))}
                      </Select>
                      {!p.groupId && p.usulan && (
                        <Chip tone="warn" title={namaKelompok.get(p.usulan)}>
                          {g.usulan}
                        </Chip>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </Tabel>
        </FormAcara>
      </section>
    </div>
  );
}
