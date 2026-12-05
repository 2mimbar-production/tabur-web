import type { Class, Seminar } from "@/db/schema";
import { k } from "@/content/kamus";
import { keInputWaktu } from "@/lib/format";
import { ISIAN_STANDAR } from "@/config/isian-tiket";
import { simpanSeminarAction } from "@/features/host/acara-actions";
import { Field, Input, Notice, Select, Textarea } from "@/components/ui";
import { UnggahGambar } from "@/components/host/unggah-gambar";
import { EditorRundown } from "@/components/host/editor-rundown";
import { EditorIsian } from "@/components/host/editor-isian";
import { Bagian, FormAcara } from "../bagian";

/** Editor seminar: dipakai untuk membuat (tanpa `s`) dan mengubah. */
export function FormSeminar({ s, kelas, jumlahTiket }: { s: Seminar | null; kelas: Class[]; jumlahTiket: number }) {
  const a = k.host.acara;
  const f = a.field;
  const selesai = s?.status === "selesai";
  return (
    <FormAcara action={simpanSeminarAction} baru={!s}>
      {s && <input type="hidden" name="id" value={s.id} />}
      <Bagian judul={a.bagian.dasar}>
        <Field label={f.title} htmlFor="title" hint={s ? a.hint.alamat(`/seminar/${s.slug}`) : a.hint.alamatBaru}>
          <Input id="title" name="title" defaultValue={s?.title ?? ""} required minLength={3} maxLength={120} />
        </Field>
        <Field label={f.theme} htmlFor="theme">
          <Input id="theme" name="theme" defaultValue={s?.theme ?? ""} maxLength={200} />
        </Field>
        <Field label={f.speaker} htmlFor="speaker">
          <Input id="speaker" name="speaker" defaultValue={s?.speaker ?? ""} maxLength={200} />
        </Field>
      </Bagian>

      <Bagian judul={a.bagian.laman}>
        <Field label={f.imageId}>
          <UnggahGambar name="imageId" awal={s?.imageId ?? null} judul={s?.title ?? a.seminar} />
        </Field>
        <Field label={f.description} htmlFor="description" hint={a.hint.deskripsi}>
          <Textarea id="description" name="description" rows={6} defaultValue={s?.description ?? ""} maxLength={5000} />
        </Field>
        <Field label={f.rundown}>
          <EditorRundown name="rundown" awal={s?.rundown ?? []} />
        </Field>
      </Bagian>

      <Bagian judul={a.bagian.waktu}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={f.startsAt} htmlFor="startsAt" hint={a.hint.tanggal}>
            <Input id="startsAt" name="startsAt" type="datetime-local" defaultValue={keInputWaktu(s?.startsAt)} />
          </Field>
          <Field label={f.capacity} htmlFor="capacity">
            <Input
              id="capacity"
              name="capacity"
              type="number"
              min={Math.max(1, jumlahTiket)}
              defaultValue={s?.capacity ?? 500}
              required
            />
          </Field>
        </div>
        <Field label={f.venue} htmlFor="venue" hint={a.hint.tempat}>
          <Textarea id="venue" name="venue" rows={2} defaultValue={s?.venue ?? ""} maxLength={300} />
        </Field>
      </Bagian>

      <Bagian judul={a.bagian.isian}>
        <EditorIsian
          name="ticketFields"
          awal={s ? s.ticketFields : ISIAN_STANDAR}
          standar={ISIAN_STANDAR}
          jumlahTiket={jumlahTiket}
        />
      </Bagian>

      <Bagian judul={a.bagian.kelas}>
        <Field label={f.classId} htmlFor="classId" hint={a.hint.kelas}>
          <Select id="classId" name="classId" defaultValue={s?.classId ?? ""}>
            <option value="">{a.hint.tanpaKelas}</option>
            {kelas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </Select>
        </Field>
      </Bagian>

      <Bagian judul={a.bagian.status}>
        {selesai ? (
          <>
            <input type="hidden" name="status" value="tutup" />
            <Notice>{a.selesaiInfo}</Notice>
          </>
        ) : (
          <Field label={f.status} htmlFor="status" hint={a.statusHint.seminar}>
            <Select id="status" name="status" defaultValue={s?.status ?? "draf"}>
              {(["draf", "buka", "tutup"] as const).map((v) => (
                <option key={v} value={v}>
                  {a.statusSeminar[v]}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </Bagian>
    </FormAcara>
  );
}
