"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { kebunConfig, type PlantShape, type SeedStage } from "@/config/kebun";
import { k, tahapTanaman } from "@/content/kamus";

export type ScenePlant = {
  plotIndex: number;
  stage: SeedStage;
  shape: PlantShape;
  leafColor: string;
  fruitColor: string;
  fruitCount: number;
  label: string;
};

/** Geometri isometrik: petak berbentuk belah ketupat 2:1. */
const TW = 64;
const TH = 32;
const OX = 500;
const OY = 150;
const GRID = 6;
const iso = (i: number, j: number): [number, number] => [OX + (i - j) * TW, OY + (i + j) * TH];
const plotCell = (k: number): [number, number] => [
  1 + (k % kebunConfig.plotColumns),
  1 + Math.floor(k / kebunConfig.plotColumns),
];
const diamond = (x: number, y: number, s = 1) =>
  `${x},${y - TH * s} ${x + TW * s},${y} ${x},${y + TH * s} ${x - TW * s},${y}`;

function Plant({ p, x, y, delay }: { p: ScenePlant; x: number; y: number; delay: number }) {
  const style = { animationDelay: `-${delay}s` };
  if (p.stage === "kantong") return null;
  if (p.stage === "tunas") {
    return (
      <g className="sway" style={style}>
        <path d={`M${x} ${y} q-2 -14 0 -28`} stroke="#3f7f2a" strokeWidth={4} fill="none" strokeLinecap="round" />
        <ellipse
          cx={x - 9}
          cy={y - 25}
          rx={10}
          ry={5}
          transform={`rotate(-25 ${x - 9} ${y - 25})`}
          fill={p.leafColor}
        />
        <ellipse cx={x + 9} cy={y - 29} rx={10} ry={5} transform={`rotate(25 ${x + 9} ${y - 29})`} fill={p.leafColor} />
      </g>
    );
  }
  const fruiting = p.stage === "berbuah";
  const s = fruiting ? 1.25 : 1;
  const shadow = <ellipse cx={x} cy={y + 2} rx={24 * s} ry={8 * s} fill="rgba(0,0,0,.15)" />;
  let body: ReactNode;
  if (p.shape === "palm") {
    const tx = x + 5;
    const ty = y - 66 * s;
    const fronds: [number, number][] = [
      [-38, 8],
      [-26, -14],
      [0, -24],
      [26, -14],
      [38, 8],
      [-10, 16],
      [14, 16],
    ];
    body = (
      <>
        <path
          d={`M${x} ${y} Q${x + 8} ${y - 34 * s} ${tx} ${ty}`}
          stroke="#8b6038"
          strokeWidth={8 * s}
          fill="none"
          strokeLinecap="round"
        />
        {fronds.map(([dx, dy], i) => (
          <path
            key={i}
            d={`M${tx} ${ty} Q${tx + dx * 0.6 * s} ${ty + dy * s - 14} ${tx + dx * s} ${ty + dy * s + 8}`}
            stroke={p.leafColor}
            strokeWidth={7 * s}
            fill="none"
            strokeLinecap="round"
          />
        ))}
        {fruiting &&
          [
            [-6, 8],
            [0, 12],
            [6, 8],
            [-3, 16],
            [4, 17],
          ].map(([dx, dy], i) => <circle key={i} cx={tx + dx!} cy={ty + dy!} r={4} fill={p.fruitColor} />)}
      </>
    );
  } else if (p.shape === "ground") {
    const leaves: [number, number][] = [
      [-20, -10],
      [0, -16],
      [20, -10],
      [-8, -2],
      [12, -2],
    ];
    body = (
      <>
        <path d={`M${x - 26} ${y - 4} q14 -18 26 -6 t26 -4`} stroke="#3f7f2a" strokeWidth={3} fill="none" />
        {leaves.map(([dx, dy], i) => (
          <ellipse
            key={i}
            cx={x + dx * s}
            cy={y + dy * s}
            rx={13 * s}
            ry={8 * s}
            fill={p.leafColor}
            stroke="rgba(0,0,0,.08)"
          />
        ))}
        {fruiting ? (
          [
            [-14, 4, 14],
            [14, 2, 12],
          ].map(([dx, dy, r], i) => (
            <ellipse
              key={i}
              cx={x + dx!}
              cy={y + dy! - 6}
              rx={r}
              ry={r! * 0.75}
              fill={p.fruitColor}
              stroke="rgba(0,0,0,.2)"
              strokeWidth={1.5}
            />
          ))
        ) : (
          <circle cx={x + 4} cy={y - 22} r={5} fill="#f6c445" />
        )}
      </>
    );
  } else if (p.shape === "vine") {
    body = (
      <>
        <path
          d={`M${x - 22} ${y + 4} V${y - 48 * s} M${x + 22} ${y - 4} V${y - 56 * s} M${x - 26} ${y - 46 * s} L${x + 26} ${y - 54 * s}`}
          stroke="#8b6038"
          strokeWidth={4}
          strokeLinecap="round"
        />
        {[
          [-16, -46],
          [-4, -50],
          [8, -52],
          [18, -54],
          [-10, -36],
          [12, -40],
        ].map(([dx, dy], i) => (
          <circle key={i} cx={x + dx!} cy={y + dy! * s} r={9 * s} fill={p.leafColor} />
        ))}
        {fruiting &&
          [
            [-10, -34],
            [12, -38],
          ].flatMap(([dx, dy], a) =>
            [
              [0, 0],
              [-4, 4],
              [4, 4],
              [0, 8],
              [-2, 12],
              [2, 12],
            ].map(([u, v], b) => (
              <circle key={`${a}-${b}`} cx={x + dx! + u!} cy={y + dy! + v!} r={3.4} fill={p.fruitColor} />
            )),
          )}
      </>
    );
  } else {
    const cy = y - 48 * s;
    body = (
      <>
        <path d={`M${x - 5} ${y} L${x - 3} ${y - 36 * s} L${x + 3} ${y - 36 * s} L${x + 5} ${y}Z`} fill="#7a4e2a" />
        <circle cx={x - 14 * s} cy={cy + 6} r={17 * s} fill={p.leafColor} />
        <circle cx={x + 14 * s} cy={cy + 6} r={17 * s} fill={p.leafColor} />
        <circle cx={x} cy={cy - 8 * s} r={21 * s} fill={p.leafColor} />
        <circle cx={x - 6 * s} cy={cy - 14 * s} r={9 * s} fill="#fff" opacity={0.18} />
        {fruiting &&
          [
            [-18, 4],
            [14, 10],
            [0, -6],
            [22, -8],
            [-8, 14],
            [-22, -10],
          ].map(([dx, dy], i) => (
            <circle key={i} cx={x + dx! * s} cy={cy + dy! * s} r={5.2} fill={p.fruitColor} stroke="rgba(0,0,0,.15)" />
          ))}
      </>
    );
  }
  return (
    <>
      {shadow}
      <g className="sway" style={style}>
        {body}
      </g>
      {fruiting && p.fruitCount > 0 && (
        <g className="bob">
          <circle cx={x + 26} cy={y - 100} r={14} fill="#fff" stroke="#f0a830" strokeWidth={3} />
          <text
            x={x + 26}
            y={y - 95}
            textAnchor="middle"
            fontSize={14}
            fontWeight={900}
            fill="#b8701f"
            fontFamily="Archivo, sans-serif"
          >
            {p.fruitCount}
          </text>
        </g>
      )}
    </>
  );
}

