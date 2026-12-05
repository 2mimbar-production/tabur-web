"use client";

import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/ui";

export function ConfirmButton({
  message,
  children,
  variant = "danger",
  className,
}: {
  message: string;
  children: ReactNode;
  variant?: ComponentProps<typeof Button>["variant"];
  className?: string;
}) {
  return (
    <Button
      variant={variant}
      className={className}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </Button>
  );
}
