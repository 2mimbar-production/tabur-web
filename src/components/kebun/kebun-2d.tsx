"use client";

/**
 * Kebun Tabur — tampilan sementara (SPEC §9.2): grid isometrik 2D dengan gambar
 * pengganti yang digambar kode. Setiap gambar dimuat lewat peta aset
 * (`src/config/kebun-aset.ts`); bila `public/kebun/<kunci>.png` ada, file itu dipakai.
 * Fokus tahap ini: setiap status terbaca jelas, bukan visual final.
 */
import { useEffect, useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { kebun } from "@/config/kebun";
import {
  ASET_TETAP,
  TILE,
  UKURAN_BUAH,
  UKURAN_POHON,
  asetPath,
  kunciBuah,
  kunciPohon,
  titikBuah,
  type AsetTetap,
} from "@/config/kebun-aset";
import type { TreeView } from "@/features/kebun/service";
import { plotToCell } from "@/features/kebun/rules";
import { k } from "@/content/kamus";

export type KebunProps = {
  name: string;
  cols: number;
  rows: number;
  trees: TreeView[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  asleep: boolean;
  wake: boolean;
  growId: string | null;
  reduceMotion: boolean;
  interactive?: boolean;
};

const HW = TILE.w / 2;
const HH = TILE.h / 2;
const iso = (i: number, j: number) => ({ x: (i - j) * HW, y: (i + j) * HH });

/** Gambar final bila terpasang; bila tidak, gambar pengganti. Titik tumpu: tengah bawah. */
function Aset({
  kunci,
  x,
  y,
  w,
  h,
  children,
}: {
  kunci: string;
  x: number;
  y: number;
  w: number;
  h: number;
  children: ReactNode;
}) {
  const src = asetPath(kunci);
  if (src) return <image href={src} x={x - w / 2} y={y - h} width={w} height={h} preserveAspectRatio="xMidYMax meet" />;
  return <>{children}</>;
}

const tetap = (key: AsetTetap) => ASET_TETAP[key];

function Diamond({
  x,
  y,
  w,
  h,
  fill,
  stroke,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  stroke?: string;
}) {
  return (
    <polygon
      points={`${x},${y - h / 2} ${x + w / 2},${y} ${x},${y + h / 2} ${x - w / 2},${y}`}
      fill={fill}
      stroke={stroke}
      strokeWidth={stroke ? 1 : 0}
    />
  );
}

function fruitFill(t: TreeView) {
  if (t.award === "emas") return kebun.buah.emas;
  if (t.award === "perak") return kebun.buah.perak;
  return t.type.fruitColor;
}

/** Pohon pengganti: batang + lingkaran berwarna jenis; bentuk dasar sedikit dibedakan per `shape`. */
function PohonPengganti({ t, x, y }: { t: TreeView; x: number; y: number }) {
  const leaf = t.type.leafColor;
  switch (t.type.shape) {
    case "ground":
      return <ellipse cx={x} cy={y - 9} rx={18} ry={10} fill={leaf} stroke="rgba(0,0,0,.15)" />;
    case "palm":
      return (
        <>
          <rect x={x - 3} y={y - 50} width={6} height={50} rx={2} fill="#8b6038" />
          <circle cx={x} cy={y - 54} r={14} fill={leaf} stroke="rgba(0,0,0,.15)" />
        </>
      );
    case "vine":
      return (
        <>
          <rect x={x - 16} y={y - 40} width={4} height={40} fill="#8b6038" />
          <rect x={x + 12} y={y - 40} width={4} height={40} fill="#8b6038" />
          <ellipse cx={x} cy={y - 40} rx={20} ry={10} fill={leaf} stroke="rgba(0,0,0,.15)" />
        </>
      );
    default:
      return (
        <>
          <rect x={x - 4} y={y - 28} width={8} height={28} rx={2} fill="#7a4e2a" />
          <circle cx={x} cy={y - 42} r={18} fill={leaf} stroke="rgba(0,0,0,.15)" />
        </>
      );
  }
}

function Lencana({ jenis, x, y }: { jenis: "menunggu" | "perak" | "emas"; x: number; y: number }) {
  const spec = tetap(`lencana-${jenis}`);
  const ring = jenis === "menunggu" ? "#e0a52a" : jenis === "emas" ? "#b07d00" : "#7f8995";
  const fill = jenis === "menunggu" ? "#ffffff" : jenis === "emas" ? kebun.buah.emas : kebun.buah.perak;
  return (
    <Aset kunci={`lencana-${jenis}`} x={x} y={y + spec.h / 2} w={spec.w} h={spec.h}>
      <circle cx={x} cy={y} r={9} fill={fill} stroke={ring} strokeWidth={2.5} />
      {jenis === "menunggu" ? (
        <path
          d={`M${x - 4} ${y - 5}h8M${x - 4} ${y + 5}h8M${x - 3.5} ${y - 4.5}l7 9M${x + 3.5} ${y - 4.5}l-7 9`}
          stroke="#8a5a00"
          strokeWidth={1.6}
          strokeLinecap="round"
        />
      ) : (
        <path d={`M${x - 3.5} ${y}l2.5 2.5 4.5-5`} stroke="#ffffff" strokeWidth={2} fill="none" strokeLinecap="round" />
      )}
    </Aset>
  );
}

function Pohon({
  t,
  x,
  y,
  selected,
  grow,
  onSelect,
}: {
  t: TreeView;
  x: number;
  y: number;
  selected: boolean;
  grow: boolean;
  onSelect?: (id: string) => void;
}) {
  const label = `${t.title}, ${t.type.name}, ${k.kebun.status[t.award !== "none" ? t.award : t.reviewStatus]}`;
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect?.(t.id);
    }
  };
  return (
    <g
      className={grow ? "kebun-tumbuh" : undefined}
      {...(onSelect
        ? {
            role: "button",
            tabIndex: 0,
            "aria-label": label,
            "aria-pressed": selected,
            onClick: () => onSelect(t.id),
            onKeyDown: onKey,
            style: { cursor: "pointer" },
          }
        : { role: "img", "aria-label": label })}
    >
      {selected && (
        <ellipse cx={x} cy={y} rx={24} ry={11} fill="none" stroke="#ffffff" strokeWidth={3} strokeDasharray="6 4" />
      )}
      <ellipse cx={x} cy={y} rx={18} ry={7} fill="rgba(0,0,0,.15)" />
      <Aset kunci={kunciPohon(t.type.slug)} x={x} y={y} w={UKURAN_POHON.w} h={UKURAN_POHON.h}>
        <PohonPengganti t={t} x={x} y={y} />
      </Aset>
      {titikBuah(t.type.slug).map((p, i) => {
        const key = t.award === "emas" ? "buah-emas" : t.award === "perak" ? "buah-perak" : kunciBuah(t.type.slug);
        const fx = x + p.x;
        const fy = y + p.y;
        return (
          <g key={i} className={t.award === "emas" ? "kebun-kedip" : undefined}>
            <Aset kunci={key} x={fx} y={fy + UKURAN_BUAH.h / 2} w={UKURAN_BUAH.w} h={UKURAN_BUAH.h}>
              <circle cx={fx} cy={fy} r={4.5} fill={fruitFill(t)} stroke="rgba(0,0,0,.25)" strokeWidth={1} />
            </Aset>
          </g>
        );
      })}
      {t.reviewStatus === "menunggu" && <Lencana jenis="menunggu" x={x + 16} y={y - 64} />}
      {t.award === "emas" && <Lencana jenis="emas" x={x + 16} y={y - 64} />}
      {t.award === "perak" && <Lencana jenis="perak" x={x + 16} y={y - 64} />}
    </g>
  );
}