function Barn({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <ellipse cx={x} cy={y + 6} rx={58} ry={20} fill="rgba(0,0,0,.15)" />
      <polygon points={`${x},${y + 20} ${x + 48},${y - 4} ${x + 48},${y - 64} ${x},${y - 40}`} fill="#c76a35" />
      <polygon points={`${x},${y - 40} ${x + 48},${y - 64} ${x + 24},${y - 92}`} fill="#c76a35" />
      <polygon points={`${x - 48},${y - 4} ${x},${y + 20} ${x},${y - 40} ${x - 48},${y - 64}`} fill="#e07f44" />
      <polygon
        points={`${x - 24},${y - 116} ${x + 24},${y - 92} ${x + 52},${y - 62} ${x + 2},${y - 86}`}
        fill="#7a2e1d"
      />
      <polygon
        points={`${x - 52},${y - 62} ${x + 2},${y - 36} ${x + 26},${y - 92} ${x - 26},${y - 118}`}
        fill="#9b3b24"
      />
      <polygon
        points={`${x - 34},${y - 6} ${x - 12},${y + 5} ${x - 12},${y - 30} ${x - 34},${y - 41}`}
        fill="#fff4e0"
      />
      <path
        d={`M${x - 34} ${y - 41} L${x - 12} ${y + 5} M${x - 12} ${y - 30} L${x - 34} ${y - 6}`}
        stroke="#c76a35"
        strokeWidth={3}
      />
    </g>
  );
}

