"use client";

/**
 * Alam di sekitar kebun (keputusan #85): kebun adalah lahan terbuka di tengah hutan
 * belantara. Di belakang: hutan lebat yang naik menjadi pegunungan batu bersegi dengan
 * tiang-tiang batu berlumut. Di depan: tebing yang turun ke sungai dengan pulau batu kecil.
 * Semua prosedural dan berbenih. Karena kamera tetap (tidak diputar), "depan" adalah sisi +x
 * dan +z (menghadap kamera), "belakang" adalah sisi −x dan −z.
 */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { kebun } from "@/config/kebun";
import { seeded, shade } from "./bahan";
import { TEBING, type Layout } from "./pulau";

export const MUKA_AIR = -TEBING + 0.12;
const UKURAN = 72; // sisi medan (cukup menutup layar HP tegak saat zoom terjauh)
const RUAS = 110;

// ── Derau nilai sederhana (deterministik) ───────────────
function hash(i: number, j: number) {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function derau(x: number, z: number) {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const fx = x - i;
  const fz = z - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, z: number) {
  return derau(x, z) * 0.55 + derau(x * 2.1 + 5, z * 2.1 + 9) * 0.3 + derau(x * 4.3 + 11, z * 4.3 + 3) * 0.15;
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Tinggi medan di titik (x, z). Di dalam kebun sedikit di bawah petak rumput. */
export function tinggiMedan(L: Layout, x: number, z: number) {
  const hw = L.W / 2;
  const hd = L.D / 2;
  const dx = Math.max(Math.abs(x) - hw, 0);
  const dz = Math.max(Math.abs(z) - hd, 0);
  const d = Math.hypot(dx, dz);
  const n = fbm(x * 0.22 + 3, z * 0.22 + 7);
  // Belakang: cincin rumput datar, lalu hutan yang menanjak menjadi pegunungan batu.
  const belakang =
    -0.03 +
    smooth(1.2, 3.5, d) * (0.2 + n * 0.5) +
    smooth(3.5, 11, d) * (2.2 + n * 4.8) +
    smooth(11, 20, d) * (2.5 + n * 3);
  // Depan: dinding batu kebun langsung menjadi tebing ke sungai (medan di bawahnya dalam,
  // tertutup balok pulau). Pulau batu di sungai dibuat sebagai tiang pendek (lihat Hutan).
  const depan = -TEBING - 0.6 + smooth(16, 26, d) * (TEBING + 1.2);
  // Sungai hanya di sudut depan; sisi kiri dan kanan tetap hutan.
  const f = smooth(-1.4, 1.4, (x + z) / Math.SQRT2 - (hw + hd) * 0.42);
  return belakang + (depan - belakang) * f;
}

// ── Medan bersegi (flat shading, warna per bidang) ──────
function Medan({ L }: { L: Layout }) {
  const geo = useMemo(() => {
    const g0 = new THREE.PlaneGeometry(UKURAN, UKURAN, RUAS, RUAS);
    g0.rotateX(-Math.PI / 2);
    const p0 = g0.attributes.position!;
    const r = seeded(17);
    for (let i = 0; i < p0.count; i++) {
      // Geser sedikit verteks supaya bidangnya tidak seragam (khas low poly).
      const x = p0.getX(i) + (r() - 0.5) * 0.25;
      const z = p0.getZ(i) + (r() - 0.5) * 0.25;
      p0.setXYZ(i, x, tinggiMedan(L, x, z), z);
    }
    const g = g0.toNonIndexed();
    g0.dispose();
    g.computeVertexNormals();
    const p = g.attributes.position!;
    const nrm = g.attributes.normal!;
    const warna = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i += 3) {
      const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
      const x = p.getX(i);
      const z = p.getZ(i);
      const ny = (nrm.getY(i) + nrm.getY(i + 1) + nrm.getY(i + 2)) / 3;
      const k = hash(Math.floor(x * 3), Math.floor(z * 3));
      if (y < MUKA_AIR + 0.12) c.set(k < 0.5 ? "#c9b98a" : "#bfae7f");
      else if (ny < 0.78 || y > 3.4) c.set(["#8d877d", "#7b766e", "#9b958a", "#857f74"][Math.floor(k * 4)]!);
      else if (y > 2.4) c.set(k < 0.5 ? "#7d9a4a" : "#6f8c44");
      else c.set(["#7fa83f", "#76a03a", "#86ae44"][Math.floor(k * 3)]!);
      for (let v = 0; v < 3; v++) c.toArray(warna, (i + v) * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(warna, 3));
    return g;
  }, [L]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial vertexColors flatShading roughness={1} />
    </mesh>
  );
}

function Sungai() {
  return (
    <mesh position={[0, MUKA_AIR, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[UKURAN, UKURAN]} />
      <meshStandardMaterial
        color="#3f8fb4"
        roughness={0.18}
        metalness={0.05}
        emissive="#1d5b7a"
        emissiveIntensity={0.25}
      />
    </mesh>
  );
}

// ── Instancing ──────────────────────────────────────────
type Inst = { p: [number, number, number]; s: [number, number, number]; r?: number; c: string };
function Banyak({ geo, items, cast = true }: { geo: THREE.BufferGeometry; items: Inst[]; cast?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.95 }), []);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    items.forEach((it, i) => {
      o.position.set(...it.p);
      o.scale.set(...it.s);
      o.rotation.set(0, it.r ?? 0, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(it.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  if (!items.length) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[geo, material, items.length]}
      castShadow={cast}
      receiveShadow
      frustumCulled={false}
    />
  );
}

const GEO = {
  kerucut: new THREE.ConeGeometry(1, 1, 7),
  batang: new THREE.CylinderGeometry(0.6, 1, 1, 5),
  bola: new THREE.IcosahedronGeometry(1, 0),
  tiang: new THREE.CylinderGeometry(1, 1.08, 1, 6),
  topi: new THREE.CylinderGeometry(1.06, 1, 1, 6),
  bongkah: new THREE.DodecahedronGeometry(1, 0),
};

const DAUN_CEMARA = ["#2f5a2e", "#3a6a33", "#46773a", "#2a4f2b", "#527f3c"];
const DAUN_BULAT = ["#4a8a33", "#5a9a3a", "#3f7a2e", "#6aa63f"];

/** Hutan, tiang batu berlumut, dan bongkah di sekitar kebun. */
function Hutan({ L }: { L: Layout }) {
  const data = useMemo(() => {
    const r = seeded(L.W * 31 + L.D * 7);
    const hw = L.W / 2;
    const hd = L.D / 2;
    const batang: Inst[] = [];
    const tingkat: Inst[] = [];
    const bulat: Inst[] = [];
    const tiang: Inst[] = [];
    const lumut: Inst[] = [];
    const bongkah: Inst[] = [];
    const jarak = (x: number, z: number) => Math.hypot(Math.max(Math.abs(x) - hw, 0), Math.max(Math.abs(z) - hd, 0));
    const lereng = (x: number, z: number) => {
      const e = 0.3;
      return Math.hypot(
        tinggiMedan(L, x + e, z) - tinggiMedan(L, x - e, z),
        tinggiMedan(L, x, z + e) - tinggiMedan(L, x, z - e),
      );
    };

    // Tiang batu basal berlumut: tinggi di belakang, pendek sebagai pulau di sungai.
    const tiangPos: [number, number, number][] = [];
    const tambahTiang = (x: number, z: number, rad: number, y0: number, h: number, pohon: boolean) => {
      tiangPos.push([x, z, rad]);
      const rot = r() * 3;
      tiang.push({ p: [x, y0 + h / 2, z], s: [rad, h, rad], r: rot, c: shade("#8a8478", (r() - 0.5) * 0.08) });
      lumut.push({ p: [x, y0 + h + 0.06, z], s: [rad, 0.16, rad], r: rot, c: r() < 0.5 ? "#6f9a3e" : "#7fa846" });
      if (!pohon) return;
      const s = 0.35 + r() * 0.3 + rad * 0.2;
      batang.push({ p: [x, y0 + h + 0.18, z], s: [0.1 * s, 0.3 * s, 0.1 * s], c: "#5b3e26" });
      for (let t = 0; t < 3; t++)
        tingkat.push({
          p: [x, y0 + h + (0.4 + t * 0.32) * s, z],
          s: [(0.42 - t * 0.11) * s, 0.5 * s, (0.42 - t * 0.11) * s],
          r: t,
          c: DAUN_CEMARA[(t + tiang.length) % DAUN_CEMARA.length]!,
        });
    };
    const bebasTiang = (x: number, z: number, rad: number, sela: number) =>
      !tiangPos.some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < tr + rad + sela);
    const sisiDepan = (x: number, z: number) => (x + z) / Math.SQRT2 - (hw + hd) * 0.42;
    for (let i = 0, n = 0; i < 1500 && n < 24; i++) {
      const x = (r() - 0.5) * UKURAN * 0.6;
      const z = (r() - 0.5) * UKURAN * 0.6;
      const d = jarak(x, z);
      if (d < 1.8 || d > 15 || sisiDepan(x, z) > -1.6) continue;
      const rad = 0.45 + r() * 0.75 + Math.min(d, 10) * 0.03;
      if (!bebasTiang(x, z, rad, 0.5)) continue;
      const y0 = tinggiMedan(L, x, z) - 0.3;
      tambahTiang(x, z, rad, y0, 1.8 + r() * 3.6 + d * 0.18, r() < 0.55);
      n++;
    }
    for (let i = 0, n = 0; i < 1500 && n < 5; i++) {
      const x = (r() - 0.5) * UKURAN * 0.4;
      const z = (r() - 0.5) * UKURAN * 0.4;
      const d = jarak(x, z);
      if (d < 1.4 || tinggiMedan(L, x, z) > MUKA_AIR - 0.4) continue;
      const rad = 0.35 + r() * 0.55;
      if (!bebasTiang(x, z, rad, 1.2)) continue;
      tambahTiang(x, z, rad, MUKA_AIR - 0.6, 0.85 + r() * 0.9, r() < 0.7);
      n++;
    }
    const kenaTiang = (x: number, z: number) => tiangPos.some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < tr + 0.15);

    // Pohon hutan: rapat di dekat kebun, menipis di lereng curam dan puncak.
    const target = kebun.tampilan.pohonHutan;
    for (let i = 0, n = 0; i < target * 12 && n < target; i++) {
      const x = (r() - 0.5) * UKURAN * 0.62;
      const z = (r() - 0.5) * UKURAN * 0.62;
      const d = jarak(x, z);
      if (d < 0.9) continue;
      const y = tinggiMedan(L, x, z);
      if (y < MUKA_AIR + 0.2 || y > 3.2 || lereng(x, z) > 1.0 || kenaTiang(x, z)) continue;
      if (r() > 0.35 + 0.65 * smooth(0.9, 2.2, d) * (1 - smooth(9, 16, d) * 0.6)) continue;
      const s = 0.6 + r() * 0.7 + Math.min(d, 8) * 0.04;
      if (r() < 0.72) {
        batang.push({ p: [x, y + 0.12 * s, z], s: [0.06 * s, 0.28 * s, 0.06 * s], c: "#5b3e26" });
        const c = DAUN_CEMARA[Math.floor(r() * DAUN_CEMARA.length)]!;
        for (let t = 0; t < 3; t++)
          tingkat.push({
            p: [x, y + (0.42 + t * 0.3) * s, z],
            s: [(0.4 - t * 0.1) * s, 0.48 * s, (0.4 - t * 0.1) * s],
            r: r() * 3,
            c: t === 1 ? shade(c, 0.04) : c,
          });
      } else {
        batang.push({ p: [x, y + 0.2 * s, z], s: [0.07 * s, 0.42 * s, 0.07 * s], c: "#6b4a2e" });
        const c = DAUN_BULAT[Math.floor(r() * DAUN_BULAT.length)]!;
        bulat.push({ p: [x, y + 0.62 * s, z], s: [0.36 * s, 0.32 * s, 0.36 * s], r: r() * 3, c });
        bulat.push({
          p: [x + 0.15 * s, y + 0.5 * s, z + 0.1 * s],
          s: [0.24 * s, 0.22 * s, 0.24 * s],
          r: r() * 3,
          c: shade(c, 0.05),
        });
      }
      n++;
    }

    // Bongkah batu di tepi sungai dan di lereng.
    for (let i = 0, n = 0; i < 1500 && n < 70; i++) {
      const x = (r() - 0.5) * UKURAN * 0.55;
      const z = (r() - 0.5) * UKURAN * 0.55;
      const d = jarak(x, z);
      if (d < 0.8 || kenaTiang(x, z)) continue;
      const y = tinggiMedan(L, x, z);
      const tepiAir = Math.abs(y - MUKA_AIR) < 0.35;
      if (!tepiAir && r() > 0.12) continue;
      const s = 0.12 + r() * 0.35;
      bongkah.push({
        p: [x, Math.max(y, MUKA_AIR - 0.05) + s * 0.25, z],
        s: [s * 1.3, s, s * 1.1],
        r: r() * 3,
        c: shade("#9a958c", (r() - 0.5) * 0.12),
      });
      n++;
    }
    return { batang, tingkat, bulat, tiang, lumut, bongkah };
  }, [L]);

  return (
    <>
      <Banyak geo={GEO.batang} items={data.batang} />
      <Banyak geo={GEO.kerucut} items={data.tingkat} />
      <Banyak geo={GEO.bola} items={data.bulat} />
      <Banyak geo={GEO.tiang} items={data.tiang} />
      <Banyak geo={GEO.topi} items={data.lumut} cast={false} />
      <Banyak geo={GEO.bongkah} items={data.bongkah} />
    </>
  );
}

/** Seluruh alam di sekitar kebun. */
export function Sekitar({ L }: { L: Layout }) {
  return (
    <group>
      <Medan L={L} />
      <Sungai />
      <Hutan L={L} />
    </group>
  );
}
