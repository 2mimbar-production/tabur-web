"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { k } from "@/content/kamus";
import { program } from "@/config/program";
import { cx } from "@/components/ui";
import { IconFlag, IconPin, IconReply, IconTrash } from "@/components/icons";

type Access = { read: boolean; write: boolean; moderate: boolean; pin: boolean; hanyaBacaFase?: string | null };
export type ChannelSummary = {
  id: string;
  kind: "forum" | "group" | "dm" | "meja";
  name: string;
  className: string | null;
  unread: number;
  access: Access;
};
type Msg = {
  id: string;
  body: string;
  createdAt: string;
  pinned: boolean;
  announcement: boolean;
  deleted: boolean;
  author: { id: string; name: string; role: string };
  replyTo: { id: string; body: string; authorName: string } | null;
  canDelete: boolean;
};

const prefix = { forum: "#", group: "#", dm: "@", meja: "#" } as const;

/**
 * Chat ala Discord. Realtime memakai polling ringan (lihat docs/keputusan.md):
 * mudah dipindah ke Supabase Realtime tanpa mengubah komponen lain.
 */
export function ChatApp({ initialChannel, compact = false }: { initialChannel?: string | null; compact?: boolean }) {
  const [channels, setChannels] = useState<ChannelSummary[] | null>(null);
  const [me, setMe] = useState<{ id: string } | null>(null);
  const [active, setActive] = useState<string | null>(initialChannel ?? null);
  const [error, setError] = useState<string | null>(null);

  const loadChannels = useCallback(async () => {
    const r = await fetch("/api/chat/channels", { cache: "no-store" });
    if (r.status === 401) {
      setError(k.chat.masukDulu);
      setChannels([]);
      return;
    }
    const j = await r.json();
    setChannels(j.channels);
    setMe(j.me);
    setActive((a) => a ?? j.channels.find((c: ChannelSummary) => c.kind === "group")?.id ?? j.channels[0]?.id ?? null);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pemuatan awal dari server
    loadChannels();
    const t = setInterval(loadChannels, program.pollIntervalMs * 3);
    return () => clearInterval(t);
  }, [loadChannels]);

  if (!channels) return <p className="p-4 text-sm text-ink-soft">{k.app.memuat}</p>;
  if (error) return <p className="p-4 text-sm text-ink-soft">{error}</p>;
  if (channels.length === 0) return <p className="p-4 text-sm text-ink-soft">{k.chat.belumAdaKanal}</p>;

  const current = channels.find((c) => c.id === active) ?? channels[0]!;

  return (
    <div className={cx("flex h-full min-h-0", compact ? "flex-col" : "flex-col md:flex-row")}>
      <nav
        aria-label={k.chat.pilihKanal}
        className={cx("shrink-0 border-line", compact ? "border-b" : "border-b md:w-64 md:border-r md:border-b-0")}
      >
        <ul className={cx("flex gap-1 overflow-x-auto p-2", !compact && "md:flex-col md:overflow-visible")}>
          {channels.map((c) => (
            <li key={c.id} className="shrink-0">
              <button
                onClick={() => setActive(c.id)}
                aria-current={c.id === current.id}
                className={cx(
                  "flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm whitespace-nowrap",
                  c.id === current.id ? "bg-mint font-bold text-green-700" : "hover:bg-mint/60",
                )}
              >
                <span className="text-ink-soft">{prefix[c.kind]}</span>
                <span className="truncate">{c.name}</span>
                {c.unread > 0 && (
                  <span
                    className="ml-auto rounded-full bg-danger px-1.5 text-[11px] font-bold text-white"
                    aria-label={k.chat.belumDibaca(c.unread)}
                  >
                    {c.unread}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {me && <Room key={current.id} channel={current} meId={me.id} onRead={loadChannels} />}
    </div>
  );
}

function Room({ channel, meId, onRead }: { channel: ChannelSummary; meId: string; onRead: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [pinned, setPinned] = useState<{ id: string; body: string; name: string; announcement: boolean }[]>([]);
  const [pengumuman, setPengumuman] = useState(false);
  const bisaUmumkan = channel.kind === "forum" && channel.access.pin;
  const [hasMore, setHasMore] = useState(false);
  const [text, setText] = useState("");
  const [reply, setReply] = useState<Msg | null>(null);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  const base = `/api/chat/${channel.id}`;

  const refresh = useCallback(async () => {
    const r = await fetch(`${base}/messages`, { cache: "no-store" });
    if (!r.ok) return;
    const j = await r.json();
    setMsgs((prev) => {
      // pertahankan riwayat lama yang sudah dimuat (paginasi), ganti jendela terbaru
      const older = prev.filter(
        (m) => !j.messages.some((n: Msg) => n.id === m.id) && j.messages[0] && m.createdAt < j.messages[0].createdAt,
      );
      return [...older, ...j.messages];
    });
    setPinned(j.pinned);
    setHasMore((h) => h || j.hasMore);
  }, [base]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkronisasi dengan server (polling)
    refresh().then(() => fetch(`${base}/read`, { method: "POST" }).then(onRead));
    const t = setInterval(() => {
      refresh();
      if (document.visibilityState === "visible") fetch(`${base}/read`, { method: "POST" });
    }, program.pollIntervalMs);
    return () => clearInterval(t);
  }, [refresh, base, onRead]);

  useEffect(() => {
    if (stick.current && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [msgs]);

  async function loadOlder() {
    const first = msgs[0];
    if (!first) return;
    stick.current = false;
    const r = await fetch(`${base}/messages?before=${encodeURIComponent(first.createdAt)}`);
    const j = await r.json();
    setMsgs((m) => [...j.messages, ...m]);
    setHasMore(j.hasMore);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    stick.current = true;
    const r = await fetch(`${base}/messages`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body: text, replyTo: reply?.id ?? null, pengumuman: bisaUmumkan && pengumuman }),
    });
    setSending(false);
    if (r.ok) {
      if (bisaUmumkan && pengumuman) {
        const j = await r.json();
        setToast(k.chat.pengumumanTerkirim(j.penerima ?? 0));
        setPengumuman(false);
      }
      setText("");
      setReply(null);
      refresh();
    } else {
      setToast((await r.json()).error ?? k.app.gagal);
    }
  }

  async function act(id: string, payload: object, okMsg?: string) {
    const r = await fetch(`/api/chat/messages/${id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    setToast(r.ok ? (okMsg ?? null) : ((await r.json()).error ?? k.app.gagal));
    refresh();
  }

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <section className="relative flex min-h-0 flex-1 flex-col" aria-label={channel.name}>
      {channel.kind === "meja" && (
        <p className="border-b border-line bg-mint/60 px-4 py-2 text-xs text-green-700">{k.chat.mejaLede}</p>
      )}
      {pinned.length > 0 && (
        <div className="border-b border-line bg-warn-bg/70 px-4 py-2 text-xs text-warn-ink">
          <IconPin size={12} className="mr-1 inline" />
          <b>{pinned[0]!.announcement ? k.chat.pengumuman : k.chat.disematkan}:</b> {pinned[0]!.body}
        </div>
      )}
      <div
        ref={listRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        }}
        className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-3"
        aria-live="polite"
      >
        {hasMore && (
          <button
            onClick={loadOlder}
            className="mx-auto mb-2 block rounded-full border border-line px-3 py-1 text-xs font-semibold text-green-700"
          >
            {k.chat.muatLagi}
          </button>
        )}
        {msgs.length === 0 && <p className="py-8 text-center text-sm text-ink-soft">{k.chat.kosong}</p>}
        {msgs.map((m) => (
          <article
            key={m.id}
            className={cx(
              "group rounded-xl px-2 py-1.5 hover:bg-cream",
              m.pinned && "bg-warn-bg/40",
              m.announcement && "border-l-4 border-green-700 bg-mint/50",
            )}
          >
            {m.replyTo && (
              <div className="mb-0.5 ml-1 truncate border-l-2 border-line pl-2 text-xs text-ink-soft">
                <IconReply size={11} className="mr-1 inline" />
                <b>{m.replyTo.authorName}</b> {m.replyTo.body}
              </div>
            )}
            <div className="flex items-baseline gap-2">
              <span className={cx("text-sm font-bold", m.author.role !== "petani" && "text-green-700")}>
                {m.author.name}
              </span>
              <time className="text-[11px] text-ink-soft" dateTime={m.createdAt}>
                {new Date(m.createdAt).toLocaleString("id-ID", {
                  hour: "2-digit",
                  minute: "2-digit",
                  day: "numeric",
                  month: "short",
                })}
              </time>
              {m.announcement && (
                <span className="rounded-full bg-green-700 px-2 py-0.5 text-[10px] font-bold text-white uppercase">
                  {k.chat.pengumuman}
                </span>
              )}
              {m.pinned && <IconPin size={11} className="text-warn-ink" aria-label={k.chat.disematkan} />}
            </div>
            <p className={cx("text-sm break-words whitespace-pre-wrap", m.deleted && "text-ink-soft italic")}>
              {m.deleted ? k.chat.dihapus : m.body}
            </p>
            {!m.deleted && (
              <div className="mt-0.5 flex gap-1 opacity-100 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                {channel.access.write && (
                  <MsgBtn label={k.chat.balas} onClick={() => setReply(m)}>
                    <IconReply size={14} />
                  </MsgBtn>
                )}
                {channel.access.pin && (
                  <MsgBtn
                    label={m.pinned ? k.chat.lepas : k.chat.sematkan}
                    onClick={() => act(m.id, { action: "pin", pinned: !m.pinned })}
                  >
                    <IconPin size={14} />
                  </MsgBtn>
                )}
                {m.canDelete && (
                  <MsgBtn label={k.chat.hapus} onClick={() => act(m.id, { action: "delete" })}>
                    <IconTrash size={14} />
                  </MsgBtn>
                )}
                {m.author.id !== meId && (
                  <MsgBtn
                    label={k.chat.lapor}
                    onClick={() => {
                      const reason = window.prompt(k.chat.laporAlasan) ?? null;
                      if (reason !== null) act(m.id, { action: "report", reason }, k.chat.dilaporkan);
                    }}
                  >
                    <IconFlag size={14} />
                  </MsgBtn>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
      {toast && (
        <div
          role="status"
          className="absolute inset-x-4 bottom-20 rounded-xl bg-ink px-3 py-2 text-center text-sm text-white"
        >
          {toast}
        </div>
      )}
      {channel.access.write ? (
        <form onSubmit={send} className="border-t border-line p-2">
          {reply && (
            <div className="mb-1 flex items-center justify-between rounded-lg bg-mint px-3 py-1 text-xs">
              <span className="truncate">{k.chat.membalas(reply.author.name)}</span>
              <button type="button" onClick={() => setReply(null)} className="font-bold" aria-label={k.app.batal}>
                ×
              </button>
            </div>
          )}
          <div className="flex gap-2">
            <label className="sr-only" htmlFor={`chat-input-${channel.id}`}>
              {k.chat.tulis}
            </label>
            {pengumuman ? (
              <textarea
                id={`chat-input-${channel.id}`}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={k.chat.tulisPengumuman}
                maxLength={2000}
                rows={4}
                className="min-w-0 flex-1 rounded-2xl border border-green-600 bg-white px-4 py-2.5 text-base focus:outline-none"
              />
            ) : (
              <input
                id={`chat-input-${channel.id}`}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={k.chat.tulis}
                maxLength={2000}
                className="min-w-0 flex-1 rounded-full border border-line bg-cream px-4 py-2.5 text-base focus:border-green-600 focus:outline-none"
              />
            )}
            <button
              disabled={sending || !text.trim()}
              className={cx(
                "rounded-full bg-green-700 px-4 text-sm font-semibold text-white disabled:opacity-50",
                pengumuman && "self-end py-2.5",
              )}
            >
              {pengumuman ? k.chat.kirimPengumuman : k.chat.kirim}
            </button>
          </div>
          {bisaUmumkan && (
            <label className="mt-1.5 flex cursor-pointer items-start gap-2 px-2 text-xs">
              <input
                type="checkbox"
                checked={pengumuman}
                onChange={(e) => setPengumuman(e.target.checked)}
                className="mt-0.5 size-4 accent-green-700"
              />
              <span>
                <b>{k.chat.sebagaiPengumuman}</b>
                {pengumuman && <span className="block text-ink-soft">{k.chat.pengumumanHint}</span>}
              </span>
            </label>
          )}
        </form>
      ) : (
        <p className="border-t border-line p-3 text-center text-xs text-ink-soft">
          {channel.access.hanyaBacaFase
            ? channel.kind === "meja"
              ? k.chat.mejaTutup
              : k.chat.hanyaBacaFase(channel.access.hanyaBacaFase)
            : k.chat.hanyaBaca}
        </p>
      )}
    </section>
  );
}

function MsgBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="rounded-md p-1 text-ink-soft hover:bg-mint hover:text-green-700"
    >
      {children}
    </button>
  );
}
