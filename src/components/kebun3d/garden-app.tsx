"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { k } from "@/content/kamus";
import { kebun } from "@/config/kebun";
import type { GardenView, TreeView } from "@/features/kebun/service";
import {
  expandAction,
  requestTasteAction,
  respondTasteAction,
  setPrivateAction,
  writeWorkAction,
} from "@/features/kebun/actions";
import { cx } from "@/components/ui";
import { IconX } from "@/components/icons";

const GardenCanvas = dynamic(() => import("./scene"), {
  ssr: false,
  loading: () => <Loading />,
});

function Loading() {
  return (
    <div className="absolute inset-0 grid place-items-center font-semibold text-ink-soft">{k.kebun.menyiapkan}</div>
  );
}

export type SeedTypeOption = { bidang: string; name: string };
export type TasteRequest = {
  id: string;
  status: "menunggu" | "diizinkan" | "ditolak";
  workTitle: string;
  requester: string;
};
export type Friend = { name: string; username: string; pohon: number };

type Props = {
  view: GardenView;
  /** Pekerja tertidur sebelum pemilik datang → animasi bangun. */
  wake: boolean;
  seedTypes: SeedTypeOption[];
  methods: string[];
  friends: Friend[];
  requests?: TasteRequest[];
  tasteStatuses?: Record<string, string>;
  viewerLoggedIn: boolean;
  openExpand?: boolean;
};

function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = matchMedia("(prefers-reduced-motion: reduce)");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preferensi hanya tersedia di klien
    setR(m.matches);
    const on = () => setR(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return r;
}

function useWebGL() {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      const c = document.createElement("canvas");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- deteksi kemampuan peramban
      setOk(!!(c.getContext("webgl2") || c.getContext("webgl")));
    } catch {
      setOk(false);
    }
  }, []);
  return ok;
}

function statusOf(t: TreeView): keyof typeof k.kebun.status {
  if (t.award === "emas") return "emas";
  if (t.award === "perak") return "perak";
  return t.reviewStatus;
}

const statusTone: Record<keyof typeof k.kebun.status, string> = {
  emas: "bg-[#fff1c2] text-[#6b4b00]",
  perak: "bg-[#eceff3] text-[#4a525d]",
  menunggu: "bg-warn-bg text-warn-ink",
  diperiksa: "bg-mint text-green-700",
};

const hudBtn =
  "inline-flex h-11 items-center gap-2 rounded-[15px] bg-white px-4 text-sm font-bold text-ink shadow-[0_4px_0_rgba(0,0,0,.1)] active:translate-y-0.5";

