import { k } from "@/content/kamus";
import { publicPrograms } from "@/features/amal/service";
import { Chip, PageTitle } from "@/components/ui";
import { DaftarProgramLangsung } from "@/components/amal/kartu-program";

export const metadata = { title: k.amal.kicker };
export const dynamic = "force-dynamic";

/** Tabur Amal Club: daftar program wakaf pilihan host (SPEC §7.4). */
export default async function AmalClub() {
  const programs = await publicPrograms();
  return (
    <div>
      <PageTitle kicker={<Chip>{k.amal.kicker}</Chip>} title={k.amal.judul} lede={k.amal.lede} />
      <DaftarProgramLangsung initial={programs} />
      <p className="mt-6 text-xs text-ink-soft">{k.amal.beramalHint}</p>
    </div>
  );
}
