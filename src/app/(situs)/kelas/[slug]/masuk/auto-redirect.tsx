"use client";

import { useEffect } from "react";

export function AutoRedirect({ to, delay = 4000 }: { to: string; delay?: number }) {
  useEffect(() => {
    const t = setTimeout(() => window.location.assign(to), delay);
    return () => clearTimeout(t);
  }, [to, delay]);
  return null;
}
