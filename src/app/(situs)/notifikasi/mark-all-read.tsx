"use client";

import { useRouter } from "next/navigation";
import { k } from "@/content/kamus";
import { Button } from "@/components/ui";

export function MarkAllRead() {
  const router = useRouter();
  return (
    <Button
      variant="secondary"
      onClick={async () => {
        await fetch("/api/notifikasi", { method: "POST" });
        router.refresh();
      }}
    >
      {k.notifikasi.tandaiDibaca}
    </Button>
  );
}