export function GardenApp(p: Props) {
  const v = p.view;
  const router = useRouter();
  const reduce = useReducedMotion();
  const webgl = useWebGL();
  const [selected, setSelected] = useState<string | null>(null);
  const [dialog, setDialog] = useState<null | "tulis" | "penuh" | "daftar" | "teman" | "izin" | "atur">(null);
  const [toast, setToast] = useState<string | null>(null);
  const [growId, setGrowId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [writeState, writeAction, writing] = useActionState(writeWorkAction, null);
  const firstName = v.owner.name.split(" ")[0]!;
  const tree = v.trees.find((t) => t.id === selected) ?? null;
  const pendingReq = (p.requests ?? []).filter((r) => r.status === "menunggu").length;

  // Karya dari kelas yang menunggu petak → dialog "Lahanmu penuh" saat kebun dibuka (aturan 9).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- dialog awal bergantung data server
    if (v.isOwner && (p.openExpand || v.pendingCount > 0) && v.canExpand) setDialog("penuh");
  }, [v.isOwner, v.pendingCount, v.canExpand, p.openExpand]);

  useEffect(() => {
    if (p.wake) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- pesan sekali saat pemilik datang
      setToast(k.kebun.pekerjaBangun);
    }
  }, [p.wake]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (writeState?.ok) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hasil server action
      setDialog(null);
      setToast(writeState.ok);
      if (writeState.workId) setGrowId(writeState.workId);
      router.refresh();
    } else if (writeState?.code === "LAHAN_PENUH") {
      setDialog("penuh");
    }
  }, [writeState, router]);

  function onTulis() {
    if (v.full) return setDialog("penuh");
    setDialog("tulis");
  }

  function expand(thenWrite: boolean) {
    startTransition(async () => {
      const r = await expandAction();
      if (r?.error) {
        setToast(r.error);
        setDialog(null);
        return;
      }
      setToast(r?.ok ?? null);
      setDialog(thenWrite && v.canWrite ? "tulis" : null);
      router.refresh();
    });
  }

  const scene =
    webgl === false ? null : (
      <GardenCanvas
        name={k.kebun.judul(firstName)}
        cols={v.cols}
        rows={v.rows}
        trees={v.trees}
        selectedId={selected}
        onSelect={setSelected}
        asleep={v.workerAsleep}
        wake={p.wake}
        growId={growId}
        reduceMotion={reduce}
      />
    );

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#cfe9f7]">
      <div className="absolute inset-0" aria-hidden={webgl === false}>
        {webgl === null ? <Loading /> : scene}
      </div>
      {webgl === false && (
        <div className="absolute inset-0 overflow-y-auto p-4 pt-28">
          <p className="mb-3 rounded-2xl bg-white/90 p-3 text-sm">{k.kebun.tanpaWebgl}</p>
          <TreeList trees={v.trees} onPick={setSelected} />
        </div>
      )}

      {/* HUD kiri atas */}
      <div className="absolute top-3 left-3 z-10 flex max-w-[calc(100%-1.5rem)] items-center gap-3 rounded-[20px] bg-white/95 py-2 pr-4 pl-2 shadow-[0_4px_0_rgba(0,0,0,.08)]">
        <span
          aria-hidden
          className="font-display grid size-11 flex-none place-items-center rounded-[13px] bg-green-700 text-lg font-black text-white"
        >
          {firstName[0]}
        </span>
        <div className="min-w-0">
          <h1 className="font-display truncate text-base font-extrabold">{k.kebun.judul(firstName)}</h1>
          <div className="mt-1 flex flex-wrap gap-1.5 text-xs font-semibold">
            <span className="rounded-full bg-mint px-2.5 py-0.5 text-green-700">
              {k.kebun.hitung.pohon(v.counts.pohon)}
            </span>
            <span className="rounded-full bg-mint px-2.5 py-0.5 text-green-700">
              {k.kebun.hitung.jenis(v.counts.jenis)}
            </span>
            <span className="rounded-full bg-[#fff1c2] px-2.5 py-0.5 text-[#6b4b00]">
              {k.kebun.hitung.emas(v.counts.emas)}
            </span>
            <span className="rounded-full bg-[#eceff3] px-2.5 py-0.5 text-[#4a525d]">
              {k.kebun.hitung.perak(v.counts.perak)}
            </span>
          </div>
        </div>
      </div>

      {/* HUD kanan atas */}
      <div className="absolute top-[5.5rem] right-3 z-10 flex flex-wrap justify-end gap-2 sm:top-3">
        <Link href="/papan-siklus" className={hudBtn} aria-label={k.kebun.papanSiklus}>
          <TrophyIcon />
          <span className="hidden sm:inline">{k.kebun.papanSiklus}</span>
        </Link>
        {v.isOwner ? (
          <button
            type="button"
            className={hudBtn}
            onClick={() => setDialog("teman")}
            aria-label={k.kebun.kunjungiTeman}
          >
            <FriendsIcon />
            <span className="hidden sm:inline">{k.kebun.kunjungiTeman}</span>
          </button>
        ) : (
          p.viewerLoggedIn && (
            <Link href="/kebun" className={hudBtn}>
              <span>{k.kebun.kembaliKeKebunku}</span>
            </Link>
          )
        )}
        <button type="button" className={hudBtn} onClick={() => setDialog("daftar")}>
          <ListIcon />
          <span className="hidden sm:inline">{k.kebun.daftarPohon}</span>
          <span className="sr-only sm:hidden">{k.kebun.daftarPohon}</span>
        </button>
        {v.isOwner && (
          <button
            type="button"
            className={cx(hudBtn, "relative")}
            onClick={() => setDialog("izin")}
            aria-label={k.kebun.tabIzin}
          >
            <BellIcon />
            {pendingReq > 0 && (
              <span className="absolute -top-1 -right-1 rounded-full bg-danger px-1.5 text-[11px] text-white">
                {pendingReq}
              </span>
            )}
          </button>
        )}
        {v.isOwner && (
          <button type="button" className={hudBtn} onClick={() => setDialog("atur")} aria-label={k.kebun.pengaturan}>
            <GearIcon />
          </button>
        )}
      </div>

      {/* Bawah: legenda, banner penuh, tombol tulis */}
      <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-10 flex flex-col items-stretch gap-2 md:flex-row md:items-end md:justify-between">
        <div className="pointer-events-auto hidden flex-col gap-1.5 rounded-2xl bg-white/95 px-3.5 py-3 text-xs font-semibold md:flex">
          <Legend color={kebun.buah.emas} ring="#b07d00">
            {k.kebun.legenda.emas}
          </Legend>
          <Legend color={kebun.buah.perak} ring="#7f8995">
            {k.kebun.legenda.perak}
          </Legend>
          {v.isOwner && (
            <Legend color="#ffffff" ring="#e0a52a">
              {k.kebun.legenda.menunggu}
            </Legend>
          )}
        </div>
        {v.isOwner && v.canExpand && (
          <div className="pointer-events-auto flex items-center justify-between gap-3 rounded-[20px] border-2 border-[#e8c77a] bg-[#fffaf0] py-2.5 pr-2.5 pl-4 shadow-[0_5px_0_rgba(0,0,0,.08)]">
            <div>
              <b className="font-display block text-sm text-[#4a2f10]">{k.kebun.penuhBanner}</b>
              <small className="text-xs text-[#6b5a3a]">
                {v.pendingCount > 0 ? k.kebun.menungguPetak(v.pendingCount) : k.kebun.penuhBannerLede}
              </small>
            </div>
            <button
              type="button"
              disabled={pending}
              onClick={() => expand(false)}
              className="font-display h-12 rounded-[14px] bg-[#f6c445] px-4 font-extrabold whitespace-nowrap text-[#3d2600] shadow-[0_4px_0_#b8701f] disabled:opacity-60"
            >
              {k.kebun.perluas}
            </button>
          </div>
        )}
        {v.isOwner &&
          (v.canWrite ? (
            <button
              type="button"
              onClick={onTulis}
              className="font-display pointer-events-auto inline-flex h-14 items-center justify-center gap-2.5 rounded-[18px] md:mr-20 bg-green-700 px-6 font-extrabold whitespace-nowrap text-white shadow-[0_5px_0_#123a0b]"
            >
              <PencilIcon /> {k.kebun.tulis}
            </button>
          ) : (
            <div className="pointer-events-auto rounded-2xl bg-white/95 p-3 text-sm md:max-w-xs">
              <b className="block">{k.kebun.lahanKosong}</b>
              <span className="text-ink-soft">{k.kebun.lahanKosongLede}</span>
              <Link href="/kelas" className="mt-2 block font-semibold text-green-700 underline">
                {k.kebun.lihatKelas}
              </Link>
            </div>
          ))}
      </div>

      {/* Kartu pohon */}
      {tree && (
        <aside
          aria-live="polite"
          className="absolute right-3 bottom-3 left-3 z-20 max-h-[65%] overflow-auto rounded-[22px] border border-[#e2dccb] bg-[#fffdf6] p-5 shadow-2xl md:top-20 md:bottom-auto md:left-auto md:w-[340px]"
        >
          <button
            type="button"
            onClick={() => setSelected(null)}
            aria-label={k.app.tutup}
            className="absolute top-2.5 right-2.5 rounded-xl p-2 text-ink-soft hover:bg-mint"
          >
            <IconX size={20} />
          </button>
          <h2 className="font-display pr-8 text-xl leading-tight font-extrabold">{tree.title}</h2>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
            <dt className="text-ink-soft">{k.kebun.kartu.benih}</dt>
            <dd>{tree.ayatRef || "–"}</dd>
            <dt className="text-ink-soft">{k.kebun.kartu.jenis}</dt>
            <dd>
              {tree.type.name} · {k.kebun.kartu.bidang} {tree.type.bidang}
              {tree.type.draf && <span className="text-ink-soft"> ({k.kebun.draf})</span>}
            </dd>
            <dt className="text-ink-soft">{k.kebun.kartu.caraTanam}</dt>
            <dd>{tree.methods.join(", ")}</dd>
          </dl>
          <p className={cx("mt-3 rounded-xl px-3 py-2 text-sm font-semibold", statusTone[statusOf(tree)])}>
            {k.kebun.status[statusOf(tree)]}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {v.isOwner || p.tasteStatuses?.[tree.id] === "diizinkan" ? (
              <Link
                href={`/karya/${tree.id}`}
                className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-green-700 px-4 text-sm font-bold text-white"
              >
                {k.kebun.baca}
              </Link>
            ) : p.tasteStatuses?.[tree.id] ? (
              <span className="rounded-xl bg-warn-bg px-3 py-2 text-sm font-semibold text-warn-ink">
                {k.kebun.izinStatus[p.tasteStatuses[tree.id] as "menunggu" | "ditolak"]}
              </span>
            ) : p.viewerLoggedIn ? (
              <form action={requestTasteAction} className="flex-1">
                <input type="hidden" name="workId" value={tree.id} />
                <input type="hidden" name="username" value={v.owner.username} />
                <button className="h-11 w-full rounded-xl border-2 border-green-700 px-4 text-sm font-bold text-green-700">
                  {k.kebun.mintaIzin}
                </button>
              </form>
            ) : (
              <Link
                href={`/masuk?lanjut=/kebun/${v.owner.username}`}
                className="font-semibold text-green-700 underline"
              >
                {k.nav.masuk}
              </Link>
            )}
          </div>
        </aside>
      )}

      {toast && (
        <div
          role="status"
          className="absolute top-24 left-1/2 z-30 max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-[14px] bg-ink px-4 py-2.5 text-sm font-semibold text-white"
        >
          {toast}
        </div>
      )}

      {/* Dialog */}
      {dialog === "penuh" && (
        <Modal label={k.kebun.penuhJudul} onClose={() => setDialog(null)} role="alertdialog">
          <h2 className="font-display text-xl font-extrabold">{k.kebun.penuhJudul}</h2>
          <p>{v.pendingCount > 0 ? k.kebun.menungguPetak(v.pendingCount) : k.kebun.penuhLede}</p>
          <div className="flex gap-2">
            <button
              type="button"
              className="h-11 flex-1 rounded-xl border-2 border-green-700 font-bold text-green-700"
              onClick={() => setDialog(null)}
            >
              {k.kebun.nanti}
            </button>
            <button
              type="button"
              disabled={pending}
              className="h-11 flex-1 rounded-xl bg-green-700 font-bold text-white disabled:opacity-60"
              onClick={() => expand(true)}
              autoFocus
            >
              {k.kebun.perluas}
            </button>
          </div>
        </Modal>
      )}
      {dialog === "tulis" && (
        <Modal label={k.kebun.tulisJudul} onClose={() => setDialog(null)}>
          <form action={writeAction} className="flex flex-col gap-3.5">
            <h2 className="font-display text-xl font-extrabold">{k.kebun.tulisJudul}</h2>
            <p className="text-sm text-ink-soft">{k.kebun.tulisLede}</p>
            <Field label={k.kebun.judulKarya}>
              <input
                name="title"
                required
                maxLength={200}
                placeholder={k.kebun.judulPlaceholder}
                autoComplete="off"
                autoFocus
                className={inputCls}
              />
            </Field>
            <Field label={k.kebun.ayat}>
              <input
                name="ayatRef"
                required
                maxLength={200}
                placeholder={k.kebun.ayatPlaceholder}
                className={inputCls}
              />
            </Field>
            <Field label={k.kebun.bidang}>
              <select name="bidang" required className={inputCls} defaultValue="">
                <option value="" disabled>
                  —
                </option>
                {p.seedTypes.map((s) => (
                  <option key={s.bidang} value={s.bidang}>
                    {k.kebun.bidangOpsi(s.bidang, s.name)}
                  </option>
                ))}
              </select>
            </Field>
            <fieldset className="flex flex-col gap-2 text-sm font-semibold">
              <legend className="mb-1">{k.kebun.caraTanam}</legend>
              {p.methods.map((m, i) => (
                <label key={m} className="flex items-center gap-2.5 font-normal">
                  <input
                    type="checkbox"
                    name="methods"
                    value={m}
                    defaultChecked={i === 0}
                    className="size-5 accent-green-700"
                  />{" "}
                  {m}
                </label>
              ))}
            </fieldset>
            <Field label={k.kebun.isiKarya}>
              <textarea name="body" rows={6} className={inputCls} />
            </Field>
            <p className="text-xs text-ink-soft">{k.kebun.tulisKonsultasi}</p>
            {writeState?.error && writeState.code !== "LAHAN_PENUH" && (
              <p className="rounded-xl bg-red-50 p-2 text-sm text-danger">{writeState.error}</p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                className="h-11 flex-1 rounded-xl border-2 border-green-700 font-bold text-green-700"
                onClick={() => setDialog(null)}
              >
                {k.kebun.batal}
              </button>
              <button
                disabled={writing}
                className="h-11 flex-1 rounded-xl bg-green-700 font-bold text-white disabled:opacity-60"
              >
                {k.kebun.kumpulkan}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {dialog === "daftar" && (
        <Modal label={k.kebun.daftarPohon} onClose={() => setDialog(null)}>
          <h2 className="font-display text-xl font-extrabold">{k.kebun.daftarPohon}</h2>
          <TreeList
            trees={v.trees}
            onPick={(id) => {
              setSelected(id);
              setDialog(null);
            }}
          />
        </Modal>
      )}
      {dialog === "teman" && (
        <Modal label={k.kebun.kunjungiTeman} onClose={() => setDialog(null)}>
          <h2 className="font-display text-xl font-extrabold">{k.kebun.kunjungiTeman}</h2>
          {p.friends.length === 0 ? (
            <p className="text-sm text-ink-soft">{k.kebun.temanKosong}</p>
          ) : (
            <ul className="max-h-[50vh] space-y-1 overflow-y-auto">
              {p.friends.map((f) => (
                <li key={f.username}>
                  <Link
                    href={`/kebun/${f.username}`}
                    className="flex items-center justify-between rounded-xl px-3 py-2.5 hover:bg-mint"
                  >
                    <span className="font-semibold">{k.kebun.judul(f.name.split(" ")[0]!)}</span>
                    <span className="text-xs text-ink-soft">{k.kebun.hitung.pohon(f.pohon)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
      {dialog === "izin" && (
        <Modal label={k.kebun.tabIzin} onClose={() => setDialog(null)}>
          <h2 className="font-display text-xl font-extrabold">{k.kebun.tabIzin}</h2>
          {(p.requests ?? []).length === 0 ? (
            <p className="text-sm text-ink-soft">{k.kebun.izinKosong}</p>
          ) : (
            <ul className="max-h-[50vh] space-y-2 overflow-y-auto">
              {(p.requests ?? []).map((r) => (
                <li key={r.id} className="rounded-xl bg-white p-3 text-sm">
                  <p>{k.notif.mintaCicip(r.requester, r.workTitle).body}</p>
                  {r.status === "menunggu" ? (
                    <form action={respondTasteAction} className="mt-2 flex gap-2">
                      <input type="hidden" name="requestId" value={r.id} />
                      <button
                        name="approve"
                        value="1"
                        className="h-9 rounded-xl bg-green-700 px-4 font-bold text-white"
                      >
                        {k.kebun.izinkan}
                      </button>
                      <button name="approve" value="0" className="h-9 rounded-xl border border-line px-4 font-bold">
                        {k.kebun.tolak}
                      </button>
                    </form>
                  ) : (
                    <span className="mt-2 inline-block rounded-full bg-mint px-3 py-0.5 text-xs font-bold text-green-700">
                      {k.kebun.izinStatus[r.status]}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
      {dialog === "atur" && (
        <Modal label={k.kebun.pengaturan} onClose={() => setDialog(null)}>
          <h2 className="font-display text-xl font-extrabold">{k.kebun.pengaturan}</h2>
          <form action={setPrivateAction} className="space-y-3">
            <p className="text-sm text-ink-soft">{k.kebun.privatLede}</p>
            <input type="hidden" name="private" value={v.isPrivate ? "0" : "1"} />
            <button
              role="switch"
              aria-checked={v.isPrivate}
              className="h-11 rounded-xl border-2 border-green-700 px-4 font-bold text-green-700"
            >
              {k.kebun.privat}: {v.isPrivate ? k.app.ya : k.app.tidak}
            </button>
            <p className="text-xs text-ink-soft">tabur.id/kebun/{v.owner.username}</p>
            <p className="text-xs text-ink-soft">{k.kebun.catatanDraf}</p>
          </form>
        </Modal>
      )}
      {webgl && <p className="sr-only">{k.kebun.putarHint}</p>}
    </div>
  );
}

const inputCls =
  "w-full rounded-xl border-[1.5px] border-[#d8dfcd] bg-white px-3 py-2.5 text-base text-ink focus:border-green-600 focus:outline-none";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-semibold">
      {label}
      {children}
    </label>
  );
}

function Legend({ color, ring, children }: { color: string; ring: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-2">
      <i className="size-3.5 flex-none rounded-full" style={{ background: color, border: `2px solid ${ring}` }} />
      {children}
    </span>
  );
}

function TreeList({ trees, onPick }: { trees: TreeView[]; onPick: (id: string) => void }) {
  const sorted = useMemo(() => [...trees].sort((a, b) => a.plotIndex - b.plotIndex), [trees]);
  if (sorted.length === 0) return <p className="text-sm text-ink-soft">{k.kebun.daftarPohonKosong}</p>;
  return (
    <ul className="max-h-[55vh] space-y-1.5 overflow-y-auto">
      {sorted.map((t) => (
        <li key={t.id}>
          <button
            type="button"
            onClick={() => onPick(t.id)}
            className="flex w-full items-start gap-3 rounded-xl bg-white p-3 text-left hover:bg-mint"
          >
            <i
              aria-hidden
              className="mt-1 size-3.5 flex-none rounded-full"
              style={{
                background:
                  t.award === "emas" ? kebun.buah.emas : t.award === "perak" ? kebun.buah.perak : t.type.fruitColor,
              }}
            />
            <span className="min-w-0">
              <b className="block">{t.title}</b>
              <span className="block text-xs text-ink-soft">
                {t.type.name} · {k.kebun.status[statusOf(t)]}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Modal({
  label,
  onClose,
  children,
  role = "dialog",
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
  role?: "dialog" | "alertdialog";
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    ref.current?.querySelector<HTMLElement>("[autofocus],input,button")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      className="absolute inset-0 z-40 grid place-items-center bg-[rgba(20,30,16,.45)] p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role={role}
        aria-modal="true"
        aria-label={label}
        className="flex max-h-full w-[min(460px,100%)] flex-col gap-3.5 overflow-y-auto rounded-[22px] bg-[#fffdf6] p-6"
      >
        {children}
      </div>
    </div>
  );
}

const svg = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};
const TrophyIcon = () => (
  <svg {...svg} stroke="#b07d00">
    <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" />
    <path d="M17 6h3a3 3 0 0 1-3 4M7 6H4a3 3 0 0 0 3 4" />
  </svg>
);
const FriendsIcon = () => (
  <svg {...svg} stroke="#1e5a14">
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
    <circle cx="17" cy="9" r="2.5" />
    <path d="M17 14a5 5 0 0 1 4.5 5" />
  </svg>
);
const ListIcon = () => (
  <svg {...svg} stroke="#1b2616">
    <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
  </svg>
);
const BellIcon = () => (
  <svg {...svg} stroke="#1b2616">
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
    <path d="M10 21a2 2 0 0 0 4 0" />
  </svg>
);
const GearIcon = () => (
  <svg {...svg} stroke="#1b2616">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </svg>
);
const PencilIcon = () => (
  <svg {...svg} width={22} height={22} stroke="#fff" strokeWidth={2.2}>
    <path d="M4 20h4L19 9l-4-4L4 16z" />
  </svg>
);
