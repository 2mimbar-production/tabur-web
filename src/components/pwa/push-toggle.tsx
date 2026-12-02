"use client";

import { useEffect, useState } from "react";
import { k } from "@/content/kamus";
import { Button } from "@/components/ui";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

/**
 * Minta izin notifikasi SETELAH aksi yang jelas (SPEC §11), mis. setelah kelas
 * terbuka atau dari halaman akun — tidak saat halaman pertama dibuka.
 */
export function PushToggle({ mode, prompt = false }: { mode: "mock" | "real"; prompt?: boolean }) {
  const [state, setState] = useState<"idle" | "on" | "denied" | "unsupported" | "busy">("idle");

  useEffect(() => {
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- status izin hanya tersedia di klien
    if (!supported) return setState("unsupported");
    if (Notification.permission === "denied") return setState("denied");
    navigator.serviceWorker.getRegistration().then(async (reg) => {
      const sub = await reg?.pushManager.getSubscription();
      if (sub) setState("on");
    });
  }, []);

  async function enable() {
    setState("busy");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setState("denied");
      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (mode === "mock" || !key) return setState("on");
      const reg =
        (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key),
      });
      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      setState("on");
    } catch {
      setState("idle");
    }
  }

  return (
    <div className="space-y-2">
      {prompt && state === "idle" && (
        <div>
          <b className="block text-sm">{k.pwa.mintaIzinJudul}</b>
          <p className="text-sm text-ink-soft">{k.pwa.mintaIzinLede}</p>
        </div>
      )}
      {state === "on" ? (
        <p className="text-sm font-semibold text-green-700">✓ {k.akun.pushAktif}</p>
      ) : state === "unsupported" ? (
        <p className="text-sm text-ink-soft">{k.akun.pushTidakDidukung}</p>
      ) : state === "denied" ? (
        <p className="text-sm text-ink-soft">{k.akun.pushDitolak}</p>
      ) : (
        <Button onClick={enable} disabled={state === "busy"} variant="secondary">
          {k.akun.pushAktifkan}
        </Button>
      )}
      {mode === "mock" && <p className="text-xs text-ink-soft">{k.akun.pushMock}</p>}
    </div>
  );
}
