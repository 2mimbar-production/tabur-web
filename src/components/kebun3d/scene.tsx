"use client";

/**
 * Kebun Tabur 3D low poly (SPEC §9.2): kamera ortografis isometrik, bisa diputar
 * horizontal dan di-zoom, tanpa geser. Semua model prosedural (lihat docs/aset.md).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Instance, Instances, OrbitControls, OrthographicCamera } from "@react-three/drei";
import { kebun } from "@/config/kebun";
import type { TreeView } from "@/features/kebun/service";
import { plotToCell } from "@/features/kebun/rules";

export type SceneProps = {
  name: string;
  cols: number;
  rows: number;
  trees: TreeView[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Pekerja tertidur (kebun lama tak dikunjungi). */
  asleep: boolean;
  /** Pemilik baru datang: pekerja bangun dengan animasi. */
  wake: boolean;
  /** Pohon yang baru tumbuh (animasi tumbuh). */
  growId: string | null;
  reduceMotion: boolean;
  interactive?: boolean;
};

const ISO_POLAR = 0.9553; // atan(√2): sudut isometrik, tetap

// ── Material & tekstur bersama ──────────────────────────
const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const key = color + JSON.stringify(o);
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, metalness: 0, ...o });
    matCache.set(key, m);
  }
  return m;
}

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function useHourglassTexture() {
  return useMemo(
    () =>
      canvasTexture(128, 128, (x) => {
        x.fillStyle = "#fff";
        x.beginPath();
        x.arc(64, 64, 54, 0, Math.PI * 2);
        x.fill();
        x.lineWidth = 10;
        x.strokeStyle = "#e0a52a";
        x.stroke();
        x.strokeStyle = "#8a5a00";
        x.lineWidth = 8;
        x.lineCap = "round";
        x.beginPath();
        x.moveTo(44, 36);
        x.lineTo(84, 36);
        x.moveTo(44, 92);
        x.lineTo(84, 92);
        x.moveTo(48, 38);
        x.lineTo(80, 90);
        x.moveTo(80, 38);
        x.lineTo(48, 90);
        x.stroke();
      }),
    [],
  );
}

function useZTexture() {
  return useMemo(
    () =>
      canvasTexture(128, 128, (x) => {
        x.fillStyle = "#2a6fae";
        x.font = "900 96px Archivo, Arial, sans-serif";
        x.textAlign = "center";
        x.textBaseline = "middle";
        x.fillText("Z", 64, 68);
      }),
    [],
  );
}

// ── Geometri lahan ──────────────────────────────────────
function useLayout(cols: number, rows: number) {
  const W = cols + 3;
  const D = rows + 4;
  const pos = (ix: number, iz: number) => new THREE.Vector3(ix - (W - 1) / 2, 0, iz - (D - 1) / 2);
  const plotPos = (k: number) => {
    const { col, row } = plotToCell(k, rows);
    return pos(1 + col, 1 + row);
  };
  return { W, D, pos, plotPos };
}

function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