function Well({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <ellipse cx={x} cy={y + 4} rx={34} ry={12} fill="rgba(0,0,0,.15)" />
      <path d={`M${x - 26} ${y - 14} v16 a26 11 0 0 0 52 0 v-16`} fill="#9aa3a8" />
      <ellipse cx={x} cy={y - 14} rx={26} ry={11} fill="#b9c2c7" />
      <ellipse cx={x} cy={y - 14} rx={18} ry={7} fill="#3c95e0" />
      <path d={`M${x - 22} ${y - 12} V${y - 58} M${x + 22} ${y - 12} V${y - 58}`} stroke="#7a4e2a" strokeWidth={4} />
      <polygon points={`${x - 32},${y - 54} ${x},${y - 74} ${x + 32},${y - 54}`} fill="#9b3b24" />
    </g>
  );
}

function Sign({ x, y, text }: { x: number; y: number; text: string }) {
  return (
    <g>
      <path d={`M${x} ${y} V${y - 40}`} stroke="#7a4e2a" strokeWidth={5} />
      <rect x={x - 62} y={y - 64} width={124} height={28} rx={6} fill="#e2b77a" stroke="#8b6038" strokeWidth={3} />
      <text
        x={x}
        y={y - 45}
        fontSize={13}
        fontWeight={800}
        textAnchor="middle"
        fill="#5a3a14"
        fontFamily="Archivo, sans-serif"
      >
        {text.length > 16 ? text.slice(0, 15) + "…" : text}
      </text>
    </g>
  );
}

function Tree({ x, y, c }: { x: number; y: number; c: string }) {
  return (
    <>
      <ellipse cx={x} cy={y + 2} rx={20} ry={7} fill="rgba(0,0,0,.13)" />
      <g className="sway" style={{ animationDelay: `-${(x % 7) / 2}s` }}>
        <rect x={x - 3} y={y - 30} width={6} height={30} fill="#7a4e2a" />
        <circle cx={x} cy={y - 42} r={20} fill={c} />
        <circle cx={x - 8} cy={y - 48} r={8} fill="#fff" opacity={0.15} />
      </g>
    </>
  );
}

function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g className="drift" opacity={0.95}>
      <ellipse cx={x} cy={y} rx={60 * s} ry={22 * s} fill="#fff" />
      <circle cx={x - 20 * s} cy={y - 14 * s} r={24 * s} fill="#fff" />
      <circle cx={x + 18 * s} cy={y - 18 * s} r={20 * s} fill="#fff" />
    </g>
  );
}

/**
 * Kebun isometrik: pulau rumput, 12 petak, lumbung, sumur, papan nama,
 * pohon hias, awan (SPEC §9 butir 6).
 */
