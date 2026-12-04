"use client";
/* eslint-disable react-hooks/immutability -- objek three.js (kamera, tekstur) memang dimutasi per frame, di luar state React */

/**
 * Diorama pulau low poly di atas meja: hamparan rumput berpetak dengan rumput halus,
 * dinding balok batu, rumput menjuntai di tepi, saung beratap jerami, kolam dengan air
 * terjun, pagar dan kayu bertekstur serat, papan nama, semak, batu, bunga, jamur,
 * kayu bakar, ember, dan kupu-kupu. Semua prosedural dan berbenih (bentuknya sama setiap kali dimuat).
 */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { plotToCell } from "@/features/kebun/rules";
import { kebun } from "@/config/kebun";
import { canvasTexture, mat, seeded, shade, teksturJerami, woodMat } from "./bahan";

// ── Tata letak ──────────────────────────────────────────
/**
 * Petak tanam berada di tengah. Dua kolom kiri untuk saung, dua kolom kanan untuk kolam
 * dan air terjun, satu baris belakang untuk pagar dan semak, dua baris depan untuk papan
 * nama dan jalan pekerja.
 */
export function layout(cols: number, rows: number) {
  const W = cols + 4;
  const D = rows + 3;
  const pos = (ix: number, iz: number) => new THREE.Vector3(ix - (W - 1) / 2, 0, iz - (D - 1) / 2);
  const plotPos = (k: number) => {
    const { col, row } = plotToCell(k, rows);
    return pos(2 + col, 1 + row);
  };
  return {
    W,
    D,
    pos,
    plotPos,
    saung: pos(0.5, 1.2),
    kolam: pos(W - 1.6, D - 1.6),
    papan: pos(1, D - 1),
  };
}
export type Layout = ReturnType<typeof layout>;

export const TEBING = 1.35; // tinggi dinding batu dari meja sampai rumput

// ── Dinding batu: balok-balok bersegi tak beraturan, seperti diorama di atas meja ──
const BATU = ["#8f877b", "#9e968a", "#80796f", "#a8a194", "#776f66"];
function dindingBatu(W: number, D: number) {
  const r = seeded(W * 131 + D * 17);
  const blocks: Inst[] = [];
  const side = (
    len: number,
    place: (t: number, w: number, out: number) => [number, number, number, number, number],
  ) => {
    for (let t = -len / 2; t < len / 2 - 0.05;) {
      const w = Math.min(0.28 + r() * 0.42, len / 2 - t);
      // Tumpukan balok dari bawah rumput sampai meja.
      let y = -0.2;
      let first = true;
      while (y > -TEBING + 0.02) {
        const h = Math.min(first ? 0.18 + r() * 0.22 : 0.22 + r() * 0.55, y + TEBING);
        const out = first ? 0.02 : r() < 0.3 ? -0.04 : r() * 0.13;
        const [x, z, sx, sz, ry] = place(t + w / 2, w * (0.94 + r() * 0.08), out);
        const c = first
          ? shade("#8c6b4c", (r() - 0.5) * 0.06)
          : shade(BATU[Math.floor(r() * BATU.length)]!, (r() - 0.5) * 0.04);
        blocks.push({ p: [x, y - h / 2, z], s: [sx, h, sz], r: [0, ry + (r() - 0.5) * 0.08, 0], c });
        y -= h;
        first = false;
      }
      t += w;
    }
  };
  const dep = 0.34;
  side(W, (c, w, o) => [c, D / 2 - dep / 2 + o, w, dep, 0]);
  side(W, (c, w, o) => [c, -D / 2 + dep / 2 - o, w, dep, 0]);
  side(D, (c, w, o) => [W / 2 - dep / 2 + o, c, dep, w, 0]);
  side(D, (c, w, o) => [-W / 2 + dep / 2 - o, c, dep, w, 0]);
  // Bongkah besar di kaki dinding (dekat meja), sesekali.
  for (let i = 0; i < Math.round((W + D) * 0.8); i++) {
    const sd = i % 4;
    const t = r() - 0.5;
    const s = 0.18 + r() * 0.22;
    const x = sd < 2 ? t * (W - 0.4) : sd === 2 ? -W / 2 - 0.08 : W / 2 + 0.08;
    const z = sd < 2 ? (sd === 0 ? -D / 2 - 0.08 : D / 2 + 0.08) : t * (D - 0.4);
    blocks.push({
      p: [x, -TEBING + s * 0.45, z],
      s: [s * 1.4, s, s * 1.1],
      r: [0, r() * 3, 0],
      c: shade(BATU[i % BATU.length]!, -0.04),
    });
  }
  return blocks;
}

// ── Instanced mesh sederhana ────────────────────────────
type Inst = { p: [number, number, number]; s?: [number, number, number]; r?: [number, number, number]; c?: string };

