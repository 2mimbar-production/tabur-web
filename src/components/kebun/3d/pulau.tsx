"use client";
/* eslint-disable react-hooks/immutability -- objek three.js (kamera, tekstur) memang dimutasi per frame, di luar state React */

/**
 * Pulau melayang low poly: hamparan rumput berpetak, tebing tanah-batu yang meruncing ke
 * bawah, rumput menjuntai di tepi, saung, kolam dengan air terjun, pagar, papan nama,
 * semak, batu, dan bunga. Semua prosedural dan berbenih (bentuknya sama setiap kali dimuat).
 */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { plotToCell } from "@/features/kebun/rules";
import { canvasTexture, mat, seeded, shade } from "./bahan";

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
function Saung({ at }: { at: THREE.Vector3 }) {
  const wood = mat("#8b5a31");
  const woodL = mat("#a7713f");
  const roof = mat("#d9a24f");
  const roofD = mat("#b9833a");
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
          <boxGeometry args={[0.1, 1.24, 0.1]} />
        </mesh>
      ))}
      {/* Lantai panggung */}
      <mesh position={[0, 0.32, 0]} castShadow receiveShadow material={woodL}>
        <boxGeometry args={[1.45, 0.08, 1.2]} />
      </mesh>
      {[-0.42, -0.14, 0.14, 0.42].map((z, i) => (
        <mesh key={i} position={[0, 0.365, z]} receiveShadow material={mat(i % 2 ? "#b37b45" : "#a7713f")}>
          <boxGeometry args={[1.42, 0.02, 0.26]} />
        </mesh>
      ))}
      {/* Tangga */}
      <mesh position={[0, 0.14, 0.72]} castShadow material={wood}>
        <boxGeometry args={[0.45, 0.06, 0.2]} />
      </mesh>
      {/* Pagar belakang */}
      <mesh position={[0, 0.6, -0.5]} castShadow material={wood}>
        <boxGeometry args={[1.3, 0.06, 0.06]} />
      </mesh>
      {/* Atap bertingkat */}
      <mesh position={[0, 1.32, 0]} rotation={[0, Math.PI / 4, 0]} castShadow material={roofD}>
        <coneGeometry args={[1.18, 0.22, 4, 1, true]} />
      </mesh>
      <mesh position={[0, 1.55, 0]} rotation={[0, Math.PI / 4, 0]} castShadow material={roof}>
        <coneGeometry args={[1.08, 0.62, 4]} />
      </mesh>
      <mesh position={[0, 1.9, 0]} castShadow material={roofD}>
        <boxGeometry args={[0.1, 0.12, 0.1]} />
      </mesh>
      {/* Tikar */}
      <mesh position={[0.15, 0.385, 0.05]} receiveShadow material={mat("#c9b27a")}>
        <boxGeometry args={[0.7, 0.01, 0.5]} />
      </mesh>
    </group>
  );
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
      <mesh position={[0, 0.3, 0]} castShadow material={mat("#7b4f2a")}>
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
      <mesh position={[0, 0.45, 0]} castShadow material={mat("#7b4f2a")}>
        <cylinderGeometry args={[0.09, 0.15, 0.9, 6]} />
      </mesh>
      <mesh position={[0.12, 0.75, 0]} rotation={[0, 0, -0.8]} castShadow material={mat("#7b4f2a")}>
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
      <mesh position={[0, 0.12, 0]} castShadow material={mat("#6b4a2e")}>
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
    const tufts: Inst[] = [];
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
    for (let i = 0, n = 0; i < 400 && n < 40; i++) {
      const [x, z] = rand();
      if (occupied(x, z)) continue;
      const h = 0.1 + r() * 0.12;
      for (let b = 0; b < 3; b++)
        tufts.push({
          p: [x + (b - 1) * 0.035, h / 2, z + (r() - 0.5) * 0.04],
          s: [0.03, h * (b === 1 ? 1 : 0.75), 0.03],
          r: [(b - 1) * 0.3, r(), 0],
          c: shade("#7fa83a", (r() - 0.5) * 0.1),
        });
      n++;
    }
    // Cemara hias di tepi, seperti acuan diorama.
    const cemara: { p: [number, number, number]; s: number; c: number }[] = [];
    for (let i = 0, n = 0; i < 400 && n < Math.round((W + D) * 0.6); i++) {
      const [x, z] = rand();
      const nearEdge = Math.abs(x) > W / 2 - 0.9 || Math.abs(z) > D / 2 - 0.8;
      if (!nearEdge || occupied(x, z) || cemara.some((c) => Math.hypot(c.p[0] - x, c.p[2] - z) < 0.45)) continue;
      if (Math.hypot(x - L.papan.x, z - L.papan.z) < 0.8) continue;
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
    return { bushes, rocks, flowers, tufts, cemara, jalan };
  }, [W, D, L]);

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
      <Instanced geo={G.box} material={mat("#ffffff")} items={decor.tufts} cast={false} />
      <Instanced geo={G.box} material={mat("#ffffff")} items={decor.jalan} cast={false} />
      {decor.cemara.map((c, i) => (
        <CemaraHias key={i} at={c.p} scale={c.s} nada={c.c} />
      ))}
      <Instanced geo={G.box} material={mat("#8b5a31")} items={fence.posts} />
      <Instanced geo={G.box} material={mat("#a7713f")} items={fence.rails} />
      <Saung at={L.saung} />
      <Kolam at={L.kolam} reduceMotion={reduceMotion} W={W} />
      <AirTerjun x={W / 2} z={L.kolam.z} reduceMotion={reduceMotion} />
      <PapanNama at={L.papan} name={name} />
      <PohonHias at={[W / 2 - 0.55, 0, -D / 2 + 0.75]} scale={0.95} seed={3} reduceMotion={reduceMotion} />
    </group>
  );
}
