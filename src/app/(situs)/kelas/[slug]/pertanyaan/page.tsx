import { notFound } from "next/navigation";
import Link from "@/components/link";
import { requireUser } from "@/lib/auth/session";
import { k, istilah } from "@/content/kamus";
import { PANJANG_PERTANYAAN_LIVE, MAKS_PERTANYAAN_LIVE_PER_PESERTA } from "@/config/fase";
import { getClassBySlug } from "@/features/kelas/service";
import { PertanyaanError, ruangPertanyaan } from "@/features/kelas/pertanyaan-live";
import {
  aturRuangAction,
  ikutBertanyaAction,
  kirimPertanyaanAction,
  statusPertanyaanAction,
  tarikPertanyaanAction,
} from "@/features/kelas/pertanyaan-live-actions";
import { ActionForm } from "@/components/action-form";
import { ConfirmButton } from "@/components/confirm-button";
import { Tabel } from "@/components/tabel";
import { Button, Card, Chip, Empty, Notice, Textarea } from "@/components/ui";
import { tanggal } from "@/lib/format";

export const metadata = { title: k.pertanyaanLive.judul };

const t = k.pertanyaanLive;

type Ruang = Awaited<ReturnType<typeof ruangPertanyaan>>;
type Q = Ruang["aktif"][number];

