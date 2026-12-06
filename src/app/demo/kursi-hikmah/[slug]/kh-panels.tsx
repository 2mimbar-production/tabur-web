"use client";

import { UnggahBerkasKarya } from "@/components/unggah-berkas-karya";

import { useActionState, useState } from "react";
import { k } from "@/content/kamus";
import { khAction } from "@/features/kelas/kh-demo-actions";
import { Field, Input, Notice, Select, Textarea, cx } from "@/components/ui";
import { IconCheckCircle, IconPlayCircle } from "@/components/icons";
import { khBtn, khBtnGhost } from "./kh-style";

function useKh() {
  return useActionState(khAction, null);
}

function Hasil({ state }: { state: Awaited<ReturnType<typeof khAction>> }) {
  if (state?.ok) return <Notice tone="mint">{state.ok}</Notice>;
  if (state?.error) return <Notice tone="red">{state.error}</Notice>;
  return null;
}

function Hidden({ slug, kind }: { slug: string; kind: string }) {
  return (
    <>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="kind" value={kind} />
    </>
  );
}

/** Satu baris materi: klik untuk membuka kontrol "tandai disimak" (tiruan pemutar video). */
export function VideoItem({
  slug,
  video,
  percent,
  watched,
}: {
  slug: string;
  video: { id: string; title: string; durasi: string };
  percent: number;
  watched: boolean;
}) {
  const [state, action, pending] = useKh();
  const [pct, setPct] = useState(percent > 0 && percent < 100 ? percent : 100);
  return (
    <details className="group border-t border-kh-line">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-3 px-4 py-2.5 hover:bg-kh-band/60 sm:px-5 [&::-webkit-details-marker]:hidden">
        {watched ? (
          <IconCheckCircle size={16} className="shrink-0 text-kh-amber-line" />
        ) : (
          <IconPlayCircle size={16} className="shrink-0 text-kh-muted" strokeWidth={1.6} />
        )}
        <span className="min-w-0 flex-1 text-[13px] text-kh-ink">{video.title}</span>
        <span className="text-xs text-kh-muted tabular-nums">{video.durasi}</span>
      </summary>
      <form action={action} className="space-y-3 bg-kh-band/60 px-4 py-3 sm:px-5">
        <Hidden slug={slug} kind="video" />
        <input type="hidden" name="videoId" value={video.id} />
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex flex-1 items-center gap-2 text-xs text-kh-muted">
            {k.kh.progres}
            <input
              type="range"
              className="min-w-0 flex-1 accent-kh-amber-line"
              name="percent"
              min={0}
              max={100}
              step={5}
              value={pct}
              onChange={(e) => setPct(Number(e.target.value))}
              aria-label={`${k.kh.progres} ${video.title}`}
            />
            <span className="w-10 text-right font-mono text-kh-ink">{pct}%</span>
          </label>
          <button className={khBtnGhost} disabled={pending}>
            {k.kh.tandaiDisimak}
          </button>
        </div>
        <Hasil state={state} />
      </form>
    </details>
  );
}

export function SesiItem({
  slug,
  sesi,
  hadir,
  lewat,
}: {
  slug: string;
  sesi: { id: string; judul: string; waktu: string };
  hadir: boolean;
  lewat: boolean;
}) {
  const [state, action, pending] = useKh();
  const waktu = new Date(sesi.waktu).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
  return (
    <li className="border-t border-kh-line py-3 first:border-t-0">
      <form action={action} className="flex items-start gap-3">
        <Hidden slug={slug} kind="live" />
        <input type="hidden" name="sessionId" value={sesi.id} />
        <div className={`min-w-0 flex-1 ${lewat ? "text-kh-muted" : "text-kh-ink"}`}>
          <p className="text-[13px]">{sesi.judul}</p>
          <p className="text-xs">{waktu}</p>
        </div>
        {hadir ? (
          <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-kh-amber-ink">
            <IconCheckCircle size={14} /> {k.kh.hadir}
          </span>
        ) : (
          <button className={cx(khBtnGhost, "min-h-7 px-2.5 text-xs")} disabled={pending}>
            {k.kh.hadirLive}
          </button>
        )}
      </form>
      <Hasil state={state} />
    </li>
  );
}

type Bidang = { bidang: string; name: string }[];

