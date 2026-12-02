import { getCurrentUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { program } from "@/config/program";
import { rupiah, tanggal } from "@/lib/format";
import { getCampaign } from "@/features/amal/service";
import { ButtonLink, Card, Chip, Contoh, PageTitle, Progress } from "@/components/ui";
import { WakafForm } from "./wakaf-form";

export const metadata = { title: k.amal.kicker };

export default async function AmalClub() {
  const user = await getCurrentUser();
  const { data, fetchedAt } = await getCampaign();
  const total = data.milestones.reduce((a, m) => a + m.collected, 0);
  const target = data.milestones.reduce((a, m) => a + m.target, 0);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.4fr)_1fr]">
      <section>
        <PageTitle kicker={<Chip>{k.amal.kicker}</Chip>} title={data.title} lede={k.amal.lede} />
        <Card className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="text-xs text-ink-soft">{k.amal.terkumpul}</div>
              <div className="font-display text-2xl font-black sm:text-3xl">
                {rupiah(total)}
                <Contoh />
              </div>
            </div>
            <div className="text-sm text-ink-soft sm:text-right">
              {k.amal.target} {rupiah(target)}
            </div>
          </div>
          <Progress value={total} max={target} label={k.amal.terkumpul} />
          <p className="text-xs text-ink-soft">
            {k.amal.diperbarui}: {tanggal(fetchedAt, true)}
          </p>
        </Card>
        <h2 className="font-display mt-6 mb-3 text-xl font-black">{k.amal.milestone}</h2>
        <ol className="space-y-3">
          {data.milestones.map((m, i) => (
            <li key={m.name}>
              <Card className="p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <b>
                    {i + 1}. {m.name}
                  </b>
                  {m.collected >= m.target && <Chip>{k.amal.tercapai}</Chip>}
                </div>
                <Progress value={m.collected} max={m.target} label={m.name} />
                <p className="mt-1 text-xs text-ink-soft">
                  {rupiah(m.collected)} / {rupiah(m.target)}
                </p>
              </Card>
            </li>
          ))}
        </ol>
      </section>
      <aside>
        <Card className="space-y-4 lg:sticky lg:top-24">
          <h2 className="font-display text-xl font-black">{k.amal.ikut}</h2>
          <blockquote className="rounded-2xl bg-cream p-3 text-sm italic">{k.amal.akad}</blockquote>
          {user ? (
            <WakafForm options={[...program.wakafOptions]} />
          ) : (
            <ButtonLink href="/masuk?lanjut=/amal-club" className="w-full">
              {k.amal.masukDulu}
            </ButtonLink>
          )}
          <p className="text-xs text-ink-soft">{k.sedekah.lewat}</p>
        </Card>
      </aside>
    </div>
  );
}
