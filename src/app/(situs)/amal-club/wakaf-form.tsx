"use client";

import { useActionState, useState } from "react";
import { k } from "@/content/kamus";
import { rupiah } from "@/lib/format";
import { wakafAction } from "@/features/amal/actions";
import { Button, Input, Notice, cx } from "@/components/ui";

export function WakafForm({ options }: { options: number[] }) {
  const [choice, setChoice] = useState(String(options[1] ?? options[0]));
  const [state, action, pending] = useActionState(wakafAction, null);
  return (
    <form action={action} className="space-y-3">
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={k.amal.ikut}>
        {options.map((v) => (
          <label
            key={v}
            className={cx(
              "cursor-pointer rounded-2xl border p-3 text-center text-sm font-semibold",
              choice === String(v) ? "border-green-700 bg-mint text-green-700" : "border-line",
            )}
          >
            <input
              type="radio"
              name="amount"
              value={v}
              className="sr-only"
              checked={choice === String(v)}
              onChange={() => setChoice(String(v))}
            />
            {rupiah(v)}
          </label>
        ))}
        <label
          className={cx(
            "col-span-2 cursor-pointer rounded-2xl border p-3 text-sm font-semibold",
            choice === "custom" ? "border-green-700 bg-mint" : "border-line",
          )}
        >
          <input
            type="radio"
            name="amount"
            value="custom"
            className="sr-only"
            checked={choice === "custom"}
            onChange={() => setChoice("custom")}
          />
          {k.sedekah.nominalLain}
          {choice === "custom" && (
            <Input
              name="custom"
              type="number"
              inputMode="numeric"
              min={10000}
              step={1000}
              className="mt-2"
              aria-label={k.sedekah.nominalLain}
            />
          )}
        </label>
      </div>
      {state?.error && <Notice tone="red">{state.error}</Notice>}
      <Button className="w-full" disabled={pending}>
        {k.amal.ikut}
      </Button>
    </form>
  );
}