/** Satu sumber bidang ilmu untuk ide, karya kelas, dan karya di luar kelas (evaluasi A4, keputusan #110). */
function BidangOptions({ bidang }: { bidang: Bidang }) {
  return (
    <>
      <option value="" disabled>
        —
      </option>
      {bidang.map((b) => (
        <option key={b.bidang} value={b.bidang}>
          {k.kebun.bidangOpsi(b.bidang, b.name)}
        </option>
      ))}
    </>
  );
}

export function IdeForm({ slug, bidang }: { slug: string; bidang: Bidang }) {
  const [state, action, pending] = useKh();
  return (
    <form action={action} className="space-y-3">
      <Hidden slug={slug} kind="idea" />
      <p className="text-[13px] text-kh-muted">{k.kh.ideLede}</p>
      <Field label={k.kh.ayat} htmlFor="ayat">
        <Input id="ayat" name="ayatRef" placeholder="QS Al-Insyirah: 5–6" required />
      </Field>
      <Field label={k.kh.bidang} htmlFor="bidang">
        <Select id="bidang" name="bidang" required defaultValue="">
          <BidangOptions bidang={bidang} />
        </Select>
      </Field>
      <Field label={k.kh.ideIsi} htmlFor="ide">
        <Textarea id="ide" name="text" />
      </Field>
      <Hasil state={state} />
      <button className={khBtn} disabled={pending}>
        {k.kh.kirimIde}
      </button>
    </form>
  );
}

export type IdeAkhir = { ayatRef: string; bidang: string; text: string } | null;

export function KaryaForm({
  slug,
  bidang,
  methods,
  ide,
}: {
  slug: string;
  bidang: Bidang;
  methods: string[];
  ide: IdeAkhir;
}) {
  const [state, action, pending] = useKh();
  const bidangIde = ide && bidang.some((b) => b.bidang === ide.bidang) ? ide.bidang : "";
  return (
    <form action={action} className="space-y-3">
      <Hidden slug={slug} kind="work" />
      <p className="text-[13px] text-kh-muted">{k.kh.karyaLede}</p>
      {ide && (
        <div className="rounded-[10px] bg-kh-band px-3 py-2 text-[13px] text-kh-ink">
          <p className="font-semibold">{k.kh.dariIde}</p>
          <p>
            {ide.ayatRef} · {ide.bidang}
          </p>
          {ide.text && <p className="text-kh-muted">{ide.text}</p>}
        </div>
      )}
      <Field label={k.kh.judulKarya} htmlFor="judul">
        <Input id="judul" name="title" required maxLength={200} />
      </Field>
      <UnggahBerkasKarya targetId="isi" />
      <Field label={k.kh.isiKarya} htmlFor="isi">
        <Textarea id="isi" name="body" className="min-h-40" />
      </Field>
      <Field label={k.kh.ayat} htmlFor="ayat-karya">
        <Input
          id="ayat-karya"
          name="ayatRef"
          placeholder="QS Al-Insyirah: 5–6"
          required
          defaultValue={ide?.ayatRef ?? ""}
        />
      </Field>
      <Field label={k.kh.bidang} htmlFor="bidang-karya">
        <Select id="bidang-karya" name="bidang" required defaultValue={bidangIde}>
          <BidangOptions bidang={bidang} />
        </Select>
      </Field>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">{k.kh.caraTanam}</legend>
        {methods.map((m, i) => (
          <label key={m} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="methods"
              value={m}
              defaultChecked={i === 0}
              className="size-5 accent-kh-amber-line"
            />{" "}
            {m}
          </label>
        ))}
      </fieldset>
      <Hasil state={state} />
      <button className={khBtn} disabled={pending}>
        {k.kh.kumpulkan}
      </button>
    </form>
  );
}

export function StageForm({ slug, stage }: { slug: string; stage: string | null }) {
  const [state, action, pending] = useKh();
  return (
    <form action={action} className="space-y-2">
      <Hidden slug={slug} kind="stage" />
      <Field label={k.kh.tahap} htmlFor="kh-stage">
        <Select id="kh-stage" name="stage" defaultValue={stage ?? k.kh.tahapList[0]}>
          {k.kh.tahapList.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </Select>
      </Field>
      <Hasil state={state} />
      <button className={khBtnGhost} disabled={pending}>
        {k.kh.ubahTahap}
      </button>
    </form>
  );
}
