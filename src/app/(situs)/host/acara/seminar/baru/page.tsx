import { requireCapability } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { listClasses } from "@/features/kelas/service";
import { KepalaAcara } from "../../kepala";
import { FormSeminar } from "../form";

export const metadata = { title: k.host.acara.judulBaruSeminar };

export default async function SeminarBaru() {
  await requireCapability("content.manage", "/host/acara/seminar/baru");
  const kelas = await listClasses();
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <KepalaAcara judul={k.host.acara.judulBaruSeminar} />
      <FormSeminar s={null} kelas={kelas} jumlahTiket={0} />
    </div>
  );
}
