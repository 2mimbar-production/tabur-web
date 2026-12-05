import type { Class } from "@/db/schema";
import { k } from "@/content/kamus";
import { keInputWaktu } from "@/lib/format";
import { program } from "@/config/program";
import { simpanKelasAction } from "@/features/host/acara-actions";
import { Field, Input, Select, Textarea } from "@/components/ui";
import { UnggahGambar } from "@/components/host/unggah-gambar";
import { Bagian, FormAcara } from "../bagian";

/** Editor kelas: dipakai untuk membuat (tanpa `c`) dan mengubah. */
export function FormKelas({ c, siklusBerikut }: { c: Class | null; siklusBerikut: number }) {
  const a = k.host.acara;
  const f = a.field;
  return (
    <FormAcara action={simpanKelasAction} baru={!c}>
      {c && <input type="hidden" name="id" value={c.id} />}
      <Bagian judul={a.bagian.dasar}>
        <Field label={f.title} htmlFor="title" hint={c ? a.hint.alamat(`/kelas/${c.slug}`) : a.hint.alamatBaru}>
          <Input id="title" name="title" defaultValue={c?.title ?? ""} required minLength={3} maxLength={120} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={f.cycleNo} htmlFor="cycleNo">
            <Input
              id="cycleNo"
              name="cycleNo"
              type="number"
              min={0}
              defaultValue={c?.cycleNo ?? siklusBerikut}
              required
            />
          </Field>
          <Field label={f.startsAt} htmlFor="startsAt" hint={a.hint.tanggal}>
            <Input id="startsAt" name="startsAt" type="datetime-local" defaultValue={keInputWaktu(c?.startsAt)} />
          </Field>
        </div>
        <Field label={f.theme} htmlFor="theme">
          <Input id="theme" name="theme" defaultValue={c?.theme ?? ""} maxLength={200} />
        </Field>
      </Bagian>

      <Bagian judul={a.bagian.laman}>
        <Field label={f.imageId}>
          <UnggahGambar name="imageId" awal={c?.imageId ?? null} judul={c?.title ?? a.kelas} />
        </Field>
        <Field label={f.description} htmlFor="description" hint={a.hint.deskripsi}>
          <Textarea id="description" name="description" rows={6} defaultValue={c?.description ?? ""} maxLength={5000} />
        </Field>
      </Bagian>

      <Bagian judul={a.bagian.harga}>
        <Field label={f.price} htmlFor="price" hint={a.hint.harga}>
          <Input id="price" name="price" type="number" min={1000} step={1000} defaultValue={c?.price ?? ""} />
        </Field>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            name="priceIsExample"
            defaultChecked={c?.priceIsExample ?? false}
            className="size-5 accent-green-700"
          />
          {f.priceIsExample}
        </label>
      </Bagian>

      <Bagian judul={a.bagian.kh}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={f.khCourseRef} htmlFor="khCourseRef" hint={a.hint.kh}>
            <Input id="khCourseRef" name="khCourseRef" defaultValue={c?.khCourseRef ?? ""} maxLength={120} />
          </Field>
          <Field label={f.mentorCapacity} htmlFor="mentorCapacity">
            <Input
              id="mentorCapacity"
              name="mentorCapacity"
              type="number"
              min={1}
              defaultValue={c?.mentorCapacity ?? program.defaultMentorCapacity}
              required
            />
          </Field>
        </div>
      </Bagian>

      <Bagian judul={a.bagian.status}>
        <Field label={f.status} htmlFor="status" hint={a.statusHint.kelas}>
          <Select id="status" name="status" defaultValue={c?.status ?? "draf"}>
            {(["draf", "buka", "berjalan", "selesai"] as const).map((v) => (
              <option key={v} value={v}>
                {a.statusKelas[v]}
              </option>
            ))}
          </Select>
        </Field>
      </Bagian>
    </FormAcara>
  );
}
