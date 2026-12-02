import { k } from "@/content/kamus";
import { ButtonLink, Card } from "@/components/ui";

export const metadata = { title: k.akses.judul };

export default function AksesDitolak() {
  return (
    <Card className="mx-auto max-w-md text-center">
      <h1 className="font-display text-2xl font-black">{k.akses.judul}</h1>
      <p className="mt-2 text-ink-soft">{k.akses.lede}</p>
      <ButtonLink href="/" className="mt-4">
        {k.nav.beranda}
      </ButtonLink>
    </Card>
  );
}
