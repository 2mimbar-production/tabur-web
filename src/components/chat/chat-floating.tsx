"use client";

import Link from "@/components/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { k } from "@/content/kamus";
import { IconChat, IconExpand, IconX } from "@/components/icons";
import { ChatApp } from "./chat-room";

/** Chat box sebagai panel melayang di semua halaman Tabur (SPEC §10). */
export function ChatFloating({ unread }: { unread: number }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  if (path.startsWith("/chat")) return null;
  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label={k.chat.judul}
          className="fixed inset-x-2 bottom-20 z-50 flex h-[70vh] flex-col overflow-hidden rounded-[24px] border border-line bg-white shadow-2xl sm:inset-x-auto sm:right-5 sm:bottom-24 sm:w-[400px]"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="font-display text-lg font-black">{k.chat.judul}</h2>
            <div className="flex gap-1">
              <Link
                href="/chat"
                className="rounded-full p-2 hover:bg-mint"
                aria-label={k.chat.layarPenuh}
                onClick={() => setOpen(false)}
              >
                <IconExpand size={18} />
              </Link>
              <button
                onClick={() => setOpen(false)}
                className="rounded-full p-2 hover:bg-mint"
                aria-label={k.chat.tutup}
              >
                <IconX size={18} />
              </button>
            </div>
          </div>
          <div className="min-h-0 flex-1">
            <ChatApp compact />
          </div>
        </div>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? k.chat.tutup : k.chat.buka}
        aria-expanded={open}
        className="fixed right-4 bottom-20 z-40 hidden size-14 items-center justify-center rounded-full bg-green-700 text-white shadow-lg hover:bg-green-600 md:right-6 md:bottom-6 md:inline-flex"
      >
        <IconChat size={26} />
        {unread > 0 && (
          <span
            className="absolute top-1 right-1 size-3.5 rounded-full border-2 border-white bg-danger"
            aria-label={k.chat.belumDibaca(unread)}
          />
        )}
      </button>
    </>
  );
}