function Instanced({
  geo,
  material,
  items,
  cast = true,
  receive = true,
}: {
  geo: THREE.BufferGeometry;
  material: THREE.Material;
  items: Inst[];
  cast?: boolean;
  receive?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    items.forEach((it, i) => {
      o.position.set(...it.p);
      o.scale.set(...(it.s ?? [1, 1, 1]));
      o.rotation.set(...(it.r ?? [0, 0, 0]));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      if (it.c) m.setColorAt(i, c.set(it.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  return (
    <instancedMesh
      ref={ref}
      args={[geo, material, items.length]}
      castShadow={cast}
      receiveShadow={receive}
      frustumCulled={false}
    />
  );
}

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  ico: new THREE.IcosahedronGeometry(1, 0),
  dodeca: new THREE.DodecahedronGeometry(1, 0),
  cone5: new THREE.ConeGeometry(1, 1, 5),
};

// ── Bagian-bagian pulau ─────────────────────────────────
/** Rumbai jerami yang menjuntai di tepi atap (persegi, setengah sisi `half`). */
function rumbai(half: number, y: number, seed: number): Inst[] {
  const r = seeded(seed);
  const out: Inst[] = [];
  const edge = (fx: (t: number) => [number, number], ry: number) => {
    for (let t = -half; t < half; t += 0.035 + r() * 0.03) {
      const [x, z] = fx(t);
      const h = 0.07 + r() * 0.09;
      out.push({
        p: [x, y - h / 2 + 0.02, z],
        s: [0.045 + r() * 0.03, h, 0.02],
        r: [(r() - 0.5) * 0.25, ry, (r() - 0.5) * 0.25],
        c: ["#e7bf6c", "#d3a24f", "#c18c3e", "#f0d088"][Math.floor(r() * 4)],
      });
    }
  };
  edge((t) => [t, half], 0);
  edge((t) => [t, -half], 0);
  edge((t) => [half, t], Math.PI / 2);
  edge((t) => [-half, t], Math.PI / 2);
  return out;
}

/** Atap jerami tiga lapis, tiap lapis berumbai. */
const LAPIS_ATAP = [
  { y: 1.34, r: 1.24, h: 0.34 },
  { y: 1.58, r: 0.92, h: 0.46 },
  { y: 1.86, r: 0.56, h: 0.42 },
];

function Saung({ at }: { at: THREE.Vector3 }) {
  const wood = woodMat("#8b5a31");
  const woodH = woodMat("#8b5a31", "h");
  const atap = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      map: teksturJerami(),
      color: "#ffffff",
      flatShading: true,
      roughness: 1,
      side: THREE.DoubleSide,
    });
    return m;
  }, []);
  const lapis = LAPIS_ATAP;
  const fringe = useMemo(() => lapis.flatMap((l, i) => rumbai(l.r * 0.707, l.y - l.h / 2, 31 + i)), [lapis]);
  const posts: [number, number][] = [
    [-0.62, -0.5],
    [0.62, -0.5],
    [-0.62, 0.5],
    [0.62, 0.5],
  ];
  return (
    <group position={[at.x, 0, at.z]} rotation={[0, 0.06, 0]}>
      {posts.map(([x, z], i) => (
        <mesh key={i} position={[x, 0.62, z]} castShadow material={wood}>
          <cylinderGeometry args={[0.05, 0.06, 1.24, 6]} />
        </mesh>
      ))}
      {/* Lantai panggung */}
      <mesh position={[0, 0.32, 0]} castShadow receiveShadow material={woodH}>
        <boxGeometry args={[1.45, 0.08, 1.2]} />
      </mesh>
      {[-0.42, -0.14, 0.14, 0.42].map((z, i) => (
        <mesh key={i} position={[0, 0.365, z]} receiveShadow material={woodMat(i % 2 ? "#b37b45" : "#a7713f", "h")}>
          <boxGeometry args={[1.42, 0.02, 0.26]} />
        </mesh>
      ))}
      {/* Tangga */}
      <mesh position={[0, 0.14, 0.72]} castShadow material={woodH}>
        <boxGeometry args={[0.45, 0.06, 0.2]} />
      </mesh>
      {/* Pagar belakang dan balok atas */}
      <mesh position={[0, 0.6, -0.5]} castShadow material={woodH}>
        <boxGeometry args={[1.3, 0.06, 0.06]} />
      </mesh>
      {[-0.5, 0.5].map((z) => (
        <mesh key={z} position={[0, 1.2, z]} castShadow material={woodH}>
          <boxGeometry args={[1.36, 0.07, 0.07]} />
        </mesh>
      ))}
      {/* Atap jerami */}
      {lapis.map((l, i) => (
        <mesh key={i} position={[0, l.y, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow material={atap}>
          <coneGeometry args={[l.r, l.h, 4, 1, i < 2]} />
        </mesh>
      ))}
      <Instanced geo={G.box} material={mat("#ffffff")} items={fringe} cast={false} />
      {/* Ikatan jerami di puncak */}
      <mesh position={[0, 2.1, 0]} castShadow material={mat("#c18c3e")}>
        <coneGeometry args={[0.07, 0.14, 5]} />
      </mesh>
      <mesh position={[0, 2.03, 0]} material={mat("#7a4c22")}>
        <cylinderGeometry args={[0.075, 0.075, 0.03, 6]} />
      </mesh>
      {/* Tikar */}
      <mesh position={[0.15, 0.385, 0.05]} receiveShadow material={mat("#c9b27a")}>
        <boxGeometry args={[0.7, 0.01, 0.5]} />
      </mesh>
    </group>
  );
}

/** Tumpukan kayu bakar (3-2-1 batang). */
function KayuBakar({ at }: { at: [number, number, number] }) {
  const logs: [number, number][] = [
    [-0.13, 0.06],
    [0, 0.06],
    [0.13, 0.06],
    [-0.065, 0.17],
    [0.065, 0.17],
    [0, 0.28],
  ];
  return (
    <group position={at} rotation={[0, 0.2, 0]}>
      {logs.map(([x, y], i) => (
        <mesh
          key={i}
          position={[x, y, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
          material={woodMat(i % 2 ? "#8f6038" : "#a06f42")}
        >
          <cylinderGeometry args={[0.06, 0.06, 0.42, 6]} />
        </mesh>
      ))}
    </group>
  );
}

/** Ember kayu berisi air. */
function Ember({ at }: { at: [number, number, number] }) {
  return (
    <group position={at}>
      <mesh position={[0, 0.08, 0]} castShadow material={woodMat("#9a6a3c")}>
        <cylinderGeometry args={[0.1, 0.08, 0.16, 8]} />
      </mesh>
      {[0.04, 0.12].map((y) => (
        <mesh key={y} position={[0, y, 0]} material={mat("#4a4038", { roughness: 0.5 })}>
          <cylinderGeometry args={[0.1 - (0.12 - y) * 0.12, 0.1 - (0.12 - y) * 0.12, 0.018, 8]} />
        </mesh>
      ))}
      <mesh position={[0, 0.15, 0]} material={mat("#5cc0e8", { roughness: 0.25 })}>
        <cylinderGeometry args={[0.088, 0.088, 0.01, 8]} />
      </mesh>
    </group>
  );
}

/** Kupu-kupu kecil terbang berkeliling di atas rumput. */
function KupuKupu({
  center,
  color,
  seed,
  reduceMotion,
}: {
  center: [number, number, number];
  color: string;
  seed: number;
  reduceMotion: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  const kiri = useRef<THREE.Mesh>(null);
  const kanan = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (reduceMotion || !g) return;
    const t = clock.elapsedTime * 0.45 + seed;
    const x = center[0] + Math.sin(t) * 1.1 + Math.sin(t * 2.3) * 0.25;
    const z = center[2] + Math.sin(t * 0.8 + 1) * 0.9;
    const y = center[1] + 0.35 + Math.sin(t * 5) * 0.08;
    const dx = x - g.position.x;
    const dz = z - g.position.z;
    if (dx || dz) g.rotation.y = Math.atan2(dx, dz);
    g.position.set(x, y, z);
    const f = Math.sin(clock.elapsedTime * 22 + seed) * 0.9;
    if (kiri.current) kiri.current.rotation.z = 0.2 + f;
    if (kanan.current) kanan.current.rotation.z = -0.2 - f;
  });
  const sayap = mat(color, { side: THREE.DoubleSide });
  return (
    <group ref={ref} position={[center[0], center[1] + 0.3, center[2]]} scale={0.9}>
      <mesh material={mat("#3a2a1a")}>
        <boxGeometry args={[0.012, 0.012, 0.06]} />
      </mesh>
      <group ref={kiri}>
        <mesh position={[0.03, 0, 0]} material={sayap}>
          <boxGeometry args={[0.055, 0.004, 0.05]} />
        </mesh>
      </group>
      <group ref={kanan}>
        <mesh position={[-0.03, 0, 0]} material={sayap}>
          <boxGeometry args={[0.055, 0.004, 0.05]} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Rumput halus serimbun karpet: puluhan ribu helai segitiga tipis (instancing), pangkal
 * gelap dan ujung terang, bergoyang pelan lewat shader. Normal helai menghadap ke atas
 * supaya diterangi seperti permukaan rumput (halus, tidak berbintik).
 * Kepadatan di `kebun.tampilan.rumputPerPetak`.
 */
const HELAI = (() => {
  const g = new THREE.BufferGeometry();
  // Helai dua ruas (sedikit melengkung): lebar 1 di pangkal, runcing di ujung.
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.28, 0.55, 0.06, 0.28, 0.55, 0.06, 0, 1, 0.16], 3),
  );
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(
      [0.55, 0.6, 0.5, 0.55, 0.6, 0.5, 0.82, 0.86, 0.78, 0.82, 0.86, 0.78, 1.08, 1.1, 0.95],
      3,
    ),
  );
  g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  return g;
})();
function RumputHalus({ items, reduceMotion }: { items: Inst[]; reduceMotion: boolean }) {
  const { material, waktu } = useMemo(() => {
    const waktu = { value: 0 };
    const m = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      vertexColors: true,
      roughness: 1,
      side: THREE.DoubleSide,
    });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = waktu;
      // Kedua sisi helai memakai normal ke atas (tanpa dibalik), jadi tidak ada helai gelap.
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\n  normal = normalize( vNormal );",
      );
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime;").replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
          #ifdef USE_INSTANCING
            float fase = instanceMatrix[3].x * 2.3 + instanceMatrix[3].z * 1.7;
          #else
            float fase = 0.0;
          #endif
          float k = position.y * position.y;
          transformed.x += sin(uTime * 1.6 + fase) * 1.2 * k;
          transformed.z += cos(uTime * 1.2 + fase) * 0.1 * k;`,
      );
    };
    m.customProgramCacheKey = () => "rumput-halus";
    return { material: m, waktu };
  }, []);
  useFrame(({ clock }) => {
    if (!reduceMotion) waktu.value = clock.elapsedTime;
  });
  return <Instanced geo={HELAI} material={material} items={items} cast={false} />;
}

/** Jamur kecil bertopi merah di dekat tepi. */
function jamur(r: () => number, x: number, z: number): { tangkai: Inst[]; topi: Inst[]; titik: Inst[] } {
  const tangkai: Inst[] = [];
  const topi: Inst[] = [];
  const titik: Inst[] = [];
  for (let i = 0; i < 3; i++) {
    const s = 0.5 + r() * 0.6;
    const px = x + (r() - 0.5) * 0.2;
    const pz = z + (r() - 0.5) * 0.2;
    tangkai.push({ p: [px, 0.04 * s, pz], s: [0.025 * s, 0.08 * s, 0.025 * s], c: "#f1e8d4" });
    topi.push({
      p: [px, 0.09 * s, pz],
      s: [0.06 * s, 0.05 * s, 0.06 * s],
      r: [0, r() * 3, 0],
      c: i ? "#d8452f" : "#c23a28",
    });
    titik.push({ p: [px + 0.02 * s, 0.11 * s, pz + 0.01 * s], s: [0.012 * s, 0.006 * s, 0.012 * s], c: "#ffffff" });
  }
  return { tangkai, topi, titik };
}

function Kolam({ at, reduceMotion, W }: { at: THREE.Vector3; reduceMotion: boolean; W: number }) {
  const r = useMemo(() => seeded(77), []);
  const stones = useMemo(
    () =>
      Array.from({ length: 11 }, (_, k): Inst => {
        const a = (k / 11) * Math.PI * 2;
        const s = 0.1 + r() * 0.06;
        return {
          p: [Math.cos(a) * 0.6, 0.05, Math.sin(a) * 0.5],
          s: [s * 1.2, s, s],
          r: [r(), r() * 3, 0],
          c: shade("#b8bcb4", (r() - 0.5) * 0.12),
        };
      }),
    [r],
  );
  const water = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (reduceMotion || !water.current) return;
    water.current.position.y = 0.035 + Math.sin(clock.elapsedTime * 1.6) * 0.006;
  });
  // Aliran dari kolam ke tepi kanan pulau.
  const edgeX = W / 2 - at.x;
  return (
    <group position={[at.x, 0, at.z]}>
      <mesh position={[0, 0.005, 0]} receiveShadow material={mat("#3f7f9a")}>
        <cylinderGeometry args={[0.6, 0.55, 0.05, 9]} />
      </mesh>
      <mesh ref={water} position={[0, 0.035, 0]} receiveShadow material={mat("#5cc0e8", { roughness: 0.25 })}>
        <cylinderGeometry args={[0.56, 0.56, 0.02, 9]} />
      </mesh>
      {[
        [0.18, 0.1, "#5daa3a"],
        [-0.22, -0.12, "#6cb846"],
      ].map(([x, z, c], i) => (
        <mesh key={i} position={[x as number, 0.05, z as number]} material={mat(c as string)}>
          <cylinderGeometry args={[0.09, 0.09, 0.01, 6]} />
        </mesh>
      ))}
      <mesh position={[0.18, 0.07, 0.1]} material={mat("#ffd6e4")}>
        <octahedronGeometry args={[0.035]} />
      </mesh>
      <Instanced geo={G.dodeca} material={mat("#ffffff")} items={stones} />
      {/* Kanal ke tepi */}
      <mesh position={[(edgeX + 0.5) / 2, 0.03, 0]} receiveShadow material={mat("#5cc0e8", { roughness: 0.25 })}>
        <boxGeometry args={[edgeX - 0.5, 0.02, 0.26]} />
      </mesh>
    </group>
  );
}

function AirTerjun({ x, z, reduceMotion }: { x: number; z: number; reduceMotion: boolean }) {
  const tex = useMemo(() => {
    const t = canvasTexture(64, 256, (c) => {
      const g = c.createLinearGradient(0, 0, 64, 0);
      g.addColorStop(0, "#7fd0f2");
      g.addColorStop(0.5, "#b9e8fb");
      g.addColorStop(1, "#7fd0f2");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 256);
      c.fillStyle = "rgba(255,255,255,.75)";
      const r = seeded(9);
      for (let i = 0; i < 26; i++) c.fillRect(Math.floor(r() * 60), Math.floor(r() * 256), 3, 18 + r() * 40);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 2);
    return t;
  }, []);
  const alpha = useMemo(
    () =>
      canvasTexture(4, 128, (c) => {
        const g = c.createLinearGradient(0, 0, 0, 128);
        g.addColorStop(0, "#fff");
        g.addColorStop(0.65, "#bbb");
        g.addColorStop(1, "#000");
        c.fillStyle = g;
        c.fillRect(0, 0, 4, 128);
      }),
    [],
  );
  const mist = useRef<THREE.Group>(null);
  useFrame(({ clock }, dt) => {
    if (reduceMotion) return;
    tex.offset.y += Math.min(dt, 0.05) * 1.4;
    mist.current?.children.forEach((m, i) => {
      const k = (clock.elapsedTime * 0.7 + i * 0.25) % 1;
      m.position.set(0.12 + k * 0.25, -0.05 + k * 0.12, (i % 2 ? 1 : -1) * k * 0.18);
      m.scale.setScalar(0.06 * (1 - k) + 0.02);
    });
  });
  const H = TEBING - 0.02;
  return (
    <group position={[x, 0, z]}>
      {/* Bibir air di tepi */}
      <mesh position={[0.02, 0.01, 0]} rotation={[0, 0, -0.6]} material={mat("#8fd8f6", { roughness: 0.2 })}>
        <boxGeometry args={[0.16, 0.03, 0.3]} />
      </mesh>
      <mesh position={[0.17, -H / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.32, H]} />
        <meshStandardMaterial
          map={tex}
          alphaMap={alpha}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
          roughness={0.3}
          emissive="#5fb6dd"
          emissiveIntensity={0.25}
        />
      </mesh>
      {/* Kolam kecil di kaki dinding, di atas meja */}
      <mesh position={[0.45, -TEBING + 0.02, 0]} receiveShadow material={mat("#5fb3d6", { roughness: 0.2 })}>
        <cylinderGeometry args={[0.5, 0.55, 0.04, 9]} />
      </mesh>
      <group ref={mist} position={[0, -TEBING + 0.05, 0]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} material={mat("#ffffff", { transparent: true, opacity: 0.85 })}>
            <icosahedronGeometry args={[1, 0]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function PapanNama({ at, name }: { at: THREE.Vector3; name: string }) {
  const tex = useMemo(
    () =>
      canvasTexture(320, 112, (x) => {
        x.fillStyle = "#c98f53";
        x.fillRect(0, 0, 320, 112);
        x.fillStyle = "#b57c44";
        for (let i = 0; i < 4; i++) x.fillRect(0, 10 + i * 26, 320, 3);
        x.lineWidth = 10;
        x.strokeStyle = "#7b4f2a";
        x.strokeRect(5, 5, 310, 102);
        x.fillStyle = "#3d2510";
        x.font = "800 38px Archivo, Arial, sans-serif";
        x.textAlign = "center";
        x.textBaseline = "middle";
        x.fillText(name.length > 15 ? name.slice(0, 14) + "…" : name, 160, 58);
      }),
    [name],
  );
  return (
    <group position={[at.x, 0, at.z]} rotation={[0, Math.PI / 4, 0]}>
      <mesh position={[0, 0.3, 0]} castShadow material={woodMat("#7b4f2a")}>
        <boxGeometry args={[0.07, 0.6, 0.07]} />
      </mesh>
      <mesh position={[0, 0.62, 0]} castShadow>
        <boxGeometry args={[0.86, 0.3, 0.05]} />
        <meshStandardMaterial attach="material-0" color="#a46b3a" flatShading />
        <meshStandardMaterial attach="material-1" color="#a46b3a" flatShading />
        <meshStandardMaterial attach="material-2" color="#a46b3a" flatShading />
        <meshStandardMaterial attach="material-3" color="#a46b3a" flatShading />
        <meshStandardMaterial attach="material-4" map={tex} roughness={0.9} />
        <meshStandardMaterial attach="material-5" color="#a46b3a" flatShading />
      </mesh>
    </group>
  );
}

/** Pohon hias besar (bukan karya): gerombol daun low poly seperti acuan. */
export function PohonHias({
  at,
  scale = 1,
  seed = 1,
  reduceMotion,
}: {
  at: [number, number, number];
  scale?: number;
  seed?: number;
  reduceMotion: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  const blobs = useMemo(() => {
    const r = seeded(seed * 97);
    const base = ["#4f9a33", "#5fae3c", "#6fbe45"];
    return [
      { p: [0, 1.35, 0], s: 0.62 },
      { p: [0.42, 1.12, 0.12], s: 0.44 },
      { p: [-0.4, 1.1, -0.1], s: 0.46 },
      { p: [0.05, 1.05, 0.42], s: 0.4 },
      { p: [-0.1, 1.7, 0.05], s: 0.38 },
    ].map((b, i) => ({ ...b, c: base[i % 3]!, rot: r() * 3 }));
  }, [seed]);
  useFrame(({ clock }) => {
    if (reduceMotion || !ref.current) return;
    ref.current.rotation.z = Math.sin(clock.elapsedTime * 0.9 + seed) * 0.02;
  });
  return (
    <group position={at} scale={scale}>
      <mesh position={[0, 0.45, 0]} castShadow material={woodMat("#7b4f2a")}>
        <cylinderGeometry args={[0.09, 0.15, 0.9, 6]} />
      </mesh>
      <mesh position={[0.12, 0.75, 0]} rotation={[0, 0, -0.8]} castShadow material={woodMat("#7b4f2a")}>
        <cylinderGeometry args={[0.04, 0.06, 0.4, 5]} />
      </mesh>
      <group ref={ref}>
        {blobs.map((b, i) => (
          <mesh
            key={i}
            position={b.p as [number, number, number]}
            rotation={[b.rot, b.rot * 0.7, 0]}
            scale={b.s}
            castShadow
            receiveShadow
            material={mat(b.c)}
            geometry={G.ico}
          />
        ))}
      </group>
    </group>
  );
}

/** Cemara hias bertingkat (tiga nada: hijau tua, hijau, hijau kekuningan). */
const NADA_CEMARA = [
  ["#3f6b35", "#4c7d3c"],
  ["#5a8a38", "#6b9a3e"],
  ["#88ad3c", "#9cbf48"],
];
function CemaraHias({ at, scale, nada }: { at: [number, number, number]; scale: number; nada: number }) {
  const [a, b] = NADA_CEMARA[nada]!;
  return (
    <group position={at} scale={scale}>
      <mesh position={[0, 0.12, 0]} castShadow material={woodMat("#6b4a2e")}>
        <cylinderGeometry args={[0.04, 0.06, 0.24, 5]} />
      </mesh>
      {[
        [0.34, 0.34, 0.5],
        [0.6, 0.27, 0.42],
        [0.84, 0.2, 0.34],
        [1.04, 0.12, 0.24],
      ].map(([y, r, h], i) => (
        <mesh
          key={i}
          position={[0, y, 0]}
          rotation={[0, i * 0.6, 0]}
          castShadow
          receiveShadow
          material={mat(i % 2 ? b! : a!)}
        >
          <coneGeometry args={[r, h, 7]} />
        </mesh>
      ))}
    </group>
  );
}

// ── Pulau ───────────────────────────────────────────────
export function Pulau({ L, name, reduceMotion }: { L: Layout; name: string; reduceMotion: boolean }) {
  const { W, D, pos } = L;
  const batu = useMemo(() => dindingBatu(W, D), [W, D]);

  // Petak rumput: dua nada hijau dengan sedikit variasi, seperti acuan.
  const tiles = useMemo(() => {
    const r = seeded(W * 3 + D);
    const out: Inst[] = [];
    for (let ix = 0; ix < W; ix++)
      for (let iz = 0; iz < D; iz++) {
        const p = pos(ix, iz);
        const base = (ix + iz) % 2 ? "#aac84a" : "#9fbf43";
        // Variasi halus per petak + sesekali petak lebih kuning/lebih tua, seperti acuan.
        const k = r();
        const tone =
          k < 0.12 ? shade(base, 0.05, 0.05) : k > 0.9 ? shade(base, -0.06) : shade(base, (r() - 0.5) * 0.05);
        out.push({ p: [p.x, -0.07, p.z], s: [0.985, 0.14, 0.985], c: tone });
      }
    return out;
  }, [W, D, pos]);

  // Petak tanam: tanah gembur dengan alur.
  const plots = useMemo(() => {
    const out: Inst[] = [];
    const ridges: Inst[] = [];
    const n = (L.W - 4) * (L.D - 3);
    for (let k = 0; k < n; k++) {
      const p = L.plotPos(k);
      out.push({ p: [p.x, 0.02, p.z], s: [0.86, 0.1, 0.86] });
      for (const dz of [-0.24, 0, 0.24]) ridges.push({ p: [p.x, 0.08, p.z + dz], s: [0.74, 0.05, 0.1] });
    }
    return { out, ridges };
  }, [L]);

  // Rumput menjuntai di tepi: campuran kotak pendek dan ujung runcing, tidak berjarak sama.
  const drips = useMemo(() => {
    const r = seeded(W * 11 + D * 5);
    const boxes: Inst[] = [];
    const spikes: Inst[] = [];
    const add = (x: number, z: number, nx: number, nz: number) => {
      const c = shade("#8db53c", (r() - 0.5) * 0.08);
      const w = 0.14 + r() * 0.24;
      if (r() < 0.7) {
        const h = 0.06 + r() * 0.1;
        boxes.push({
          p: [x + nx * 0.025, -0.16 - h / 2, z + nz * 0.025],
          s: [nx ? 0.06 : w, h, nz ? 0.06 : w],
          c,
        });
      } else {
        const h = 0.12 + r() * 0.2;
        spikes.push({
          p: [x + nx * 0.04, -0.16 - h / 2, z + nz * 0.04],
          s: [w * 0.5, h, w * 0.5],
          r: [Math.PI, r() * 2, 0],
          c,
        });
      }
    };
    for (let x = -W / 2 + 0.15; x < W / 2 - 0.1; x += 0.25 + r() * 0.35) {
      add(x, D / 2, 0, 1);
      add(x, -D / 2, 0, -1);
    }
    for (let z = -D / 2 + 0.15; z < D / 2 - 0.1; z += 0.25 + r() * 0.35) {
      add(W / 2, z, 1, 0);
      add(-W / 2, z, -1, 0);
    }
    return { boxes, spikes };
  }, [W, D]);

  // Hiasan di atas: semak, batu, bunga, rumput liar.
  const decor = useMemo(() => {
    const r = seeded(W * 7 + D * 3);
    const bushes: Inst[] = [];
    const rocks: Inst[] = [];
    const flowers: Inst[] = [];
    const occupied = (x: number, z: number) => {
      // Hindari petak tanam, saung, kolam, papan nama.
      const inPlots = x > L.pos(1.5, 0).x && x < L.pos(W - 2.5, 0).x && z > L.pos(0, 0.5).z && z < L.pos(0, D - 1.5).z;
      const nearSaung = Math.hypot(x - L.saung.x, z - L.saung.z) < 1.05;
      const nearKolam = Math.hypot(x - L.kolam.x, z - L.kolam.z) < 0.8;
      const nearPapan = Math.hypot(x - L.papan.x, z - L.papan.z) < 0.45;
      return inPlots || nearSaung || nearKolam || nearPapan;
    };
    const rand = () => [(r() - 0.5) * (W - 0.5), (r() - 0.5) * (D - 0.5)] as const;
    for (let i = 0, n = 0; i < 200 && n < 5; i++) {
      const [x, z] = rand();
      if (occupied(x, z) || Math.abs(x) < W / 2 - 1.2) continue;
      const s = 0.22 + r() * 0.12;
      bushes.push({
        p: [x, s * 0.6, z],
        s: [s, s * 0.85, s],
        r: [r(), r(), 0],
        c: shade("#5f8f32", (r() - 0.5) * 0.1),
      });
      bushes.push({
        p: [x + s * 0.7, s * 0.45, z + s * 0.3],
        s: [s * 0.7, s * 0.6, s * 0.7],
        r: [r(), r(), 0],
        c: "#7aa63a",
      });
      n++;
    }
    for (let i = 0, n = 0; i < 200 && n < 5; i++) {
      const [x, z] = rand();
      if (occupied(x, z)) continue;
      const s = 0.1 + r() * 0.12;
      rocks.push({
        p: [x, s * 0.4, z],
        s: [s * 1.3, s, s],
        r: [r(), r(), r()],
        c: shade("#a9aaa2", (r() - 0.5) * 0.1),
      });
      n++;
    }
    for (let i = 0, n = 0; i < 300 && n < 22; i++) {
      const [x, z] = rand();
      if (occupied(x, z)) continue;
      const c = ["#ffffff", "#ffe066", "#ffb3c7", "#ffffff"][n % 4]!;
      flowers.push({ p: [x, 0.06, z], s: [0.045, 0.045, 0.045], r: [0, r() * 3, 0], c });
      n++;
    }
    // Cemara hias di tepi, seperti acuan diorama.
    const cemara: { p: [number, number, number]; s: number; c: number }[] = [];
    for (let i = 0, n = 0; i < 400 && n < Math.round((W + D) * 0.6); i++) {
      const [x, z] = rand();
      const nearEdge = Math.abs(x) > W / 2 - 0.9 || Math.abs(z) > D / 2 - 0.8;
      if (!nearEdge || occupied(x, z) || cemara.some((c) => Math.hypot(c.p[0] - x, c.p[2] - z) < 0.45)) continue;
      if (Math.hypot(x - L.papan.x, z - L.papan.z) < 0.8) continue;
      if (Math.hypot(x - L.kolam.x, z - L.kolam.z) < 1.15) continue;
      cemara.push({ p: [x, 0, z], s: 0.55 + r() * 0.5, c: n % 3 });
      n++;
    }
    // Jalan batu pipih dari saung ke petak tanam.
    const jalan: Inst[] = [];
    for (let k = 0; k < 7; k++) {
      const t = k / 6;
      const x = L.saung.x + 0.2 + t * (L.pos(1.6, 0).x - L.saung.x);
      const z = L.saung.z + 0.95 + t * 1.2;
      jalan.push({
        p: [x + (r() - 0.5) * 0.1, 0.012, z],
        s: [0.22 + r() * 0.08, 0.025, 0.18 + r() * 0.06],
        r: [0, r(), 0],
        c: shade("#cdbf9f", (r() - 0.5) * 0.08),
      });
    }
    // Rumput liar rimbun hanya di lahan yang tidak bisa ditanami: bukan petak tanam, jalan
    // batu, kolam, kanal, lantai saung, papan nama, kayu bakar, dan ember. Kepadatan berpola
    // (rumpun lebat dan agak jarang) supaya tidak seragam.
    const helai: Inst[] = [];
    const rg = seeded(W * 13 + D * 29);
    const nadaHelai = ["#9cc73f", "#a9d24a", "#8fbf3a", "#b4d955", "#96c443"];
    const plotX0 = L.pos(1.5, 0).x - 0.04;
    const plotX1 = L.pos(W - 2.5, 0).x + 0.04;
    const plotZ0 = L.pos(0, 0.5).z - 0.04;
    const plotZ1 = L.pos(0, D - 2.5).z + 0.04;
    const bebas = (x: number, z: number) => {
      if (x > plotX0 && x < plotX1 && z > plotZ0 && z < plotZ1) return false;
      if (Math.hypot(x - L.kolam.x, z - L.kolam.z) < 0.68) return false;
      if (x > L.kolam.x && Math.abs(z - L.kolam.z) < 0.2) return false;
      if (Math.abs(x - L.saung.x) < 0.78 && Math.abs(z - L.saung.z) < 0.66) return false;
      if (Math.abs(x - L.saung.x) < 0.3 && z > L.saung.z && z < L.saung.z + 0.86) return false;
      if (Math.hypot(x - L.papan.x, z - L.papan.z) < 0.08) return false;
      if (Math.hypot(x - (L.saung.x + 0.2), z - (L.saung.z - 0.88)) < 0.28) return false;
      if (Math.hypot(x - (L.saung.x - 0.5), z - (L.saung.z + 0.85)) < 0.12) return false;
      return !jalan.some((j) => Math.abs(x - j.p[0]) < j.s![0] / 2 + 0.01 && Math.abs(z - j.p[2]) < j.s![2] / 2 + 0.01);
    };
    const lebat = (x: number, z: number) =>
      0.8 + 0.2 * Math.sin(x * 2.1 + Math.sin(z * 1.3) * 1.5) * Math.cos(z * 1.7 - x * 0.6);
    for (let ix = 0; ix < W; ix++)
      for (let iz = 0; iz < D; iz++) {
        const p = pos(ix, iz);
        for (let b = 0; b < kebun.tampilan.rumputPerPetak; b++) {
          const x = p.x + (rg() - 0.5) * 0.99;
          const z = p.z + (rg() - 0.5) * 0.99;
          if (rg() > lebat(x, z) || !bebas(x, z)) continue;
          const h = 0.06 + rg() * 0.07 + (lebat(x, z) - 0.8) * 0.1;
          helai.push({
            p: [x, 0, z],
            s: [0.018 + rg() * 0.012, h, 0.25],
            r: [(rg() - 0.5) * 0.35, rg() * Math.PI * 2, (rg() - 0.5) * 0.35],
            c: nadaHelai[Math.floor(rg() * nadaHelai.length)],
          });
        }
      }
    // Jamur kecil di dekat tepi (2 rumpun).
    const jm = { tangkai: [] as Inst[], topi: [] as Inst[], titik: [] as Inst[] };
    for (let i = 0, n = 0; i < 300 && n < 2; i++) {
      const [x, z] = rand();
      const nearEdge = Math.abs(x) > W / 2 - 0.7 || Math.abs(z) > D / 2 - 0.6;
      if (!nearEdge || occupied(x, z) || cemara.some((c) => Math.hypot(c.p[0] - x, c.p[2] - z) < 0.35)) continue;
      const j = jamur(r, x, z);
      jm.tangkai.push(...j.tangkai);
      jm.topi.push(...j.topi);
      jm.titik.push(...j.titik);
      n++;
    }
    return { bushes, rocks, flowers, cemara, jalan, helai, jm };
  }, [W, D, L, pos]);

  // Pagar kayu di tepi belakang kanan.
  const fence = useMemo(() => {
    const posts: Inst[] = [];
    const rails: Inst[] = [];
    const z = -D / 2 + 0.2;
    const x0 = L.pos(W - 4.5, 0).x;
    const x1 = W / 2 - 0.25;
    for (let x = x0; x <= x1 + 0.01; x += 0.55) posts.push({ p: [x, 0.2, z], s: [0.07, 0.4, 0.07] });
    rails.push({ p: [(x0 + x1) / 2, 0.3, z], s: [x1 - x0, 0.05, 0.04] });
    rails.push({ p: [(x0 + x1) / 2, 0.16, z], s: [x1 - x0, 0.05, 0.04] });
    return { posts, rails };
  }, [W, D, L]);

  return (
    <group>
      {/* Inti batu + dinding balok */}
      <mesh position={[0, -TEBING / 2 - 0.1, 0]} receiveShadow material={mat("#6d665e")}>
        <boxGeometry args={[W - 0.4, TEBING - 0.2, D - 0.4]} />
      </mesh>
      <mesh position={[0, -0.18, 0]} receiveShadow material={mat("#8c6b4c")}>
        <boxGeometry args={[W - 0.1, 0.1, D - 0.1]} />
      </mesh>
      <Instanced geo={G.box} material={mat("#ffffff")} items={batu} />
      <Instanced geo={G.box} material={mat("#ffffff")} items={tiles} cast={false} />
      <Instanced geo={G.box} material={mat("#ffffff")} items={drips.boxes} />
      <Instanced geo={G.cone5} material={mat("#ffffff")} items={drips.spikes} />
      <Instanced geo={G.box} material={mat("#8a5a33")} items={plots.out} cast={false} />
      <Instanced geo={G.box} material={mat("#7a4c2a")} items={plots.ridges} cast={false} />
      <Instanced geo={G.ico} material={mat("#ffffff")} items={decor.bushes} />
      <Instanced geo={G.dodeca} material={mat("#ffffff")} items={decor.rocks} />
      <Instanced geo={G.ico} material={mat("#ffffff")} items={decor.flowers} cast={false} />
      <Instanced geo={G.box} material={mat("#ffffff")} items={decor.jalan} cast={false} />
      <RumputHalus items={decor.helai} reduceMotion={reduceMotion} />
      <Instanced geo={G.box} material={mat("#ffffff")} items={decor.jm.tangkai} cast={false} />
      <Instanced geo={G.cone5} material={mat("#ffffff")} items={decor.jm.topi} />
      <Instanced geo={G.box} material={mat("#ffffff")} items={decor.jm.titik} cast={false} />
      {decor.cemara.map((c, i) => (
        <CemaraHias key={i} at={c.p} scale={c.s} nada={c.c} />
      ))}
      <Instanced geo={G.box} material={woodMat("#8b5a31")} items={fence.posts} />
      <Instanced geo={G.box} material={woodMat("#a7713f", "h")} items={fence.rails} />
      <Saung at={L.saung} />
      <KayuBakar at={[L.saung.x + 0.2, 0, L.saung.z - 0.88]} />
      <Ember at={[L.saung.x - 0.5, 0, L.saung.z + 0.85]} />
      {[
        { c: "#fff6d8", s: 1 },
        { c: "#ffd24a", s: 2 },
        { c: "#f39a4a", s: 3 },
      ].map((k, i) => (
        <KupuKupu
          key={i}
          center={[(i - 1) * (W / 3), 0, (i % 2 ? -1 : 1) * (D / 4)]}
          color={k.c}
          seed={k.s * 2.1}
          reduceMotion={reduceMotion}
        />
      ))}
      <Kolam at={L.kolam} reduceMotion={reduceMotion} W={W} />
      <AirTerjun x={W / 2} z={L.kolam.z} reduceMotion={reduceMotion} />
      <PapanNama at={L.papan} name={name} />
      <PohonHias at={[W / 2 - 0.55, 0, -D / 2 + 0.75]} scale={0.95} seed={3} reduceMotion={reduceMotion} />
    </group>
  );
}
