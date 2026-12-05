"use client";

import { useActionState, type ReactNode } from "react";
import { Notice, cx } from "@/components/ui";

type State = { ok?: string; error?: string } | null;

/** Formulir server action dengan pesan galat di tempat. */
export function ActionForm({
  action,
  children,
  className,
  okText,
}: {
  action: (prev: State, fd: FormData) => Promise<State>;
  children: ReactNode;
  className?: string;
  okText?: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className={className}>
      <fieldset disabled={pending} className={cx("contents")}>
        {children}
      </fieldset>
      {state?.error && (
        <Notice tone="red" className="mt-2 basis-full">
          {state.error}
        </Notice>
      )}
      {state?.ok && (okText || state.ok !== "ok") && (
        <p role="status" className="mt-1 basis-full text-xs font-semibold text-green-700">
          {okText ?? state.ok}
        </p>
      )}
    </form>
  );
}
