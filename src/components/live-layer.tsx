"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { k } from "@/content/kamus";
import { program } from "@/config/program";
import { ChatFloating } from "@/components/chat/chat-floating";
import { BottomNav } from "@/components/layout/nav-links";
import { IosInstallHint } from "@/components/pwa/ios-install-hint";

type Fresh = { id: string; title: string; body: string; url: string };

/**
 * Lapisan "langsung": polling notifikasi baru (meniru notifikasi PWA di pojok
 * kanan atas seperti simulasi), jumlah chat belum dibaca, panel chat, bilah bawah.
 */
export function LiveLayer({ loggedIn, initialChatUnread }: { loggedIn: boolean; initialChatUnread: number }) {
  const [chatUnread, setChatUnread] = useState(initialChatUnread);
  const [toast, setToast] = useState<Fresh | null>(null);
  const since = useRef<string>(new Date().toISOString());
  const router = useRouter();

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!loggedIn) return;
    let stop = false;
    async function poll() {
      if (document.visibilityState !== "visible") return;
      try {
        const r = await fetch(`/api/notifikasi?since=${encodeURIComponent(since.current)}`, { cache: "no-store" });
        if (!r.ok || stop) return;
        const j = await r.json();
        since.current = j.now;
        setChatUnread(j.chatUnread);
        if (j.fresh?.length) {
          setToast(j.fresh[0]);
          router.refresh();
        }
      } catch {
        /* offline */
      }
    }
    const t = setInterval(poll, program.pollIntervalMs * 2);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [loggedIn, router]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <>
      {toast && (
        <button
          role="status"
          onClick={() => {
            router.push(toast.url);
            setToast(null);
          }}
          className="fixed top-3 right-3 left-3 z-[60] flex items-start gap-3 rounded-2xl border border-line bg-white/95 p-3 text-left shadow-xl backdrop-blur sm:left-auto sm:w-96"
        >
          <Image src="/icons/icon-192.png" alt="" width={36} height={36} className="rounded-lg" />
          <span className="min-w-0">
            <small className="block text-[11px] text-ink-soft">{k.notifikasi.dariTabur}</small>
            <b className="block text-sm">{toast.title}</b>
            <span className="block truncate text-sm text-ink-soft">{toast.body}</span>
          </span>
        </button>
      )}
      {loggedIn && <ChatFloating unread={chatUnread} />}
      <BottomNav chatUnread={chatUnread} />
      <IosInstallHint />
    </>
  );
}
