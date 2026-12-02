"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui";

export function ConfirmButton({ message, children }: { message: string; children: ReactNode }) {
  return (
    <Button
      variant="danger"
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </Button>
  );
}
