"use client";

import { useActionState, useState } from "react";
import { k } from "@/content/kamus";
import { checkoutAction } from "@/features/kelas/actions";
import { Button, Checkbox, Notice } from "@/components/ui";

/** Dua centang wajib sebelum bayar (SPEC §6.2 butir 2). */
export function CheckoutForm({ slug, priceMissing }: { slug: string; priceMissing: boolean }) {
  const [a, setA] = useState(false);
  const [b, setB] = useState(false);
  const [state, action, pending] = useActionState(checkoutAction, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="slug" value={slug} />
      <Checkbox
        name="agreeNoRefund"
        label={k.kelas.setujuRefund}
        checked={a}
        onChange={(e) => setA(e.target.checked)}
      />
      <Checkbox
        name="agreeAnalitik"
        label={k.kelas.setujuAnalitik}
        checked={b}
        onChange={(e) => setB(e.target.checked)}
      />
      {state?.error && <Notice tone="red">{state.error}</Notice>}
      <Button className="w-full" disabled={priceMissing || !a || !b || pending}>
        {priceMissing ? k.kelas.hargaMenyusul : k.kelas.bayar}
      </Button>
    </form>
  );
}