function Land({ name, cols, rows }: { name: string; cols: number; rows: number }) {
  const { W, D, pos, plotPos } = useLayout(cols, rows);
  const tiles = useMemo(() => {
    const t: { p: THREE.Vector3; c: string }[] = [];
    for (let ix = 0; ix < W; ix++)
      for (let iz = 0; iz < D; iz++) t.push({ p: pos(ix, iz), c: (ix + iz) % 2 ? "#8fd063" : "#86c85a" });
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, D]);
  const plots = useMemo(() => Array.from({ length: cols * rows }, (_, k) => plotPos(k)), [cols, rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const rocks = useMemo(() => {
    const r = seeded(W * 7 + D);
    return Array.from({ length: 10 }, (_, k) => {
      const side = k % 4;
      const t = r();
      const x = side < 2 ? (t - 0.5) * W : side === 2 ? -W / 2 : W / 2;
      const z = side < 2 ? (side === 0 ? -D / 2 : D / 2) : (t - 0.5) * D;
      return { x, z, s: 0.18 + r() * 0.15 };
    });
  }, [W, D]);
  const signTex = useMemo(
    () =>
      canvasTexture(256, 96, (x) => {
        x.fillStyle = "#e2b77a";
        x.fillRect(0, 0, 256, 96);
        x.lineWidth = 10;
        x.strokeStyle = "#8b6038";
        x.strokeRect(5, 5, 246, 86);
        x.fillStyle = "#4a2f10";
        x.font = "800 34px Archivo, Arial, sans-serif";
        x.textAlign = "center";
        x.textBaseline = "middle";
        x.fillText(name.length > 14 ? name.slice(0, 13) + "…" : name, 128, 50);
      }),
    [name],
  );
  const hut = pos(1, D - 2);
  const pond = pos(W - 1, D - 2);
  const sign = pos(Math.floor(W / 2), D - 1);
  const bushes: [number, number, string][] = [
    [0, 0, "#4fa83a"],
    [W - 1, D - 1, "#5fb046"],
    [0, 2, "#3f9a3a"],
    [W - 1, 1, "#4fa83a"],
  ];
  const tileGeo = useMemo(() => new THREE.BoxGeometry(0.98, 0.3, 0.98), []);
  const plotGeo = useMemo(() => new THREE.BoxGeometry(0.84, 0.1, 0.84), []);

  return (
    <group>
      <mesh position={[0, -0.75, 0]} receiveShadow material={mat("#a86f3d")}>
        <boxGeometry args={[W, 0.9, D]} />
      </mesh>
      <mesh position={[0, -1.4, 0]} material={mat("#87562e")}>
        <boxGeometry args={[W - 0.4, 0.6, D - 0.4]} />
      </mesh>
      {/* Rumput & petak memakai instancing */}
      <Instances limit={tiles.length} geometry={tileGeo} material={mat("#ffffff")} receiveShadow>
        {tiles.map((t, i) => (
          <Instance key={i} position={[t.p.x, -0.15, t.p.z]} color={t.c} />
        ))}
      </Instances>
      <Instances limit={plots.length} geometry={plotGeo} material={mat("#9c6a3d")} receiveShadow>
        {plots.map((p, i) => (
          <Instance key={i} position={[p.x, 0.03, p.z]} />
        ))}
      </Instances>
      {rocks.map((r, i) => (
        <mesh key={i} position={[r.x, -0.25, r.z]} castShadow material={mat("#9aa3a8")}>
          <dodecahedronGeometry args={[r.s]} />
        </mesh>
      ))}
      {bushes.map(([ix, iz, c], i) => {
        const p = pos(ix, iz);
        return (
          <mesh key={i} position={[p.x, 0.2, p.z]} scale={[1, 0.8, 1]} castShadow material={mat(c)}>
            <icosahedronGeometry args={[0.28, 0]} />
          </mesh>
        );
      })}
      {/* Gubuk */}
      <group position={[hut.x, 0, hut.z]}>
        {[
          [-0.45, -0.35],
          [0.45, -0.35],
          [-0.45, 0.35],
          [0.45, 0.35],
        ].map(([x, z], i) => (
          <mesh key={i} position={[x!, 0.2, z!]} castShadow material={mat("#7a4e2a")}>
            <cylinderGeometry args={[0.05, 0.05, 0.4, 5]} />
          </mesh>
        ))}
        <mesh position={[0, 0.42, 0]} castShadow receiveShadow material={mat("#8b5e34")}>
          <boxGeometry args={[1.1, 0.07, 0.9]} />
        </mesh>
        <mesh position={[0, 0.68, 0]} castShadow receiveShadow material={mat("#d9b06c")}>
          <boxGeometry args={[0.9, 0.45, 0.7]} />
        </mesh>
        <mesh position={[0.1, 0.62, 0.36]} material={mat("#6b4423")}>
          <boxGeometry args={[0.2, 0.32, 0.02]} />
        </mesh>
        <mesh position={[0, 1.18, 0]} rotation={[0, Math.PI / 4, 0]} castShadow material={mat("#c99a4a")}>
          <coneGeometry args={[0.88, 0.55, 4]} />
        </mesh>
      </group>
      {/* Kolam */}
      <mesh position={[pond.x, 0.02, pond.z]} receiveShadow material={mat("#5bb4e6", { roughness: 0.3 })}>
        <cylinderGeometry args={[0.42, 0.42, 0.06, 10]} />
      </mesh>
      {[0, 1, 2, 3, 4].map((k) => (
        <mesh
          key={k}
          position={[pond.x + Math.cos(k * 1.3) * 0.46, 0.06, pond.z + Math.sin(k * 1.3) * 0.46]}
          material={mat("#b9c2c7")}
        >
          <dodecahedronGeometry args={[0.09]} />
        </mesh>
      ))}
      {/* Papan nama */}
      <mesh position={[sign.x, 0.25, sign.z]} castShadow material={mat("#7a4e2a")}>
        <boxGeometry args={[0.06, 0.5, 0.06]} />
      </mesh>
      <mesh position={[sign.x, 0.55, sign.z]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <planeGeometry args={[0.8, 0.3]} />
        <meshStandardMaterial map={signTex} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

// ── Pohon prosedural per bentuk ─────────────────────────
type V3 = [number, number, number];

function fruitMaterial(t: TreeView) {
  if (t.award === "perak") return mat(kebun.buah.perak, { metalness: 0.85, roughness: 0.28 });
  if (t.award === "emas")
    return mat(kebun.buah.emas, {
      metalness: 0.6,
      roughness: 0.3,
      emissive: new THREE.Color("#9a6a00"),
      emissiveIntensity: 0.55,
    });
  return mat(t.type.fruitColor, { roughness: 0.6 });
}

function lighten(hex: string, amt = 0.12) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amt);
  return "#" + c.getHexString();
}

function Fruits({ t, at, r }: { t: TreeView; at: V3[]; r: number }) {
  const geo = useMemo(() => new THREE.IcosahedronGeometry(r, 0), [r]);
  return (
    <Instances limit={at.length} geometry={geo} material={fruitMaterial(t)} castShadow>
      {at.map((p, i) => (
        <Instance key={i} position={p} />
      ))}
    </Instances>
  );
}

function TreeBody({ t }: { t: TreeView }) {
  const leaf = t.type.leafColor;
  const leaf2 = lighten(leaf);
  const wood = mat("#7a4e2a");
  switch (t.type.shape) {
    case "palm": {
      const top: V3 = [0.1, 1.02, 0];
      return (
        <>
          {[0, 1, 2, 3].map((s) => (
            <mesh
              key={s}
              position={[s * 0.03, 0.13 + s * 0.25, 0]}
              rotation={[0, 0, -0.08]}
              castShadow
              material={mat("#8b6038")}
            >
              <cylinderGeometry args={[0.07, 0.085, 0.27, 5]} />
            </mesh>
          ))}
          {Array.from({ length: 7 }, (_, k) => (
            <group key={k} position={top} rotation={[0, (k * Math.PI * 2) / 7, 0]}>
              <mesh position={[0.27, 0, 0]} rotation={[0, 0, -0.45]} castShadow material={mat(k % 2 ? leaf : leaf2)}>
                <boxGeometry args={[0.56, 0.03, 0.15]} />
              </mesh>
            </group>
          ))}
          <Fruits
            t={t}
            r={0.05}
            at={[
              [0.06, 0.93, 0.06],
              [0.14, 0.92, -0.04],
              [0.1, 0.88, 0.1],
              [0.02, 0.9, -0.06],
              [0.16, 0.87, 0.06],
            ]}
          />
        </>
      );
    }
    case "vine": {
      const w = mat("#8b6038");
      const grapes: V3[] = [];
      for (const cx of [-0.14, 0.17])
        for (const [x, y, z] of [
          [0, 0.7, 0],
          [-0.045, 0.7, 0.04],
          [0.045, 0.7, 0.04],
          [0, 0.63, 0.02],
          [-0.03, 0.57, 0.03],
          [0.02, 0.52, 0.02],
        ] as V3[])
          grapes.push([cx + x, y, z + 0.06]);
      return (
        <>
          <mesh position={[-0.32, 0.425, 0]} castShadow material={w}>
            <boxGeometry args={[0.06, 0.85, 0.06]} />
          </mesh>
          <mesh position={[0.32, 0.425, 0]} castShadow material={w}>
            <boxGeometry args={[0.06, 0.85, 0.06]} />
          </mesh>
          <mesh position={[0, 0.85, 0]} castShadow material={w}>
            <boxGeometry args={[0.8, 0.06, 0.06]} />
          </mesh>
          {[-0.3, -0.15, 0, 0.15, 0.3].map((x, i) => (
            <mesh key={i} position={[x, 0.9, i % 2 ? 0.05 : -0.05]} castShadow material={mat(i % 2 ? leaf : leaf2)}>
              <icosahedronGeometry args={[0.17, 0]} />
            </mesh>
          ))}
          <mesh position={[-0.32, 0.72, 0.04]} castShadow material={mat(leaf)}>
            <icosahedronGeometry args={[0.15, 0]} />
          </mesh>
          <mesh position={[0.32, 0.7, -0.04]} castShadow material={mat(leaf2)}>
            <icosahedronGeometry args={[0.15, 0]} />
          </mesh>
          <Fruits t={t} r={0.042} at={grapes} />
        </>
      );
    }
    case "ground": {
      const fm = fruitMaterial(t);
      return (
        <>
          {(
            [
              [0.25, 0],
              [0.08, 0.24],
              [-0.22, 0.12],
              [-0.18, -0.18],
              [0.14, -0.24],
            ] as [number, number][]
          ).map(([x, z], i) => (
            <mesh key={i} position={[x, 0.07, z]} scale={[1, 0.35, 1]} castShadow material={mat(i % 2 ? leaf : leaf2)}>
              <icosahedronGeometry args={[0.22, 0]} />
            </mesh>
          ))}
          {(
            [
              [-0.12, 0.14, 0.1, 0.18],
              [0.17, 0.12, -0.08, 0.15],
            ] as [number, number, number, number][]
          ).map(([x, y, z, r], i) => (
            <group key={i}>
              <mesh position={[x, y, z]} scale={[1, 0.75, 1]} castShadow material={fm}>
                <sphereGeometry args={[r, 7, 5]} />
              </mesh>
              <mesh position={[x, y + r * 0.75, z]} material={mat("#4f7a1f")}>
                <cylinderGeometry args={[0.02, 0.025, 0.08, 4]} />
              </mesh>
            </group>
          ))}
        </>
      );
    }
    default:
      return (
        <>
          <mesh position={[0, 0.275, 0]} castShadow material={wood}>
            <cylinderGeometry args={[0.07, 0.11, 0.55, 5]} />
          </mesh>
          <mesh position={[0, 0.8, 0]} castShadow material={mat(leaf2)}>
            <icosahedronGeometry args={[0.36, 0]} />
          </mesh>
          <mesh position={[0.21, 0.63, 0.1]} castShadow material={mat(leaf)}>
            <icosahedronGeometry args={[0.27, 0]} />
          </mesh>
          <mesh position={[-0.19, 0.65, -0.08]} castShadow material={mat(leaf)}>
            <icosahedronGeometry args={[0.27, 0]} />
          </mesh>
          <Fruits
            t={t}
            r={0.065}
            at={[
              [0.3, 0.72, 0.14],
              [-0.3, 0.66, 0.12],
              [0.1, 0.62, 0.33],
              [-0.06, 0.9, 0.3],
              [0.24, 0.92, -0.16],
              [-0.24, 0.82, -0.24],
            ]}
          />
        </>
      );
  }
}

function Tree({
  t,
  position,
  selected,
  grow,
  reduceMotion,
  onSelect,
  hourglass,
}: {
  t: TreeView;
  position: THREE.Vector3;
  selected: boolean;
  grow: boolean;
  reduceMotion: boolean;
  onSelect?: (id: string) => void;
  hourglass: THREE.Texture;
}) {
  const ref = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);
  const sparks = useRef<THREE.Group>(null);
  const phase = useMemo(() => (parseInt(t.id.replace(/\D/g, "").slice(0, 6) || "1", 10) % 600) / 100, [t.id]);
  const [startsSmall] = useState(grow && !reduceMotion);
  const growT = useRef(startsSmall ? 0 : 1);

  useFrame((state, dt) => {
    const g = ref.current;
    if (!g) return;
    const time = state.clock.elapsedTime;
    if (growT.current < 1) {
      growT.current = Math.min(1, growT.current + Math.min(dt, 0.05) * 1.2);
      const k = growT.current;
      g.scale.setScalar(Math.max(0.01, 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * 0.12));
    }
    if (!reduceMotion) g.rotation.z = Math.sin(time * 1.3 + phase) * 0.025;
    if (halo.current) {
      (halo.current.material as THREE.MeshBasicMaterial).opacity =
        0.16 + (reduceMotion ? 0 : Math.sin(time * 2) * 0.06);
    }
    if (sparks.current && !reduceMotion) {
      sparks.current.children.forEach((s, i) => {
        const a = time * 0.8 + i * 1.57;
        s.position.set(Math.cos(a) * 0.55, 0.8 + Math.sin(time * 1.5 + i) * 0.2, Math.sin(a) * 0.55);
        s.rotation.y = time * 2;
      });
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!onSelect || e.delta > 6) return;
    e.stopPropagation();
    onSelect(t.id);
  };

  return (
    <group position={[position.x, 0.08, position.z]}>
      {selected && (
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.36, 0.44, 24]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      )}
      <group
        ref={ref}
        scale={startsSmall ? 0.01 : 1}
        onClick={handleClick}
        onPointerOver={(e) => {
          if (!onSelect) return;
          e.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => (document.body.style.cursor = "")}
      >
        <TreeBody t={t} />
        {t.award === "emas" && (
          <>
            <mesh ref={halo} position={[0, 0.7, 0]}>
              <sphereGeometry args={[0.75, 12, 8]} />
              <meshBasicMaterial color="#ffe27a" transparent opacity={0.22} depthWrite={false} />
            </mesh>
            <pointLight color="#ffd54a" intensity={2.2} distance={2.6} position={[0, 0.9, 0]} />
            <group ref={sparks}>
              {[0, 1, 2, 3].map((i) => (
                <mesh key={i} position={[Math.cos(i * 1.57) * 0.55, 0.85, Math.sin(i * 1.57) * 0.55]}>
                  <octahedronGeometry args={[0.05]} />
                  <meshBasicMaterial color="#fff3b0" />
                </mesh>
              ))}
            </group>
          </>
        )}
        {t.reviewStatus === "menunggu" && (
          <sprite position={[0.25, 1.3, 0.25]} scale={[0.32, 0.32, 1]}>
            <spriteMaterial map={hourglass} depthTest={false} />
          </sprite>
        )}
      </group>
    </group>
  );
}

// ── Awan ────────────────────────────────────────────────
function Clouds({ reduceMotion }: { reduceMotion: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (reduceMotion || !ref.current) return;
    ref.current.children.forEach((c) => {
      c.position.x += Math.min(dt, 0.05) * 0.25;
      if (c.position.x > 14) c.position.x = -14;
    });
  });
  const white = mat("#ffffff", { roughness: 1 });
  return (
    <group ref={ref}>
      {[0, 1, 2, 3].map((k) => (
        <group key={k} position={[-10 + k * 6, 5 + (k % 2), -6 + k * 3]}>
          {(
            [
              [0, 0, 0, 0.6],
              [0.55, -0.05, 0.1, 0.45],
              [-0.5, -0.08, -0.05, 0.42],
            ] as [number, number, number, number][]
          ).map(([x, y, z, r], i) => (
            <mesh key={i} position={[x, y, z]} material={white}>
              <icosahedronGeometry args={[r, 0]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

// ── Pekerja kebun ───────────────────────────────────────
function Worker({
  targets,
  hut,
  asleep,
  wake,
  reduceMotion,
  zTex,
}: {
  targets: THREE.Vector3[];
  hut: THREE.Vector3;
  asleep: boolean;
  wake: boolean;
  reduceMotion: boolean;
  zTex: THREE.Texture;
}) {
  const body = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Mesh>(null);
  const legR = useRef<THREE.Mesh>(null);
  const can = useRef<THREE.Group>(null);
  const drops = useRef<THREE.Group>(null);
  const zs = useRef<THREE.Group>(null);
  const st = useRef<{ mode: "busy" | "sleep" | "waking"; target: THREE.Vector3; wait: number; wakeT: number }>({
    mode: asleep ? "sleep" : "busy",
    target: new THREE.Vector3(),
    wait: 0,
    wakeT: 0,
  });
  const sleepPos = useMemo(() => new THREE.Vector3(hut.x + 0.75, 0.1, hut.z + 0.35), [hut.x, hut.z]);

  const pick = () => {
    const list = targets.length ? targets : [new THREE.Vector3(0, 0, 0)];
    const p = list[Math.floor(Math.random() * list.length)]!;
    return new THREE.Vector3(p.x + 0.5, 0, p.z + 0.15);
  };

  useEffect(() => {
    const s = st.current;
    const b = body.current;
    if (!b) return;
    if (asleep) {
      s.mode = "sleep";
      b.position.copy(sleepPos);
      b.rotation.set(0, 0.4, Math.PI / 2);
      if (wake) {
        const id = setTimeout(() => {
          s.mode = "waking";
          s.wakeT = 0;
        }, 1400);
        return () => clearTimeout(id);
      }
    } else {
      s.mode = "busy";
      s.target = pick();
      b.position.copy(s.target).add(new THREE.Vector3(-1, 0, 0));
      b.rotation.set(0, 0, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asleep, wake, sleepPos]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = state.clock.elapsedTime;
    const s = st.current;
    const b = body.current;
    if (!b || !legL.current || !legR.current || !can.current || !drops.current || !zs.current) return;
    zs.current.visible = s.mode === "sleep";
    can.current.visible = s.mode !== "sleep";
    drops.current.visible = false;
    if (s.mode === "sleep") {
      zs.current.children.forEach((z, i) => {
        const k = (t * 0.5 + i * 0.5) % 1;
        z.position.set(b.position.x + 0.15 + k * 0.3, 0.55 + k * 0.6, b.position.z);
        ((z as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 1 - k;
      });
      return;
    }
    if (s.mode === "waking") {
      s.wakeT = Math.min(1, s.wakeT + dt * (reduceMotion ? 10 : 1.1));
      const k = s.wakeT;
      b.rotation.set(0, 0.4 * (1 - k), (Math.PI / 2) * (1 - k));
      b.position.y = 0.1 * (1 - k) + (reduceMotion ? 0 : Math.sin(k * Math.PI) * 0.25);
      if (k >= 1) {
        s.mode = "busy";
        s.target = pick();
        b.position.y = 0;
      }
      return;
    }
    const d = new THREE.Vector3().subVectors(s.target, b.position);
    d.y = 0;
    const dist = d.length();
    if (dist > 0.05) {
      d.normalize();
      b.position.addScaledVector(d, Math.min(dist, dt * 0.9));
      b.rotation.y = Math.atan2(d.x, d.z);
      b.position.y = reduceMotion ? 0 : Math.abs(Math.sin(t * 10)) * 0.03;
      legL.current.rotation.x = Math.sin(t * 10) * 0.5;
      legR.current.rotation.x = -Math.sin(t * 10) * 0.5;
      can.current.rotation.z = 0;
    } else {
      s.wait += dt;
      legL.current.rotation.x = legR.current.rotation.x = 0;
      can.current.rotation.z = -0.6;
      drops.current.visible = !reduceMotion;
      drops.current.children.forEach((dr, i) => {
        const k = (t * 1.6 + i * 0.33) % 1;
        dr.position.set(0.34, 0.3 - k * 0.3, 0.12);
      });
      if (s.wait > 1.6) {
        s.wait = 0;
        s.target = pick();
      }
    }
  });

  const skin = mat("#e2ad84");
  return (
    <>
      <group ref={body} scale={1.15}>
        <mesh ref={legL} position={[-0.05, 0.11, 0]} castShadow material={mat("#6b4a2b")}>
          <boxGeometry args={[0.07, 0.22, 0.08]} />
        </mesh>
        <mesh ref={legR} position={[0.05, 0.11, 0]} castShadow material={mat("#6b4a2b")}>
          <boxGeometry args={[0.07, 0.22, 0.08]} />
        </mesh>
        <mesh position={[0, 0.35, 0]} castShadow material={mat("#2f7a1f")}>
          <boxGeometry args={[0.22, 0.26, 0.15]} />
        </mesh>
        <mesh position={[-0.14, 0.36, 0]} castShadow material={skin}>
          <boxGeometry args={[0.06, 0.2, 0.06]} />
        </mesh>
        <mesh position={[0.14, 0.36, 0.04]} rotation={[-0.6, 0, 0]} castShadow material={skin}>
          <boxGeometry args={[0.06, 0.2, 0.06]} />
        </mesh>
        <mesh position={[0, 0.58, 0]} castShadow material={skin}>
          <icosahedronGeometry args={[0.1, 0]} />
        </mesh>
        {/* Caping */}
        <mesh position={[0, 0.69, 0]} castShadow material={mat("#e3b85c")}>
          <coneGeometry args={[0.21, 0.11, 8]} />
        </mesh>
        <group ref={can} position={[0.2, 0.3, 0.12]}>
          <mesh castShadow material={mat("#3c95e0", { roughness: 0.4 })}>
            <boxGeometry args={[0.11, 0.09, 0.07]} />
          </mesh>
          <mesh position={[0.08, 0.03, 0]} rotation={[0, 0, -1]} material={mat("#3c95e0")}>
            <cylinderGeometry args={[0.012, 0.012, 0.14, 5]} />
          </mesh>
        </group>
        <group ref={drops}>
          {[0, 1, 2].map((i) => (
            <mesh key={i} material={mat("#7cc4f2", { roughness: 0.2 })}>
              <sphereGeometry args={[0.018, 5, 4]} />
            </mesh>
          ))}
        </group>
      </group>
      <group ref={zs}>
        {[0, 1].map((i) => (
          <sprite key={i} scale={[0.22, 0.22, 1]}>
            <spriteMaterial map={zTex} transparent depthTest={false} />
          </sprite>
        ))}
      </group>
    </>
  );
}

// ── Kamera ortografis yang menyesuaikan ukuran lahan ────
function FitCamera({ W, D }: { W: number; D: number }) {
  const { size } = useThree();
  const span = (W + D) * 0.72 + 1.2;
  const portrait = size.height > size.width;
  const zoom = Math.min(size.width / (span * (portrait ? 0.82 : 1.05)), size.height / (span * 0.72));
  return (
    <>
      <OrthographicCamera makeDefault position={[14, 14, 14]} zoom={zoom} near={0.1} far={200} />
      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        minPolarAngle={ISO_POLAR}
        maxPolarAngle={ISO_POLAR}
        minZoom={zoom * kebun.kamera.zoomMin}
        maxZoom={zoom * kebun.kamera.zoomMax}
        target={[0, 0, 0]}
      />
    </>
  );
}

function SceneContent(p: SceneProps) {
  const { W, D, pos, plotPos } = useLayout(p.cols, p.rows);
  const hourglass = useHourglassTexture();
  const zTex = useZTexture();
  const targets = useMemo(() => p.trees.map((t) => plotPos(t.plotIndex)), [p.trees, p.cols, p.rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const hut = pos(1, D - 2);
  return (
    <>
      <color attach="background" args={["#cfe9f7"]} />
      <FitCamera W={W} D={D} />
      <hemisphereLight args={["#ffffff", "#7fa86a", 2.1]} />
      <directionalLight
        position={[9, 15, 5]}
        intensity={2.3}
        color="#fff2dc"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-camera-near={1}
        shadow-camera-far={50}
        shadow-bias={-0.0006}
      />
      <Land name={p.name} cols={p.cols} rows={p.rows} />
      {p.trees.map((t) => (
        <Tree
          key={t.id}
          t={t}
          position={plotPos(t.plotIndex)}
          selected={p.selectedId === t.id}
          grow={p.growId === t.id}
          reduceMotion={p.reduceMotion}
          onSelect={p.interactive === false ? undefined : (id) => p.onSelect(id)}
          hourglass={hourglass}
        />
      ))}
      <Clouds reduceMotion={p.reduceMotion} />
      <Worker targets={targets} hut={hut} asleep={p.asleep} wake={p.wake} reduceMotion={p.reduceMotion} zTex={zTex} />
    </>
  );
}

export default function GardenCanvas(p: SceneProps) {
  const [ready, setReady] = useState(false);
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      flat
      gl={{ antialias: true }}
      onCreated={() => setReady(true)}
      onPointerMissed={() => p.onSelect(null)}
      style={{ touchAction: "none", opacity: ready ? 1 : 0, transition: "opacity .3s" }}
    >
      <SceneContent {...p} />
    </Canvas>
  );
}
