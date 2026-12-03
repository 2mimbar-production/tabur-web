import Link from "@/components/link";
import { getCurrentUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { ChatApp } from "@/components/chat/chat-room";

export const metadata = { title: k.chat.judul };

/**
 * Rute embed untuk dipasang di Kursi Hikmah (iframe). Memakai sesi Tabur
 * (yang berasal dari login Thālib). Header frame-ancestors diatur di next.config.ts.
 * TODO(kursi-hikmah): sepakati cara berbagi sesi di iframe (cookie pihak ketiga diblokir sebagian peramban).
 */
export default async function EmbedChat() {
  const user = await getCurrentUser();
  return (
    <div className="flex h-dvh flex-col bg-white">
      {user ? (
        <ChatApp compact />
      ) : (
        <p className="p-4 text-sm">
          {k.chat.masukDulu}{" "}
          <Link href="/masuk" target="_top" className="font-semibold text-green-700 underline">
            {k.nav.masuk}
          </Link>
        </p>
      )}
    </div>
  );
}