function Pekerja({ x, y, tidur }: { x: number; y: number; tidur: boolean }) {
  if (tidur) {
    const s = tetap("pekerja-tidur");
    return (
      <g aria-label={k.kebun.pekerjaTidur} role="img">
        <Aset kunci="pekerja-tidur" x={x} y={y} w={s.w} h={s.h}>
          <rect x={x - 16} y={y - 10} width={26} height={9} rx={3} fill="#2f7a1f" />
          <circle cx={x + 14} cy={y - 7} r={6} fill="#e2ad84" />
          <polygon points={`${x + 18},${y - 16} ${x + 26},${y - 6} ${x + 12},${y - 8}`} fill="#e3b85c" />
        </Aset>
        <text x={x + 22} y={y - 22} fontSize={14} fontWeight={900} fill="#2a6fae" className="kebun-z">
          Z
        </text>
        <text x={x + 32} y={y - 34} fontSize={10} fontWeight={900} fill="#2a6fae" className="kebun-z">
          z
        </text>
      </g>
    );
  }
  const s = tetap("pekerja-sibuk");
  return (
    <Aset kunci="pekerja-sibuk" x={x} y={y} w={s.w} h={s.h}>
      <rect x={x - 6} y={y - 22} width={12} height={16} rx={3} fill="#2f7a1f" />
      <rect x={x - 5} y={y - 6} width={4} height={6} fill="#6b4a2b" />
      <rect x={x + 1} y={y - 6} width={4} height={6} fill="#6b4a2b" />
      <circle cx={x} cy={y - 28} r={6} fill="#e2ad84" />
      <polygon points={`${x - 12},${y - 31} ${x},${y - 40} ${x + 12},${y - 31}`} fill="#e3b85c" />
      <rect x={x + 7} y={y - 18} width={8} height={6} rx={1} fill="#3c95e0" />
    </Aset>
  );
}

