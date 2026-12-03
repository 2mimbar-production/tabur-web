"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { k } from "@/content/kamus";
import { program } from "@/config/program";
import { jam } from "@/lib/format";
import { Button, Chip, cx } from "@/components/ui";
import {
  canUndo,
  countLocal,
  load,
  merge,
  newScanId,
  normalizeCode,
  resolveLocal,
  save,
  search,
  type QueuedScan,
  type RosterTicket,
  type ScanResult,
} from "./antrean";
import { feedback, startQrReader, type QrReader } from "./pemindai-qr";

type Me = { id: string; name: string; isHost: boolean };
type Shown = { result: ScanResult; ticket: RosterTicket | null; key: string };
type Recent = { result: ScanResult; ticket: RosterTicket | null; at: string; key: string };

const P = program.panitia;
const t = k.panitia;

/** Laman scan panitia (SPEC §6.1a). Desain untuk HP, satu tangan. */
export function LamanScan({ slug, title, me }: { slug: string; title: string; me: Me }) {
  const api = `/api/panitia/${encodeURIComponent(slug)}`;
  const [tickets, setTickets] = useState<RosterTicket[]>([]);
  const [counts, setCounts] = useState({ hadir: 0, total: 0 });
  const [queue, setQueue] = useState<QueuedScan[]>([]);
  const [loaded, setLoaded] = useState<"memuat" | "siap" | "gagal">("memuat");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const [shown, setShown] = useState<Shown | null>(null);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [camera, setCamera] = useState<"memuat" | "aktif" | "gagal">("memuat");
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  // Ref agar callback kamera selalu membaca keadaan terbaru (diperbarui bersamaan dengan state).
  const st = useRef({
    tickets: [] as RosterTicket[],
    queue: [] as QueuedScan[],
    serverTime: null as string | null,
    online: true,
    busy: false,
  });
  const shownRef = useRef<Shown | null>(null);
  const lastCode = useRef<{ code: string; until: number } | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const videoRef = useRef<HTMLVideoElement>(null);

  const persist = useCallback(
    (next: { tickets?: RosterTicket[]; queue?: QueuedScan[]; counts?: { hadir: number; total: number } }) => {
      const data = {
        tickets: next.tickets ?? st.current.tickets,
        queue: next.queue ?? st.current.queue,
        counts: next.counts ?? countLocal(next.tickets ?? st.current.tickets),
        serverTime: st.current.serverTime,
      };
      save(slug, me.id, data);
      setSavedAt(new Date().toISOString());
    },
    [slug, me.id],
  );

  const applyTickets = useCallback(
    (list: RosterTicket[], c?: { hadir: number; total: number }) => {
      st.current.tickets = list;
      setTickets(list);
      const cc = c ?? countLocal(list);
      setCounts(cc);
      persist({ tickets: list, counts: cc });
    },
    [persist],
  );

  const applyQueue = useCallback(
    (qq: QueuedScan[]) => {
      st.current.queue = qq;
      setQueue(qq);
      persist({ queue: qq });
    },
    [persist],
  );

  const markOnline = useCallback((v: boolean) => {
    st.current.online = v;
    setOnline(v);
  }, []);

  // ── Kirim antrean + tarik perubahan (polling) ──
  const sync = useCallback(async () => {
    if (st.current.busy) return;
    st.current.busy = true;
    try {
      const pending = st.current.queue;
      if (pending.length > 0) {
        const res = await fetch(`${api}/checkin`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ scans: pending }),
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { results: { scanId: string; ticket: RosterTicket | null }[] };
        const sent = new Set(data.results.map((r) => r.scanId));
        applyQueue(st.current.queue.filter((s) => !sent.has(s.scanId)));
        applyTickets(
          merge(
            st.current.tickets,
            data.results.map((r) => r.ticket).filter((x): x is RosterTicket => !!x),
          ),
        );
      }
      const since = st.current.serverTime
        ? new Date(new Date(st.current.serverTime).getTime() - 5000).toISOString()
        : null;
      const res = await fetch(since ? `${api}?since=${encodeURIComponent(since)}` : api, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as {
        tickets: RosterTicket[];
        counts: { hadir: number; total: number };
        full: boolean;
        serverTime: string;
      };
      st.current.serverTime = data.serverTime;
      applyTickets(data.full ? data.tickets : merge(st.current.tickets, data.tickets), data.counts);
      markOnline(true);
      setLoaded("siap");
    } catch {
      markOnline(false);
      setLoaded((l) => (l === "memuat" && st.current.tickets.length === 0 ? "gagal" : "siap"));
    } finally {
      st.current.busy = false;
    }
  }, [api, applyQueue, applyTickets, markOnline]);

  // Muat dari HP dulu (bisa offline), lalu dari server.
  useEffect(() => {
    const cached = load(slug, me.id);
    if (cached) {
      st.current.serverTime = cached.serverTime;
      st.current.tickets = cached.tickets;
      st.current.queue = cached.queue;
      /* eslint-disable react-hooks/set-state-in-effect -- memulihkan data dari penyimpanan HP */
      setTickets(cached.tickets);
      setQueue(cached.queue);
      setCounts(cached.counts);
      setSavedAt(cached.savedAt);
      setLoaded("siap");
      /* eslint-enable react-hooks/set-state-in-effect */
    }
    sync();
    const timer = setInterval(sync, program.pollIntervalMs);
    const on = () => {
      markOnline(true);
      sync();
    };
    const off = () => markOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, [slug, me.id, sync, markOnline]);

  // ── Tampilkan hasil layar penuh ──
  const hide = useCallback((code: string | null) => {
    clearTimeout(hideTimer.current);
    shownRef.current = null;
    setShown(null);
    if (code) lastCode.current = { code, until: Date.now() + P.abaikanKodeSamaMs };
  }, []);

  const show = useCallback(
    (s: Shown, code: string | null) => {
      shownRef.current = s;
      setShown(s);
      setRecent((r) => [{ ...s, at: new Date().toISOString() }, ...r].slice(0, 5));
      feedback(s.result === "masuk" ? "masuk" : s.result === "sudah" ? "sudah" : "tidak");
      clearTimeout(hideTimer.current);
      hideTimer.current = setTimeout(() => hide(code), P.hasilTampilMs);
    },
    [hide],
  );

  // ── Proses satu pindaian (QR atau "Tandai hadir") ──
  const scan = useCallback(
    async (q: { code?: string; ticketId?: string }) => {
      const item: QueuedScan = { scanId: newScanId(), ...q, scannedAt: new Date().toISOString() };
      const key = item.scanId;
      const codeKey = q.code ?? null;
      if (st.current.online) {
        try {
          const ctrl = new AbortController();
          const to = setTimeout(() => ctrl.abort(), P.batasTungguMs);
          const res = await fetch(`${api}/checkin`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ scans: [item] }),
            signal: ctrl.signal,
          });
          clearTimeout(to);
          if (res.ok) {
            const data = (await res.json()) as {
              results: { result: ScanResult; ticket: RosterTicket | null }[];
              counts: { hadir: number; total: number };
            };
            const r = data.results[0]!;
            if (r.ticket) applyTickets(merge(st.current.tickets, [r.ticket]), data.counts);
            else setCounts(data.counts);
            show({ result: r.result, ticket: r.ticket, key }, codeKey);
            return;
          }
          if (res.status === 401 || res.status === 403) {
            setMsg({ tone: "err", text: t.ditolak });
            return;
          }
        } catch {
          markOnline(false);
        }
      }
      // Offline / server tidak menjawab: pakai daftar di HP, antrekan untuk dikirim.
      const local = resolveLocal(st.current.tickets, q, me, new Date());
      if (local.result === "masuk") {
        applyTickets(local.list);
        applyQueue([...st.current.queue, item]);
      }
      show({ result: local.result, ticket: local.ticket, key }, codeKey);
    },
    [api, applyQueue, applyTickets, markOnline, me, show],
  );

  const onCode = useCallback(
    (raw: string) => {
      if (shownRef.current) return;
      const code = normalizeCode(raw);
      const lc = lastCode.current;
      if (lc && lc.code === code && Date.now() < lc.until) return;
      lastCode.current = { code, until: Date.now() + 60_000 }; // kunci selama diproses
      scan({ code });
    },
    [scan],
  );

  // ── Kamera menyala otomatis ──
  useEffect(() => {
    let reader: QrReader | null = null;
    let cancelled = false;
    if (!videoRef.current || !navigator.mediaDevices?.getUserMedia) {
      setCamera("gagal");
      return;
    }
    startQrReader(videoRef.current, onCode)
      .then((r) => {
        if (cancelled) r.stop();
        else {
          reader = r;
          setCamera("aktif");
        }
      })
      .catch(() => setCamera("gagal"));
    return () => {
      cancelled = true;
      reader?.stop();
    };
  }, [onCode]);

  const undo = async (ticket: RosterTicket) => {
    if (!confirm(t.batalKonfirmasi(ticket.name))) return;
    if (!st.current.online) {
      setMsg({ tone: "err", text: t.batalOffline });
      return;
    }
    try {
      const res = await fetch(`${api}/batal`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ticketId: ticket.id }),
      });
      const data = (await res.json()) as {
        error?: string;
        ticket?: RosterTicket;
        counts?: { hadir: number; total: number };
      };
      if (!res.ok || !data.ticket) {
        setMsg({ tone: "err", text: data.error ?? t.batalTidakBoleh });
        return;
      }
      applyTickets(merge(st.current.tickets, [data.ticket]), data.counts);
      setRecent((r) => r.map((x) => (x.ticket?.id === ticket.id ? { ...x, ticket: data.ticket! } : x)));
      setMsg({ tone: "ok", text: t.dibatalkan(ticket.name) });
    } catch {
      setMsg({ tone: "err", text: t.batalOffline });
    }
  };

  const results = useMemo(() => search(tickets, q), [tickets, q]);
  const byId = useMemo(() => new Map(tickets.map((x) => [x.id, x])), [tickets]);
  const now = new Date();

  return (
    <div className="-mx-4 -mt-6 space-y-4 sm:mx-0 sm:mt-0">
      {/* Penghitung + status sinyal */}
      <div className="bg-green-700 px-4 py-3 text-white sm:rounded-2xl">
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate text-sm font-semibold opacity-90">{title}</p>
          <p className="font-display text-3xl font-black tabular-nums" aria-live="polite" data-testid="penghitung">
            <span className="sr-only">{t.penghitung}: </span>
            {counts.hadir} / {counts.total}
          </p>
        </div>
        {(!online || queue.length > 0) && (
          <p
            className={cx(
              "mt-2 inline-flex rounded-full px-3 py-1 text-xs font-bold",
              online ? "bg-white/20" : "bg-warn text-ink",
            )}
            role="status"
          >
            {online ? t.menunggu(queue.length) : t.offline(queue.length)}
          </p>
        )}
      </div>

      {/* Kamera */}
      <div className="px-4 sm:px-0">
        <div className="relative overflow-hidden rounded-3xl bg-black">
          <video
            ref={videoRef}
            className="aspect-square w-full object-cover sm:aspect-video"
            muted
            playsInline
            aria-label={t.kamera}
          />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="size-56 rounded-3xl border-4 border-white/80" />
          </div>
          <p className="absolute inset-x-0 bottom-0 bg-black/50 px-4 py-2 text-center text-sm text-white">
            {camera === "memuat" ? t.kameraMemuat : camera === "gagal" ? t.kameraGagal : t.arahkan}
          </p>
        </div>
      </div>

      {loaded === "memuat" && <p className="px-4 text-sm text-ink-soft">{t.memuat}</p>}
      {loaded === "gagal" && <p className="px-4 text-sm text-danger">{t.gagalMuat}</p>}
      {msg && (
        <p
          role="status"
          className={cx(
            "mx-4 rounded-2xl px-4 py-3 text-sm font-semibold sm:mx-0",
            msg.tone === "ok" ? "bg-mint text-green-700" : "bg-red-50 text-danger",
          )}
        >
          {msg.text}
        </p>
      )}

      {/* Cari manual */}
      <section className="space-y-2 px-4 sm:px-0" aria-labelledby="cari-manual">
        <h2 id="cari-manual" className="font-bold">
          {t.cariJudul}
        </h2>
        <label htmlFor="cari-tiket" className="sr-only">
          {t.cari}
        </label>
        <input
          id="cari-tiket"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.cari}
          autoComplete="off"
          className="min-h-14 w-full rounded-2xl border border-line bg-white px-4 text-base"
        />
        {q.trim().length > 0 && q.trim().length < 2 && <p className="text-sm text-ink-soft">{t.cariMinimal}</p>}
        {q.trim().length >= 2 && results.length === 0 && <p className="text-sm text-ink-soft">{t.cariKosong}</p>}
        <ul className="space-y-2">
          {results.map((r) => (
            <TicketRow key={r.id} ticket={r}>
              {r.status === "aktif" && (
                <Button className="min-h-12 w-full sm:w-auto" onClick={() => scan({ ticketId: r.id })}>
                  {t.tandaiHadir}
                </Button>
              )}
              {canUndo(r, me, P.batalMenit, now) && (
                <Button variant="danger" className="min-h-12 w-full sm:w-auto" onClick={() => undo(r)}>
                  {t.batal}
                </Button>
              )}
            </TicketRow>
          ))}
        </ul>
      </section>

      {/* Pindaian terakhir di HP ini */}
      {recent.length > 0 && (
        <section className="space-y-2 px-4 sm:px-0" aria-labelledby="terakhir">
          <h2 id="terakhir" className="font-bold">
            {t.terakhir}
          </h2>
          <ul className="space-y-2">
            {recent.map((r) => {
              const cur = r.ticket ? (byId.get(r.ticket.id) ?? r.ticket) : null;
              return (
                <li key={r.key} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
                  <span
                    aria-hidden
                    className={cx(
                      "size-3 shrink-0 rounded-full",
                      r.result === "masuk" ? "bg-green-600" : r.result === "sudah" ? "bg-warn" : "bg-danger",
                    )}
                  />
                  <span className="min-w-0 flex-1 text-sm">
                    <b className="block truncate">{cur?.name ?? t.alasan.tidak_dikenal}</b>
                    <span className="text-ink-soft">
                      {jam(r.at)} · {labelResult(r.result)}
                    </span>
                  </span>
                  {cur && canUndo(cur, me, P.batalMenit, now) && (
                    <Button variant="danger" className="min-h-11" onClick={() => undo(cur)}>
                      {t.batal}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {savedAt && <p className="px-4 pb-4 text-xs text-ink-soft sm:px-0">{t.tersimpan(jam(savedAt))}</p>}

      {shown && <ResultScreen shown={shown} onClose={() => hide(lastCode.current?.code ?? null)} />}
    </div>
  );
}

function labelResult(r: ScanResult) {
  return r === "masuk" ? t.hasil.masuk : r === "sudah" ? t.hasil.sudah : t.hasil.tidakBerlaku;
}

function Flags({ ticket, light }: { ticket: RosterTicket; light?: boolean }) {
  if (!ticket.undangan && !ticket.kebutuhan) return null;
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {ticket.undangan && (
        <span
          className={cx(
            "rounded-full px-3 py-1 text-sm font-bold",
            light ? "bg-white text-green-700" : "bg-mint text-green-700",
          )}
        >
          ★ {t.undangan}
        </span>
      )}
      {ticket.kebutuhan && (
        <span
          className={cx(
            "rounded-full px-3 py-1 text-sm font-bold",
            light ? "bg-white text-ink" : "bg-warn-bg text-warn-ink",
          )}
        >
          {t.kebutuhan}: {ticket.kebutuhan}
        </span>
      )}
    </div>
  );
}

function TicketRow({ ticket, children }: { ticket: RosterTicket; children: React.ReactNode }) {
  return (
    <li className="space-y-2 rounded-2xl border border-line bg-white p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <b className="block truncate">{ticket.name}</b>
          <span className="font-mono text-xs text-ink-soft">{ticket.code}</span>
        </div>
        <Chip tone={ticket.status === "hadir" ? "mint" : ticket.status === "hangus" ? "red" : "warn"}>
          {k.tiket.status[ticket.status]}
        </Chip>
      </div>
      {ticket.status === "hadir" && ticket.checkedInAt && (
        <p className="text-xs text-ink-soft">{t.sudahOleh(jam(ticket.checkedInAt), ticket.checkedInByName ?? "-")}</p>
      )}
      {(ticket.undangan || ticket.kebutuhan) && (
        <div className="[&>div]:justify-start">
          <Flags ticket={ticket} />
        </div>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">{children}</div>
    </li>
  );
}

function ResultScreen({ shown, onClose }: { shown: Shown; onClose: () => void }) {
  const { result, ticket } = shown;
  const tone =
    result === "masuk" ? "bg-green-700 text-white" : result === "sudah" ? "bg-warn text-ink" : "bg-danger text-white";
  const heading = labelResult(result);
  return (
    <div
      role="alertdialog"
      aria-live="assertive"
      aria-label={heading}
      data-hasil={result === "masuk" ? "hijau" : result === "sudah" ? "kuning" : "merah"}
      onClick={onClose}
      className={cx("fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 p-6 text-center", tone)}
    >
      <p className="text-7xl font-black" aria-hidden>
        {result === "masuk" ? "✓" : result === "sudah" ? "!" : "✕"}
      </p>
      <h2 className="font-display text-4xl font-black">{heading}</h2>
      {ticket && <p className="text-2xl font-bold">{ticket.name}</p>}
      {ticket && <p className="font-mono text-sm opacity-80">{ticket.code}</p>}
      {result === "sudah" && ticket?.checkedInAt && (
        <p className="text-lg font-semibold">{t.sudahOleh(jam(ticket.checkedInAt), ticket.checkedInByName ?? "-")}</p>
      )}
      {(result === "hangus" || result === "seminar_lain" || result === "tidak_dikenal") && (
        <p className="text-lg font-semibold">{t.alasan[result]}</p>
      )}
      {ticket && result !== "hangus" && <Flags ticket={ticket} light />}
      <p className="text-sm opacity-80">{t.ketukTutup}</p>
    </div>
  );
}
