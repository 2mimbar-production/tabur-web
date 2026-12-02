"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { k, tahapTanaman } from "@/content/kamus";
import type { GardenView, PlantView } from "@/features/kebun/service";
import { plantAction, respondTasteAction, setPrivateAction } from "@/features/kebun/actions";
import { GardenScene } from "@/components/kebun/garden-scene";
import { ButtonLink, Button, Chip, Notice, cx } from "@/components/ui";
import { IconFruit, IconSeed, IconTree } from "@/components/icons";

type Req = {
  id: string;
  status: "menunggu" | "diizinkan" | "ditolak";
  workTitle: string;
  requester: string;
  username: string;
};
type Tab = "kegiatan" | "izin" | "pengaturan";

export function KebunClient({
  garden,
  firstName,
  initialTab,
  requests,
}: {
  garden: GardenView;
  firstName: string;
  initialTab: Tab;
  requests: Req[];
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [state, action, pending] = useActionState(plantAction, null);
  const empty = !garden.hasClass && garden.plants.length === 0 && garden.pocket.length === 0;
  const selPlant: PlantView | undefined = garden.plants.find((p) => p.plotIndex === selected);
  const pendingReq = requests.filter((r) => r.status === "menunggu").length;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-3 rounded-2xl bg-white px-3 py-2 shadow-sm">
            <span
              className="font-display inline-flex size-9 items-center justify-center rounded-xl bg-gradient-to-b from-[#f6c445] to-[#ee8a2a] font-black text-white"
              aria-label={`${k.kebun.level} ${garden.level}`}
            >
              {garden.level}
            </span>
            <div>
              <h1 className="text-sm font-bold">{k.kebun.judul(firstName)}</h1>
              <div
                className="h-1.5 w-28 overflow-hidden rounded-full bg-mint"
                role="progressbar"
                aria-label={k.kebun.level}
                aria-valuenow={garden.xp}
                aria-valuemax={garden.xpNext}
              >
                <div className="h-full bg-green-600" style={{ width: `${(garden.xp / garden.xpNext) * 100}%` }} />
              </div>
            </div>
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            <Count icon={<IconSeed />} n={garden.counts.benih} label={k.kebun.hitung.benih} />
            <Count icon={<IconTree />} n={garden.counts.tanaman} label={k.kebun.hitung.tanaman} />
            <Count icon={<IconFruit />} n={garden.counts.buah} label={k.kebun.hitung.buah} />
          </div>
        </div>

        <GardenScene
          name={firstName}
          selected={selected}
          onSelect={setSelected}
          plants={garden.plants
            .filter((p) => p.plotIndex !== null)
            .map((p) => ({
              plotIndex: p.plotIndex!,
              stage: p.stage,
              shape: p.type.shape,
              leafColor: p.type.leafColor,
              fruitColor: p.type.fruitColor,
              fruitCount: p.fruits.length,
              label: p.type.name,
            }))}
          overlay={
            empty ? (
              <div className="rounded-2xl bg-white/90 px-5 py-3 text-center shadow">
                <b className="block">{k.kebun.lahanKosong}</b>
                <span className="text-sm text-ink-soft">{k.kebun.lahanKosongPeta}</span>
              </div>
            ) : undefined
          }
        />

        <section aria-labelledby="kantong" className="rounded-[20px] border border-line bg-white p-4">
          <h2 id="kantong" className="mb-2 font-bold">
            {k.kebun.kantongJudul}
          </h2>
          {garden.pocket.length === 0 ? (
            <p className="text-sm text-ink-soft">{k.kebun.kantongKosong}</p>
          ) : (
            <>
              <p className="mb-3 text-sm text-ink-soft">
                {selected !== null && !selPlant ? k.kebun.pilihBenih : k.kebun.pilihPetak}
              </p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {garden.pocket.map((s) => (
                  <li key={s.id}>
                    <form action={action} className="flex items-center gap-3 rounded-2xl border border-line p-3">
                      <input type="hidden" name="seedId" value={s.id} />
                      <input type="hidden" name="plotIndex" value={selected ?? ""} />
                      <span
                        className="size-4 shrink-0 rounded-full"
                        style={{ background: s.type.fruitColor }}
                        aria-hidden
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">{s.ayatRef}</div>
                        <div className="text-xs text-ink-soft">
                          {k.kebun.jenis}: {s.type.name} {s.type.status === "draf" && <span>({k.kebun.draf})</span>}
                        </div>
                      </div>
                      <Button
                        className="min-h-9 px-3"
                        disabled={pending || selected === null || !!selPlant}
                        aria-label={selected !== null ? k.kebun.tanamDi(selected + 1) : k.kebun.tanam}
                      >
                        {k.kebun.tanam}
                      </Button>
                    </form>
                  </li>
                ))}
              </ul>
            </>
          )}
          {state?.ok && (
            <Notice tone="mint" className="mt-3">
              {state.ok}
            </Notice>
          )}
          {state?.error && (
            <Notice tone="red" className="mt-3">
              {state.error}
            </Notice>
          )}
        </section>
      </section>

      <aside className="rounded-[20px] border border-line bg-[#fffdf5] p-4">
        <div role="tablist" className="mb-4 flex gap-1 rounded-full bg-mint p-1">
          {(["kegiatan", "izin", "pengaturan"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cx(
                "flex-1 rounded-full px-2 py-2 text-xs font-bold",
                tab === t ? "bg-white text-green-700 shadow-sm" : "text-ink-soft",
              )}
            >
              {t === "kegiatan"
                ? k.kebun.tabKegiatan
                : t === "izin"
                  ? `${k.kebun.tabIzin}${pendingReq ? ` (${pendingReq})` : ""}`
                  : k.kebun.tabPengaturan}
            </button>
          ))}
        </div>

        {tab === "kegiatan" &&
          (empty ? (
            <div className="space-y-3">
              <h2 className="font-display text-lg font-black">{k.kebun.lahanKosong}</h2>
              <p className="text-sm text-ink-soft">{k.kebun.lahanKosongLede}</p>
              <ButtonLink href="/kelas" className="w-full">
                {k.kebun.lihatKelas}
              </ButtonLink>
              <Notice>{k.kebun.catatanDraf}</Notice>
            </div>
          ) : selPlant ? (
            <PlantDetail p={selPlant} />
          ) : (
            <div className="space-y-3">
              <h2 className="font-bold">{k.kebun.buahJudul}</h2>
              {garden.plants.flatMap((p) => p.fruits).length === 0 ? (
                <p className="text-sm text-ink-soft">{k.kebun.belumBerbuah}</p>
              ) : (
                <ul className="space-y-2">
                  {garden.plants.flatMap((p) =>
                    p.fruits.map((f) => (
                      <li key={f.id}>
                        <Link
                          href={`/karya/${f.id}`}
                          className="flex items-center gap-2 rounded-xl bg-white p-3 text-sm font-semibold hover:bg-mint"
                        >
                          <IconFruit size={18} /> {f.title}
                        </Link>
                      </li>
                    )),
                  )}
                </ul>
              )}
              <Notice>{k.kebun.catatanDraf}</Notice>
            </div>
          ))}

        {tab === "izin" &&
          (requests.length === 0 ? (
            <p className="text-sm text-ink-soft">{k.kebun.izinKosong}</p>
          ) : (
            <ul className="space-y-2">
              {requests.map((r) => (
                <li key={r.id} className="rounded-xl bg-white p-3 text-sm">
                  <p>{k.notif.mintaCicip(r.requester, r.workTitle).body}</p>
                  {r.status === "menunggu" ? (
                    <form action={respondTasteAction} className="mt-2 flex gap-2">
                      <input type="hidden" name="requestId" value={r.id} />
                      <Button name="approve" value="1" className="min-h-9 px-4">
                        {k.kebun.izinkan}
                      </Button>
                      <Button name="approve" value="0" variant="secondary" className="min-h-9 px-4">
                        {k.kebun.tolak}
                      </Button>
                    </form>
                  ) : (
                    <Chip tone={r.status === "diizinkan" ? "mint" : "red"} className="mt-2">
                      {k.kebun.izinStatus[r.status]}
                    </Chip>
                  )}
                </li>
              ))}
            </ul>
          ))}

        {tab === "pengaturan" && (
          <form action={setPrivateAction} className="space-y-3">
            <h2 className="font-bold">{k.kebun.privat}</h2>
            <p className="text-sm text-ink-soft">{k.kebun.privatLede}</p>
            <input type="hidden" name="private" value={garden.owner.gardenPrivate ? "0" : "1"} />
            <Button variant="secondary" role="switch" aria-checked={garden.owner.gardenPrivate}>
              {k.kebun.privat}: {garden.owner.gardenPrivate ? k.app.ya : k.app.tidak}
            </Button>
            <p className="text-xs text-ink-soft">tabur.id/kebun/{garden.owner.username}</p>
          </form>
        )}
      </aside>
    </div>
  );
}