export default function Kebun2D(p: KebunProps) {
  const W = p.cols + 2;
  const D = p.rows + 2;
  const plotPos = (idx: number) => {
    const { col, row } = plotToCell(idx, p.rows);
    return iso(col + 1, row + 1);
  };

  // Pekerja: sibuk berpindah petak, tidur di dekat saung, bangun saat pemilik datang.
  const saung = iso(0, D - 1);
  const [tidur, setTidur] = useState(p.asleep);
  const [posIdx, setPosIdx] = useState(0);
  const targets = useMemo(() => (p.trees.length ? p.trees.map((t) => t.plotIndex) : [0]), [p.trees]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- status awal dari server
    setTidur(p.asleep);
    if (p.asleep && p.wake) {
      const t = setTimeout(() => setTidur(false), 1400);
      return () => clearTimeout(t);
    }
  }, [p.asleep, p.wake]);
  useEffect(() => {
    if (tidur || p.reduceMotion) return;
    const t = setInterval(
      () => setPosIdx((i) => (i + 1 + Math.floor(Math.random() * targets.length)) % targets.length),
      kebun.pekerjaPindahMs,
    );
    return () => clearInterval(t);
  }, [tidur, p.reduceMotion, targets.length]);
  const kerja = plotPos(targets[posIdx % targets.length] ?? 0);
  const pekerja = tidur ? { x: saung.x + 36, y: saung.y + 4 } : { x: kerja.x + 20, y: kerja.y + 6 };

  // Kotak pandang
  const minX = iso(0, D - 1).x - HW - 16;
  const maxX = iso(W - 1, 0).x + HW + 16;
  const minY = iso(0, 0).y - HH - 96;
  const maxY = iso(W - 1, D - 1).y + HH + 30;

  // Urutan gambar: yang lebih "dekat" (i + j besar) digambar belakangan.
  const items: [number, ReactNode][] = [];
  const pondCell = iso(W - 1, 1);
  const signCell = iso(W - 1, D - 1);
  items.push([
    D - 1 + 0.2,
    <Aset key="saung" kunci="saung" x={saung.x} y={saung.y + 8} w={tetap("saung").w} h={tetap("saung").h}>
      <rect x={saung.x - 26} y={saung.y - 34} width={52} height={36} fill="#d9b06c" stroke="#8b5e34" strokeWidth={2} />
      <polygon
        points={`${saung.x - 36},${saung.y - 32} ${saung.x},${saung.y - 64} ${saung.x + 36},${saung.y - 32}`}
        fill="#c99a4a"
        stroke="#8b5e34"
        strokeWidth={2}
      />
      <rect x={saung.x - 6} y={saung.y - 18} width={12} height={20} fill="#6b4423" />
    </Aset>,
  ]);
  items.push([
    W + 0.1,
    <Aset key="kolam" kunci="kolam" x={pondCell.x} y={pondCell.y + 12} w={tetap("kolam").w} h={tetap("kolam").h}>
      <ellipse cx={pondCell.x} cy={pondCell.y} rx={24} ry={11} fill="#5bb4e6" stroke="#b9c2c7" strokeWidth={3} />
    </Aset>,
  ]);
  items.push([
    W + D,
    <Aset
      key="papan"
      kunci="papan-nama"
      x={signCell.x}
      y={signCell.y + 6}
      w={tetap("papan-nama").w}
      h={tetap("papan-nama").h}
    >
      <rect x={signCell.x - 2} y={signCell.y - 22} width={4} height={26} fill="#7a4e2a" />
      <rect
        x={signCell.x - 40}
        y={signCell.y - 44}
        width={80}
        height={22}
        rx={4}
        fill="#e2b77a"
        stroke="#8b6038"
        strokeWidth={2}
      />
      <text x={signCell.x} y={signCell.y - 29} fontSize={10} fontWeight={800} textAnchor="middle" fill="#4a2f10">
        {p.name.length > 16 ? p.name.slice(0, 15) + "…" : p.name}
      </text>
    </Aset>,
  ]);
  for (const t of p.trees) {
    const { col, row } = plotToCell(t.plotIndex, p.rows);
    const pos = plotPos(t.plotIndex);
    items.push([
      col + row + 2 + 0.5,
      <Pohon
        key={t.id}
        t={t}
        x={pos.x}
        y={pos.y + 4}
        selected={p.selectedId === t.id}
        grow={p.growId === t.id && !p.reduceMotion}
        onSelect={p.interactive === false ? undefined : (id) => p.onSelect(id)}
      />,
    ]);
  }
  items.push([
    tidur ? D - 1 + 0.3 : 999,
    <g
      key="pekerja"
      style={{
        transform: `translate(${pekerja.x}px, ${pekerja.y}px)`,
        transition: p.reduceMotion ? undefined : "transform 1.2s ease-in-out",
      }}
    >
      <Pekerja x={0} y={0} tidur={tidur} />
    </g>,
  ]);
  items.sort((a, b) => a[0] - b[0]);

  const tanahSisi = iso(W - 1, D - 1);
  const kiri = iso(0, D - 1);
  const kanan = iso(W - 1, 0);

  return (
    <svg
      viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`}
      className="block h-full w-full"
      role="group"
      aria-label={p.name}
      onClick={(e) => {
        if (e.target === e.currentTarget) p.onSelect(null);
      }}
    >
      {/* Sisi tanah pulau */}
      <polygon
        points={`${kiri.x - HW},${kiri.y} ${tanahSisi.x},${tanahSisi.y + HH} ${tanahSisi.x},${tanahSisi.y + HH + 22} ${kiri.x - HW},${kiri.y + 22}`}
        fill="#9a6538"
      />
      <polygon
        points={`${tanahSisi.x},${tanahSisi.y + HH} ${kanan.x + HW},${kanan.y} ${kanan.x + HW},${kanan.y + 22} ${tanahSisi.x},${tanahSisi.y + HH + 22}`}
        fill="#7d4f2a"
      />
      {/* Petak rumput */}
      {Array.from({ length: W * D }, (_, n) => {
        const i = n % W;
        const j = Math.floor(n / W);
        const c = iso(i, j);
        return (
          <Aset key={`r${n}`} kunci="tile-rumput" x={c.x} y={c.y + HH} w={TILE.w} h={TILE.h}>
            <Diamond
              x={c.x}
              y={c.y}
              w={TILE.w}
              h={TILE.h}
              fill={(i + j) % 2 ? "#8fd063" : "#86c85a"}
              stroke="#7dbb52"
            />
          </Aset>
        );
      })}
      {/* Petak tanam */}
      {Array.from({ length: p.cols * p.rows }, (_, idx) => {
        const c = plotPos(idx);
        const s = tetap("tile-tanah");
        return (
          <Aset key={`t${idx}`} kunci="tile-tanah" x={c.x} y={c.y + s.h / 2} w={s.w} h={s.h}>
            <Diamond x={c.x} y={c.y} w={s.w} h={s.h} fill="#9c6a3d" stroke="#6b4423" />
          </Aset>
        );
      })}
      {items.map(([, node]) => node)}
    </svg>
  );
}
