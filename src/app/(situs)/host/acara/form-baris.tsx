"use client";

import { useActionState } from "react";
import { k } from "@/content/kamus";
import { Button } from "@/components/ui";

type State = { ok?: string; error?: string } | null;

/**
 * Form satu baris tabel: input di sel lain menunjuk ke form ini lewat atribut `form={id}`
 * (form tidak boleh membungkus <tr>).
 */
export function FormBaris({ id, action }: { id: string; action: (p: State, fd: FormData) => Promise<State> }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form id={id} action={formAction} className="flex items-center gap-2">
      <Button variant="secondary" className="min-h-9 px-3" disabled={pending}>
        {k.host.acara.simpan}
      </Button>
      <span role="status" className={state?.error ? "text-xs text-danger" : "text-xs text-green-700"}>
        {state?.error ?? (state?.ok ? "✓" : "")}
      </span>
    </form>
  );
}