function Count({ icon, n, label }: { icon: React.ReactNode; n: number; label: string }) {
  return (
    <span
      className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm shadow-sm"
      aria-label={`${n} ${label}`}
    >
      {icon}
      <b>{n}</b>
      <span className="hidden text-xs text-ink-soft sm:inline">{label}</span>
    </span>
  );
}

function PlantDetail({ p }: { p: PlantView }) {
  return (
    <div className="space-y-3">
      <h2 className="font-display text-lg font-black">{p.type.name}</h2>
      <dl className="space-y-1 text-sm">
        <div>
          <dt className="inline text-ink-soft">{k.kebun.ayat}: </dt>
          <dd className="inline font-semibold">{p.ayatRef}</dd>
        </div>
        <div>
          <dt className="inline text-ink-soft">{k.kebun.tahap}: </dt>
          <dd className="inline font-semibold">{tahapTanaman[p.stage]}</dd>
        </div>
        <div>
          <dt className="inline text-ink-soft">{k.kebun.jenis}: </dt>
          <dd className="inline">
            {p.type.name} {p.type.status === "draf" && `(${k.kebun.draf})`}
          </dd>
        </div>
      </dl>
      {p.ideaText && <p className="rounded-xl bg-white p-3 text-sm italic">{p.ideaText}</p>}
      <h3 className="font-bold">{k.kebun.buahJudul}</h3>
      {p.fruits.length === 0 ? (
        <p className="text-sm text-ink-soft">{k.kebun.belumBerbuah}</p>
      ) : (
        <ul className="space-y-2">
          {p.fruits.map((f) => (
            <li key={f.id}>
              <Link
                href={`/karya/${f.id}`}
                className="flex items-center gap-2 rounded-xl bg-white p-3 text-sm font-semibold hover:bg-mint"
              >
                <IconFruit size={18} /> {f.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
