import { requireUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { ChatApp } from "@/components/chat/chat-room";

export const metadata = { title: k.chat.judul };

export default async function ChatPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  await requireUser("/chat");
  const { c } = await searchParams;
  return (
    <div>
      <h1 className="font-display mb-4 text-3xl font-black">{k.chat.judul}</h1>
      <div className="h-[calc(100dvh-14rem)] min-h-[420px] overflow-hidden rounded-[24px] border border-line bg-white">
        <ChatApp initialChannel={c ?? null} />
      </div>
    </div>
  );
}
