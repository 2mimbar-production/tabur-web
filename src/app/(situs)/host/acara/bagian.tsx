"use client";

import { startTransition, useActionState, type FormEvent, type ReactNode } from "react";
import { k } from "@/content/kamus";
import type { AcaraState } from "@/features/host/acara-actions";
import { Button, Card, Notice } from "@/components/ui";

/** Satu bagian editor acara (judul + isi dalam kartu). */
export function Bagian({ judul, children, id }: { judul: string; children: ReactNode; id?: string }) {
  return (
    <Card className="space-y-4" id={id}>
      <h2 className="font-display text-lg font-black">{judul}</h2>
      {children}
    </Card>
  );
}

/** Form editor acara: bilah simpan menempel di bawah layar supaya mudah dijangkau di HP. */
export function FormAcara({
  action,
  baru,
  label,
  children,
}: {
  action: (p: AcaraState, fd: FormData) => Promise<AcaraState>;
  baru: boolean;
  label?: string;
  children: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const a = k.host.acara;
  // Kirim lewat onSubmit (bukan prop action) supaya React tidak mengosongkan form setelah aksi:
  // bila simpan gagal, isian host tetap ada untuk diperbaiki.
  function kirim(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const fd = new FormData(ev.currentTarget);
    startTransition(() => formAction(fd));
  }
  return (
    <form onSubmit={kirim} className="space-y-4 pb-4" data-bilah-simpan>
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] z-10 space-y-2 rounded-2xl border border-line bg-white/95 p-3 shadow-lg backdrop-blur md:bottom-4">
        {state?.error && <Notice tone="red">{state.error}</Notice>}
        {state?.ok && (
          <p role="status" className="text-sm font-semibold text-green-700">
            {state.ok}
          </p>
        )}
        <Button className="w-full sm:w-auto" disabled={pending}>
          {pending ? a.menyimpan : (label ?? (baru ? a.buat : a.simpan))}
        </Button>
      </div>
    </form>
  );
}
