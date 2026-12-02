import { k } from "@/content/kamus";
import { Card } from "@/components/ui";

export const metadata = { title: k.pwa.offlineJudul };

export default function Offline() {
  return (
    <Card className="mx-auto mt-16 max-w-md text-center">
      <h1 className="font-display text-2xl font-black">{k.pwa.offlineJudul}</h1>
      <p className="mt-2 text-ink-soft">{k.pwa.offlineLede}</p>
    </Card>
  );
}
