"use client";

import { useEffect, useState } from "react";
import { k } from "@/content/kamus";
import { IconX } from "@/components/icons";

const KEY = "tabur_ios_hint_closed";

/** Panduan pasang di iOS: notifikasi hanya bekerja setelah ditambahkan ke layar utama (SPEC §11). */
export function IosInstallHint() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const ua = navigator.userAgent;
    const isIos = /iPhone|iPad|iPod/.test(ua);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    const standalone =
      (navigator as Navigator & { standalone?: boolean }).standalone ||
      matchMedia("(display-mode: standalone)").matches;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deteksi perangkat hanya di klien
    setShow(isIos && isSafari && !standalone && !localStorage.getItem(KEY));
  }, []);
  if (!show) return null;
  return (
    <div
      role="dialog"
      aria-label={k.pwa.iosJudul}
      className="fixed inset-x-3 bottom-20 z-50 rounded-2xl border border-line bg-white p-4 shadow-xl md:hidden"
    >
      <button
        className="absolute top-2 right-2 rounded-full p-2"
        aria-label={k.app.tutup}
        onClick={() => {
          localStorage.setItem(KEY, "1");
          setShow(false);
        }}
      >
        <IconX size={16} />
      </button>
      <b className="block pr-8 text-sm">{k.pwa.iosJudul}</b>
      <p className="mt-1 text-xs text-ink-soft">{k.pwa.iosLede}</p>
      <ol className="mt-2 list-decimal pl-5 text-xs">
        {k.pwa.iosLangkah.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </div>
  );
}
