import { k } from "@/content/kamus";
import { ButtonLink, Card } from "@/components/ui";

export default function NotFound() {
  return (
    <Card className="mx-auto max-w-md text-center">
      <h1 className="font-display text-2xl font-black">{k.app.tidakDitemukan}</h1>
      <ButtonLink href="/" className="mt-4">
        {k.nav.beranda}
      </ButtonLink>
    </Card>
  );
}
