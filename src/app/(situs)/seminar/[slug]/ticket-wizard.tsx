"use client";

import { useActionState, useState } from "react";
import type { TicketField } from "@/db/schema";
import { k } from "@/content/kamus";
import { rupiah } from "@/lib/format";
import { registerTicketAction } from "@/features/tiket/actions";
import { Button, Card, Checkbox, Field, Input, Notice, Select, Textarea, cx } from "@/components/ui";

type Profile = Record<"nama" | "email" | "whatsapp" | "gender" | "lahir" | "kota", string | null>;

/** Alur tiket 4 langkah (SPEC §6.1): pilih seminar → lengkapi tiket → sedekah → konfirmasi. */
export function TicketWizard({
  slug,
  title,
  fields,
  sedekahOptions,
  profile,
}: {
  slug: string;
  title: string;
  fields: TicketField[];
  sedekahOptions: number[];
  profile: Profile;
}) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | boolean>>({});
  const [agree, setAgree] = useState(false);
  const [sedekah, setSedekah] = useState<string>("0");
  const [custom, setCustom] = useState("");
  const [state, action, pending] = useActionState(registerTicketAction, null);

  const missing = fields.filter((f) => f.required && !answers[f.key]);
  const step2Valid = missing.length === 0 && agree;
  const amount = sedekah === "custom" ? Number(custom) || 0 : Number(sedekah);

  return (
    <Card>
      <ol className="mb-5 grid grid-cols-4 gap-1" aria-label={k.seminar.daftar}>
        {k.seminar.langkah.map((l, i) => (
          <li key={l} aria-current={i === step ? "step" : undefined} className="text-center">
            <span className={cx("mx-auto mb-1 block h-1.5 rounded-full", i <= step ? "bg-green-700" : "bg-mint")} />
            <span className={cx("text-[11px] font-semibold", i === step ? "text-green-700" : "text-ink-soft")}>
              {l}
            </span>
          </li>
        ))}
      </ol>

      <form action={action} className="space-y-5">
        <input type="hidden" name="slug" value={slug} />
        {/* Semua nilai tetap terkirim walau langkahnya tersembunyi */}
        {Object.entries(answers).map(([key, v]) => (
          <input key={key} type="hidden" name={key} value={String(v)} />
        ))}
        {agree && <input type="hidden" name="agreeHangus" value="on" />}
        <input type="hidden" name="sedekah" value={sedekah} />
        <input type="hidden" name="sedekahCustom" value={custom} />

        {step === 0 && (
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-black">{title}</h2>
            <p className="text-sm text-ink-soft">{k.seminar.gratis}</p>
            <Button type="button" onClick={() => setStep(1)}>
              {k.seminar.daftar}
            </Button>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-cream p-4">
              <h3 className="text-sm font-bold">{k.tiket.profilJudul}</h3>
              <p className="mb-2 text-xs text-ink-soft">{k.tiket.profilHint}</p>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
                {(Object.keys(profile) as (keyof Profile)[]).map((key) => (
                  <div key={key} className="flex gap-2">
                    <dt className="text-ink-soft">{k.akun.field[key]}:</dt>
                    <dd className="font-semibold">{profile[key] ?? "–"}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <h3 className="font-bold">{k.tiket.isianJudul}</h3>
            {fields.map((f) => {
              const val = String(answers[f.key] ?? "");
              const picked = f.type === "multi" ? val.split("|").filter(Boolean) : val ? [val] : [];
              const set = (v: string) => setAnswers({ ...answers, [f.key]: v });
              const chip = (on: boolean) =>
                cx(
                  "cursor-pointer rounded-full border px-4 py-2 text-sm",
                  on ? "border-green-700 bg-mint font-bold text-green-700" : "border-line bg-white",
                );
              return (
                <Field key={f.key} label={f.label + (f.required ? " *" : "")} htmlFor={`f-${f.key}`} hint={f.hint}>
                  {f.type === "select" ? (
                    <Select id={`f-${f.key}`} value={val} onChange={(e) => set(e.target.value)}>
                      <option value="">—</option>
                      {f.options?.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </Select>
                  ) : f.type === "radio" ? (
                    <div role="radiogroup" aria-label={f.label} className="flex flex-wrap gap-2">
                      {f.options?.map((o) => (
                        <label key={o} className={chip(val === o)}>
                          <input
                            type="radio"
                            className="sr-only"
                            name={`radio-${f.key}`}
                            checked={val === o}
                            onChange={() => set(o)}
                          />
                          {o}
                        </label>
                      ))}
                    </div>
                  ) : f.type === "multi" ? (
                    <div role="group" aria-label={f.label} className="flex flex-wrap gap-2">
                      {f.options?.map((o) => (
                        <label key={o} className={chip(picked.includes(o))}>
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={picked.includes(o)}
                            onChange={(e) =>
                              set((e.target.checked ? [...picked, o] : picked.filter((x) => x !== o)).join("|"))
                            }
                          />
                          {o}
                        </label>
                      ))}
                    </div>
                  ) : f.type === "checkbox" ? (
                    <Checkbox
                      label={f.label}
                      checked={!!answers[f.key]}
                      onChange={(e) => setAnswers({ ...answers, [f.key]: e.target.checked })}
                    />
                  ) : f.type === "textarea" ? (
                    <Textarea id={`f-${f.key}`} value={val} maxLength={2000} onChange={(e) => set(e.target.value)} />
                  ) : (
                    <Input id={`f-${f.key}`} value={val} maxLength={300} onChange={(e) => set(e.target.value)} />
                  )}
                  {f.otherOption && picked.includes(f.otherOption) && (
                    <Input
                      aria-label={`${f.label}: ${f.otherOption}`}
                      placeholder={k.tiket.lainnyaPlaceholder}
                      maxLength={200}
                      value={String(answers[`${f.key}_lainnya`] ?? "")}
                      onChange={(e) => setAnswers({ ...answers, [`${f.key}_lainnya`]: e.target.value })}
                    />
                  )}
                </Field>
              );
            })}
            <Checkbox
              label={<b>{k.tiket.hangusLabel}</b>}
              checked={agree}
              onChange={(e) => setAgree(e.target.checked)}
            />
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => setStep(0)}>
                {k.app.kembali}
              </Button>
              <Button
                type="button"
                disabled={!step2Valid}
                aria-describedby={step2Valid ? undefined : "isian-kurang"}
                onClick={() => setStep(2)}
              >
                {k.app.lanjut}
              </Button>
            </div>
            {!step2Valid && (
              <p id="isian-kurang" className="text-sm text-warn-ink" aria-live="polite">
                {k.tiket.belumLengkap(
                  missing.map((f) => f.label),
                  agree,
                )}
              </p>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h3 className="font-display text-xl font-black">{k.sedekah.judul}</h3>
            <p className="text-sm text-ink-soft">{k.sedekah.lede}</p>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={k.sedekah.judul}>
              {[0, ...sedekahOptions].map((v) => (
                <label
                  key={v}
                  className={cx(
                    "cursor-pointer rounded-2xl border p-3 text-center text-sm font-semibold",
                    sedekah === String(v) ? "border-green-700 bg-mint text-green-700" : "border-line",
                  )}
                >
                  <input
                    type="radio"
                    name="sedekah-pilih"
                    className="sr-only"
                    checked={sedekah === String(v)}
                    onChange={() => setSedekah(String(v))}
                  />
                  {v === 0 ? k.sedekah.nantiSaja : rupiah(v)}
                </label>
              ))}
              <label
                className={cx(
                  "col-span-2 cursor-pointer rounded-2xl border p-3 text-sm font-semibold",
                  sedekah === "custom" ? "border-green-700 bg-mint" : "border-line",
                )}
              >
                <input
                  type="radio"
                  name="sedekah-pilih"
                  className="sr-only"
                  checked={sedekah === "custom"}
                  onChange={() => setSedekah("custom")}
                />
                {k.sedekah.nominalLain}
                {sedekah === "custom" && (
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1000}
                    step={1000}
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                    className="mt-2"
                    aria-label={k.sedekah.nominalLain}
                  />
                )}
              </label>
            </div>
            <blockquote className="rounded-2xl border-l-4 border-green-600 bg-cream p-4 text-sm italic">
              {k.sedekah.akad}
            </blockquote>
            <p className="text-xs text-ink-soft">{k.sedekah.lewat}</p>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => setStep(1)}>
                {k.app.kembali}
              </Button>
              <Button type="button" onClick={() => setStep(3)}>
                {k.app.lanjut}
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h3 className="font-display text-xl font-black">{k.tiket.konfirmasiJudul}</h3>
            <dl className="divide-y divide-line rounded-2xl border border-line text-sm">
              <div className="flex justify-between gap-4 p-3">
                <dt className="text-ink-soft">{k.seminar.judul}</dt>
                <dd className="font-semibold">{title}</dd>
              </div>
              <div className="flex justify-between gap-4 p-3">
                <dt className="text-ink-soft">{k.akun.field.nama}</dt>
                <dd className="font-semibold">{profile.nama}</dd>
              </div>
              {fields.map((f) => (
                <div key={f.key} className="flex justify-between gap-4 p-3">
                  <dt className="text-ink-soft">{f.label}</dt>
                  <dd className="text-right font-semibold whitespace-pre-wrap">
                    {answers[f.key] === undefined || answers[f.key] === ""
                      ? "–"
                      : String(answers[f.key]).split("|").join(", ") +
                        (answers[`${f.key}_lainnya`] ? ` (${String(answers[`${f.key}_lainnya`])})` : "")}
                  </dd>
                </div>
              ))}
              <div className="flex justify-between gap-4 p-3">
                <dt className="text-ink-soft">{k.sedekah.judul}</dt>
                <dd className="font-semibold">{amount > 0 ? rupiah(amount) : k.tiket.tanpaSedekah}</dd>
              </div>
            </dl>
            {amount > 0 && <Notice>{k.sedekah.menunggu}</Notice>}
            {state?.error && <Notice tone="red">{state.error}</Notice>}
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => setStep(2)}>
                {k.app.kembali}
              </Button>
              <Button type="submit" disabled={pending}>
                {amount > 0 ? k.tiket.lanjutBayar : k.tiket.ambilTiket}
              </Button>
            </div>
          </div>
        )}
      </form>
    </Card>
  );
}
