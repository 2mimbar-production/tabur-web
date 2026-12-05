import { requireCapability } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { listClasses } from "@/features/kelas/service";
import { KepalaAcara } from "../../kepala";
import { FormKelas } from "../form";

export const metadata = { title: k.host.acara.judulBaruKelas };

export default async function KelasBaru() {
  await requireCapability("content.manage", "/host/acara/kelas/baru");
  const kelas = await listClasses();
  const siklusBerikut = Math.max(0, ...kelas.map((c) => c.cycleNo)) + 1;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <KepalaAcara judul={k.host.acara.judulBaruKelas} />
      <FormKelas c={null} siklusBerikut={siklusBerikut} />
    </div>
  );
}
