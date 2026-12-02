"use client";

import { k } from "@/content/kamus";
import { Button, Card } from "@/components/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Card className="mx-auto max-w-md text-center">
      <h1 className="font-display text-2xl font-black">{k.app.gagal}</h1>
      {error.message && <p className="mt-2 text-sm text-ink-soft">{error.message}</p>}
      <Button onClick={reset} className="mt-4">
        {k.bayar.cobaLagi}
      </Button>
    </Card>
  );
}