export function GardenScene({
  plants,
  name,
  selected,
  onSelect,
  overlay,
}: {
  plants: ScenePlant[];
  name: string;
  selected?: number | null;
  onSelect?: (plotIndex: number) => void;
  overlay?: ReactNode;
}) {
  const interactive = !!onSelect;
  const items: [number, ReactNode][] = [];
  for (let idx = 0; idx < kebunConfig.plotCount; idx++) {
    const [i, j] = plotCell(idx);
    const [x, y] = iso(i, j);
    const p = plants.find((pl) => pl.plotIndex === idx);
    const isSel = interactive && selected === idx;
    const label = `${k.kebun.petak(idx + 1)}: ${p ? `${p.label}, ${tahapTanaman[p.stage]}` : k.kebun.kosong}`;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onSelect?.(idx);
      }
    };
    items.push([
      i + j,
      <g
        key={`plot-${idx}`}
        className={interactive ? "plot" : undefined}
        {...(interactive
          ? {
              role: "button",
              tabIndex: 0,
              "aria-label": label,
              "aria-pressed": isSel,
              onClick: () => onSelect?.(idx),
              onKeyDown: handleKey,
            }
          : { "aria-label": label, role: "img" })}
      >
        <polygon
          points={`${x - TW * 0.82},${y} ${x},${y + TH * 0.82} ${x},${y + TH * 0.82 + 6} ${x - TW * 0.82},${y + 6}`}
          fill="#6b4423"
        />
        <polygon
          points={`${x},${y + TH * 0.82} ${x + TW * 0.82},${y} ${x + TW * 0.82},${y + 6} ${x},${y + TH * 0.82 + 6}`}
          fill="#5a381c"
        />
        <polygon
          className="soil"
          points={diamond(x, y, 0.82)}
          fill="#9c6a3d"
          stroke={isSel ? "#fff" : undefined}
          strokeWidth={isSel ? 3.5 : undefined}
          strokeDasharray={isSel ? "7 5" : undefined}
        />
        <path
          d={`M${x - 30} ${y - 6} l26 13 M${x - 14} ${y - 14} l26 13 M${x + 2} ${y - 22} l26 13`}
          stroke="rgba(0,0,0,.12)"
          strokeWidth={2}
        />
        {p ? (
          <Plant p={p} x={x} y={y + 4} delay={(idx * 0.37) % 3} />
        ) : isSel ? (
          <g className="bob">
            <circle cx={x} cy={y - 24} r={13} fill="#fff" />
            <path
              d={`M${x - 6} ${y - 24}h12M${x} ${y - 30}v12`}
              stroke="#2f7a1f"
              strokeWidth={3}
              strokeLinecap="round"
            />
          </g>
        ) : null}
      </g>,
    ]);
  }
  const [bx, by] = iso(0, 4);
  items.push([4.5, <Barn key="barn" x={bx} y={by + 8} />]);
  const [wx, wy] = iso(5, 1);
  items.push([6.1, <Well key="well" x={wx} y={wy} />]);
  const [sx, sy] = iso(4, 5);
  items.push([9.1, <Sign key="sign" x={sx} y={sy + 6} text={k.kebun.judul(name)} />]);
  const trees: [number, number, string][] = [
    [0, 0, "#4fa83a"],
    [5, 4, "#5fb046"],
    [0, 2, "#3f9a3a"],
    [5, 5, "#6cbb4e"],
    [2, 5, "#4fa83a"],
  ];
  trees.forEach(([i, j, c]) => {
    const [x, y] = iso(i, j);
    items.push([i + j + 0.05, <Tree key={`t${i}${j}`} x={x} y={y + 6} c={c} />]);
  });
  items.sort((a, b) => a[0] - b[0]);

  const left = OX - GRID * TW + TW; // 116
  const right = OX + GRID * TW - TW; // 884
  const midY = OY + (GRID - 1) * TH;
  const botY = OY + (2 * GRID - 1) * TH;

  return (
    <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-b from-[#a9dcfb] to-[#e6f5fd]">
      <svg viewBox="40 60 920 560" className="block h-auto w-full" role="group" aria-label={k.kebun.judul(name)}>
        <Cloud x={260} y={120} />
        <Cloud x={820} y={170} s={0.8} />
        <polygon points={`${left},${midY} ${OX},${botY} ${OX},${botY + 46} ${left},${midY + 46}`} fill="#9a6538" />
        <polygon points={`${OX},${botY} ${right},${midY} ${right},${midY + 46} ${OX},${botY + 46}`} fill="#7d4f2a" />
        <polygon points={`${left},${midY} ${OX},${botY} ${OX},${botY + 10} ${left},${midY + 10}`} fill="#6fb04a" />
        <polygon points={`${OX},${botY} ${right},${midY} ${right},${midY + 10} ${OX},${botY + 10}`} fill="#5e9a3e" />
        {Array.from({ length: GRID * GRID }, (_, n) => {
          const i = n % GRID;
          const j = Math.floor(n / GRID);
          const [x, y] = iso(i, j);
          return (
            <polygon
              key={n}
              points={diamond(x, y)}
              fill={(i + j) % 2 ? "#8fd063" : "#86c85a"}
              stroke="#7dbb52"
              strokeWidth={0.8}
            />
          );
        })}
        {items.map(([, node]) => node)}
      </svg>
      {overlay && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">{overlay}</div>
      )}
    </div>
  );
}
