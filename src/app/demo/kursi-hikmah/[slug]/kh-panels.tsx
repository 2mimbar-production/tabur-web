"use client";

import { useActionState, useState } from "react";
import { k } from "@/content/kamus";
import { khAction } from "@/features/kelas/kh-demo-actions";
import { Field, Input, Notice, Select, Textarea, cx } from "@/components/ui";

const VIDEOS = k.kh.videoList;

const panel = "rounded-[20px] bg-white p-5";
const btn =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-kh-navy px-5 text-sm font-semibold text-white hover:bg-[#173b4b] disabled:opacity-50";

export function KhPanels({
  slug,
  stage,
  lastVideo,
  bidang,
  methods,
}: {
  slug: string;
  stage: string | null;
  lastVideo: { videoId: string; percent: number } | null;
  bidang: { bidang: string; name: string }[];
  methods: string[];
}) {
  const [state, action, pending] = useActionState(khAction, null);
  const [pct, setPct] = useState<Record<string, number>>(lastVideo ? { [lastVideo.videoId]: lastVideo.percent } : {});

  return (
    <div className="space-y-4">
      {state?.ok && <Notice tone="mint">{state.ok}</Notice>}
      {state?.error && <Notice tone="red">{state.error}</Notice>}

      <section className={panel}>
        <h2 className="mb-3 font-bold text-kh-navy">{k.kh.video}</h2>
        <ul className="space-y-3">
          {VIDEOS.map((v) => (
            <li key={v.id}>
              <form
                action={action}
                className="flex flex-col gap-2 rounded-xl bg-[#eef2f4] p-3 sm:flex-row sm:items-center"
              >
                <input type="hidden" name="slug" value={slug} />
                <input type="hidden" name="kind" value="video" />
                <input type="hidden" name="videoId" value={v.id} />
                <span className="flex-1 text-sm font-semibold">{v.title}</span>
                <label className="flex items-center gap-2 text-xs">
                  {k.kh.progres}
                  <input
                    type="range"
                    className="accent-kh-navy"
                    name="percent"
                    min={0}
                    max={100}
                    step={5}
                    value={pct[v.id] ?? 100}
                    onChange={(e) => setPct({ ...pct, [v.id]: Number(e.target.value) })}
                    aria-label={`${k.kh.progres} ${v.title}`}
                  />
                  <span className="w-9 text-right font-mono">{pct[v.id] ?? 100}%</span>
                </label>
                <button className={btn} disabled={pending}>
                  {k.kh.tandaiDisimak}
                </button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section className={cx(panel, "grid gap-4 sm:grid-cols-2")}>
        <form action={action} className="space-y-2">
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="kind" value="live" />
          <input type="hidden" name="sessionId" value="live-2" />
          <h2 className="font-bold text-kh-navy">{k.kh.live}</h2>
          <p className="text-sm text-ink-soft">{k.kh.liveNama}</p>
          <button className={btn} disabled={pending}>
            {k.kh.hadirLive}
          </button>
        </form>
        <form action={action} className="space-y-2">
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="kind" value="stage" />
          <h2 className="font-bold text-kh-navy">{k.kh.tahap}</h2>
          <Select name="stage" defaultValue={stage ?? k.kh.tahapList[0]} aria-label={k.kh.tahap}>
            {k.kh.tahapList.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
          <button className={btn} disabled={pending}>
            {k.kh.ubahTahap}
          </button>
        </form>
      </section>

      <section className={panel}>
        <h2 className="font-bold text-kh-navy">{k.kh.ideJudul}</h2>
        <p className="mb-3 text-sm text-ink-soft">{k.kh.ideLede}</p>
        <form action={action} className="space-y-3">
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="kind" value="idea" />
          <Field label={k.kh.ayat} htmlFor="ayat">
            <Input id="ayat" name="ayatRef" placeholder="QS Al-Insyirah: 5–6" required />
          </Field>
          <Field label={k.kh.bidang} htmlFor="bidang">
            <Select id="bidang" name="bidang" required defaultValue="">
              <option value="" disabled>
                —
              </option>
              {bidang.map((b) => (
                <option key={b.bidang} value={b.bidang}>
                  {b.bidang}
                </option>
              ))}
              <option value="lainnya">{k.kh.lainnya}</option>
            </Select>
          </Field>
          <Field label={k.kh.ideIsi} htmlFor="ide">
            <Textarea id="ide" name="text" />
          </Field>
          <button className={btn} disabled={pending}>
            {k.kh.kirimIde}
          </button>
        </form>
      </section>

      <section className={panel}>
        <h2 className="font-bold text-kh-navy">{k.kh.karyaJudul}</h2>
        <p className="mb-3 text-sm text-ink-soft">{k.kh.karyaLede}</p>
        <form action={action} className="space-y-3">
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="kind" value="work" />
          <Field label={k.kh.judulKarya} htmlFor="judul">
            <Input id="judul" name="title" required maxLength={200} />
          </Field>
          <Field label={k.kh.isiKarya} htmlFor="isi">
            <Textarea id="isi" name="body" className="min-h-40" />
          </Field>
          <Field label={k.kh.ayat} htmlFor="ayat-karya">
            <Input id="ayat-karya" name="ayatRef" placeholder="QS Al-Insyirah: 5–6" required />
          </Field>
          <Field label={k.kh.bidang} htmlFor="bidang-karya">
            <Select id="bidang-karya" name="bidang" required defaultValue="">
              <option value="" disabled>
                —
              </option>
              {bidang.map((b) => (
                <option key={b.bidang} value={b.bidang}>
                  {b.bidang}
                </option>
              ))}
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
                  className="size-5 accent-kh-navy"
                />{" "}
                {m}
              </label>
            ))}
          </fieldset>
          <button className={btn} disabled={pending}>
            {k.kh.kumpulkan}
          </button>
        </form>
      </section>
    </div>
  );
}