/** Ruang Pertanyaan Live (keputusan #109). Peserta: kartu dengan +1; mentor, host, pengampu: tabel. */
export default async function PertanyaanLive({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUser(`/kelas/${slug}/pertanyaan`);
  const c = await getClassBySlug(slug);
  if (!c) notFound();
  let r: Ruang;
  try {
    r = await ruangPertanyaan(user, c.id);
  } catch (e) {
    if (e instanceof PertanyaanError) return <Notice tone="red">{e.message}</Notice>;
    throw e;
  }
  const staf = r.peran !== "peserta";
  const kembali = {
    staf: `/host/kelas/${c.id}`,
    mentor: "/mentor",
    pengampu: "/pengampu",
    peserta: `/kelas/${c.slug}`,
  }[r.peran];
  const hidden = (
    <>
      <input type="hidden" name="slug" value={c.slug} />
      <input type="hidden" name="classId" value={c.id} />
    </>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link href={kembali} className="text-sm font-semibold text-green-700 hover:underline">
          ← {c.title}
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Chip>
            {istilah.siklus} {c.cycleNo}
          </Chip>
          <Chip tone={r.buka ? "mint" : "abu"}>{t.ringkasan(r.aktif.length, r.dibahas.length)}</Chip>
        </div>
        <h1 className="font-display mt-3 text-4xl font-black">{t.judul}</h1>
        <p className="mt-2 text-ink-soft">{staf ? t.ledeStaf : t.lede}</p>
      </div>

      {!r.terlihat ? (
        <Notice>{t.belumBuka}</Notice>
      ) : r.kelas.liveQuestionsClosedAt ? (
        <Notice tone="mint">
          {staf ? t.ditutupStaf(tanggal(r.kelas.liveQuestionsClosedAt, true) ?? "") : t.ditutup}
        </Notice>
      ) : !r.buka ? (
        <Notice>{r.lewat ? t.lewatFase : t.belumBuka}</Notice>
      ) : null}

      {r.bolehMenutup && (
        <ActionForm action={aturRuangAction} className="flex flex-wrap items-center gap-3">
          {hidden}
          <input type="hidden" name="tutup" value={r.kelas.liveQuestionsClosedAt ? "0" : "1"} />
          {r.kelas.liveQuestionsClosedAt ? (
            <Button variant="secondary">{t.buka}</Button>
          ) : (
            <ConfirmButton message={t.tutupKonfirmasi} variant="primary">
              {t.tutup}
            </ConfirmButton>
          )}
        </ActionForm>
      )}

      {r.peran === "peserta" && r.buka && (
        <Card>
          {r.bolehBertanya ? (
            <ActionForm action={kirimPertanyaanAction} className="space-y-3">
              {hidden}
              <label htmlFor="pl-body" className="font-display text-lg font-black">
                {t.tulis}
              </label>
              <Textarea
                id="pl-body"
                name="body"
                required
                maxLength={PANJANG_PERTANYAAN_LIVE}
                placeholder={t.placeholder}
                className="min-h-24"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-ink-soft">{t.sisa(r.sisaKuota, MAKS_PERTANYAAN_LIVE_PER_PESERTA)}</span>
                <Button>{t.kirim}</Button>
              </div>
            </ActionForm>
          ) : (
            <p className="text-sm text-ink-soft">{t.errors.kuota(MAKS_PERTANYAAN_LIVE_PER_PESERTA)}</p>
          )}
        </Card>
      )}

      {r.terlihat &&
        (staf ? (
          <>
            <Bagian judul={t.bagian.aktif}>
              <TabelStaf r={r} daftar={r.aktif} slug={c.slug} kosong={t.kosongStaf} />
            </Bagian>
            {r.dibahas.length > 0 && (
              <Bagian judul={t.bagian.dibahas}>
                <TabelStaf r={r} daftar={r.dibahas} slug={c.slug} />
              </Bagian>
            )}
            {r.disembunyikan.length > 0 && (
              <Bagian judul={t.bagian.disembunyikan}>
                <TabelStaf r={r} daftar={r.disembunyikan} slug={c.slug} />
              </Bagian>
            )}
          </>
        ) : (
          <>
            <Bagian judul={t.bagian.aktif}>
              {r.aktif.length === 0 ? (
                <Empty>{t.kosong}</Empty>
              ) : (
                <ul className="space-y-3">
                  {r.aktif.map((q) => (
                    <KartuPeserta key={q.id} q={q} slug={c.slug} bolehIkut={r.bolehIkut} />
                  ))}
                </ul>
              )}
            </Bagian>
            {r.dibahas.length > 0 && (
              <Bagian judul={t.bagian.dibahas}>
                <ul className="space-y-3">
                  {r.dibahas.map((q) => (
                    <KartuPeserta key={q.id} q={q} slug={c.slug} bolehIkut={false} />
                  ))}
                </ul>
              </Bagian>
            )}
          </>
        ))}
    </div>
  );
}

function Bagian({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-display text-xl font-black">{judul}</h2>
      {children}
    </section>
  );
}

function KartuPeserta({ q, slug, bolehIkut }: { q: Q; slug: string; bolehIkut: boolean }) {
  return (
    <li>
      <Card className="space-y-3 p-4">
        <p className="break-words whitespace-pre-line">{q.body}</p>
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
          {q.milikku ? <Chip>{t.milikmu}</Chip> : <span>{t.oleh(q.nama)}</span>}
          {q.status === "dibahas" && <Chip tone="mint">{t.status.dibahas}</Chip>}
          <span className="font-semibold text-ink">{t.jumlahIkut(q.suara)}</span>
          <span className="ml-auto flex items-center gap-2">
            {bolehIkut && !q.milikku && (
              <ActionForm action={ikutBertanyaAction}>
                <input type="hidden" name="slug" value={slug} />
                <input type="hidden" name="questionId" value={q.id} />
                <input type="hidden" name="ikut" value={q.ikut ? "0" : "1"} />
                <Button variant={q.ikut ? "primary" : "secondary"} className="min-h-9 px-3" aria-pressed={q.ikut}>
                  {q.ikut ? t.ikutAktif : t.ikut}
                </Button>
              </ActionForm>
            )}
            {bolehIkut && q.milikku && (
              <ActionForm action={tarikPertanyaanAction}>
                <input type="hidden" name="slug" value={slug} />
                <input type="hidden" name="questionId" value={q.id} />
                <ConfirmButton message={t.tarikKonfirmasi} variant="ghost" className="min-h-9 px-2 text-xs">
                  {t.tarik}
                </ConfirmButton>
              </ActionForm>
            )}
          </span>
        </div>
      </Card>
    </li>
  );
}

function TabelStaf({ r, daftar, slug, kosong }: { r: Ruang; daftar: Q[]; slug: string; kosong?: string }) {
  const tombol = (q: Q, status: "aktif" | "dibahas" | "disembunyikan", label: string, primary = false) => (
    <ActionForm action={statusPertanyaanAction}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="questionId" value={q.id} />
      <input type="hidden" name="status" value={status} />
      <Button variant={primary ? "primary" : "ghost"} className="min-h-9 px-3 text-xs">
        {label}
      </Button>
    </ActionForm>
  );
  return (
    <Tabel label={t.judul} kolom={t.kolomStaf} kosong={daftar.length === 0 ? kosong : undefined}>
      {daftar.map((q) => (
        <tr key={q.id}>
          <td className="font-display text-lg font-black">{q.suara}</td>
          <td className="max-w-sm min-w-56 break-words whitespace-pre-line">{q.body}</td>
          <td className="whitespace-nowrap">{q.nama}</td>
          <td>
            <div className="flex flex-col items-start gap-1">
              {q.status === "aktif" && r.bolehMenandai && tombol(q, "dibahas", t.tandaiDibahas, true)}
              {q.status === "dibahas" && r.bolehMenandai && tombol(q, "aktif", t.batalDibahas)}
              {q.status === "aktif" && r.bolehMenyembunyikan && tombol(q, "disembunyikan", t.sembunyikan)}
              {q.status === "disembunyikan" && r.bolehMenyembunyikan && tombol(q, "aktif", t.tampilkan)}
            </div>
          </td>
        </tr>
      ))}
    </Tabel>
  );
}
