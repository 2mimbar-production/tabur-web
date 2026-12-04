"use client";
/* eslint-disable react-hooks/immutability -- objek three.js (kamera, tekstur) memang dimutasi per frame, di luar state React */

/**
 * Kebun Tabur 3D low poly (keputusan #77, #83, #85): lahan kebun di tengah hutan belantara,
 * dikelilingi hutan, pegunungan batu, dan sungai di bawah tebing; awan seperti kapas melayang
 * tinggi. Kamera ortografis isometrik tetap (tidak diputar; zoom dan geser terbatas),
 * cahaya pagi: matahari rendah keemasan, bayangan panjang.
 * Props sama dengan cadangan 2D (`../kebun-2d.tsx`), jadi keduanya bisa saling ganti.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { kebun } from "@/config/kebun";
import type { KebunProps } from "../kebun-2d";
import { canvasTexture, hourglassTexture, seeded, zTexture } from "./bahan";
import { Pohon } from "./pohon";
import { Pekerja } from "./pekerja";
import { Pulau, TEBING, layout, type Layout } from "./pulau";
import { Sekitar } from "./sekitar";

/** Arah pandang isometrik tetap: kamera tidak bisa diputar (keputusan #85). */
const OFFSET = new THREE.Vector3(16, 16, 16);
/** Langit pagi berkabut tipis; warna kabut sama dengan latar supaya gunung jauh memudar. */
const LATAR = { atas: "#9fb6c6", bawah: "#c9d3cf", kabut: "#b7c6ca" };

// ── Kamera & kontrol ────────────────────────────────────
/**
 * Kamera ortografis isometrik tetap. Hanya zoom (cubit/gulir) dan geser; geser baru
 * terasa saat diperbesar dan dibatasi supaya kebun tidak hilang dari layar.
 */
function Kamera({ L, interactive }: { L: Layout; interactive: boolean }) {
  const { camera, gl, size } = useThree();
  const controls = useRef<OrbitControls | null>(null);
  // Muatkan kebun ke layar: permukaan + pohon di atas, tebing di bawah.
  // Proyeksi isometrik: tinggi dunia × 0.8165, kedalaman horizontal × 0.577.
  const fit = useMemo(() => {
    const diag = (L.W + L.D) * 0.7071;
    const above = diag * 0.2887 + 1.5;
    const below = diag * 0.2887 + TEBING * 0.8165 + 0.35;
    const zoom = Math.min(size.width / (diag + 0.8), (size.height * 0.8) / (above + below));
    // Geser titik pandang supaya kebun berada di tengah (sedikit ke bawah untuk HUD atas).
    const targetY = -((below - above) / 2) / 0.8165 + 0.3;
    return { zoom, targetY };
  }, [L.W, L.D, size.width, size.height]);

  useEffect(() => {
    const cam = camera as THREE.OrthographicCamera;
    const target = new THREE.Vector3(0, fit.targetY, 0);
    cam.position.copy(target).add(OFFSET);
    cam.zoom = fit.zoom;
    cam.near = -100;
    cam.far = 200;
    cam.lookAt(target);
    cam.updateProjectionMatrix();
    if (!interactive) return;
    const c = new OrbitControls(cam, gl.domElement);
    c.target.copy(target);
    c.enableRotate = false;
    c.enablePan = true;
    c.screenSpacePanning = true;
    c.zoomToCursor = true;
    c.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    c.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
    c.enableDamping = true;
    c.dampingFactor = 0.1;
    c.minZoom = fit.zoom * kebun.kamera.zoomMin;
    c.maxZoom = fit.zoom * kebun.kamera.zoomMax;
    c.update();
    controls.current = c;
    return () => {
      c.dispose();
      controls.current = null;
    };
  }, [camera, gl, fit, interactive]);

  useFrame(() => {
    const c = controls.current;
    if (!c) return;
    c.update();
    // Batas geser: nol pada zoom awal, melebar saat diperbesar.
    const cam = camera as THREE.OrthographicCamera;
    const rad = Math.max(0, 1 - fit.zoom / cam.zoom) * Math.max(L.W, L.D) * 0.6;
    const t = c.target;
    const lim = (v: number, m: number) => Math.min(m, Math.max(-m, v));
    const x = lim(t.x, rad);
    const z = lim(t.z, rad);
    const y = fit.targetY + lim(t.y - fit.targetY, rad * 0.6 + 0.01);
    if (x !== t.x || y !== t.y || z !== t.z) {
      t.set(x, y, z);
      cam.position.copy(t).add(OFFSET);
    }
  });
  return null;
}

// ── Latar dan awan kapas ─────────────────────────────
function Latar() {
  const { scene } = useThree();
  useEffect(() => {
    const t = canvasTexture(4, 256, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, LATAR.atas);
      g.addColorStop(1, LATAR.bawah);
      c.fillStyle = g;
      c.fillRect(0, 0, 4, 256);
    });
    scene.background = t;
    return () => {
      scene.background = null;
      t.dispose();
    };
  }, [scene]);
  return null;
}

/** Material awan seperti kapas: halus (tanpa flat shading), lembut di tepi lewat "sheen". */
let kapas: THREE.MeshPhysicalMaterial | null = null;
function bahanKapas() {
  kapas ??= new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    roughness: 1,
    sheen: 1,
    sheenRoughness: 0.9,
    sheenColor: new THREE.Color("#ffffff"),
    emissive: new THREE.Color("#e6eef5"),
    emissiveIntensity: 0.28,
  });
  return kapas;
}
const BOLA = new THREE.SphereGeometry(1, 28, 18);

function Awan({
  at,
  s,
  reduceMotion,
  speed,
  seed,
}: {
  at: [number, number, number];
  s: number;
  reduceMotion: boolean;
  speed: number;
  seed: number;
}) {
  const ref = useRef<THREE.Group>(null);
  const puffs = useMemo(() => {
    const r = seeded(seed);
    // Gumpalan bulat bertumpuk: besar di tengah, mengecil ke tepi, dasar agak rata.
    const n = 9;
    return Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1) - 0.5;
      const rad = 0.55 - Math.abs(t) * 0.55 + r() * 0.15;
      return {
        p: [t * 2.4 + (r() - 0.5) * 0.15, rad * 0.35 + (r() - 0.5) * 0.08, (r() - 0.5) * 0.5] as [
          number,
          number,
          number,
        ],
        r: rad,
      };
    }).concat([
      { p: [-0.25, 0.55, 0.05], r: 0.42 },
      { p: [0.3, 0.48, -0.05], r: 0.36 },
    ]);
  }, [seed]);
  useFrame(({ clock }) => {
    if (reduceMotion || !ref.current) return;
    ref.current.position.x = at[0] + Math.sin(clock.elapsedTime * speed + seed) * 0.8;
    ref.current.position.y = at[1] + Math.sin(clock.elapsedTime * speed * 2.2 + seed) * 0.14;
  });
  return (
    <group ref={ref} position={at} scale={s}>
      {puffs.map((p, i) => (
        <mesh key={i} position={p.p} scale={[p.r * 1.15, p.r, p.r]} geometry={BOLA} material={bahanKapas()} />
      ))}
    </group>
  );
}

/**
 * Awan melayang tinggi di atas diorama (tidak sejajar daratan). Ikut berputar bersama
 * kamera supaya selalu di belakang dan di samping, tidak pernah menutupi kebun.
 * Sumbu lokal: +z menghadap kamera, −z ke belakang.
 */
function AwanAwan({ reduceMotion, L }: { reduceMotion: boolean; L: Layout }) {
  const R = Math.max(L.W, L.D) * 0.5;
  return (
    <group rotation={[0, Math.PI / 4, 0]}>
      <Awan at={[-R * 1.05, 2.5, -R * 0.8]} s={0.9} seed={11} reduceMotion={reduceMotion} speed={0.12} />
      <Awan at={[R * 0.9, 2.9, -R * 1.0]} s={0.8} seed={23} reduceMotion={reduceMotion} speed={0.09} />
      <Awan at={[R * 1.25, 2.2, -R * 0.1]} s={0.6} seed={5} reduceMotion={reduceMotion} speed={0.1} />
      <Awan at={[-R * 1.3, 1.9, R * 0.2]} s={0.55} seed={8} reduceMotion={reduceMotion} speed={0.13} />
    </group>
  );
}

// ── Cahaya pagi: matahari rendah keemasan dari kiri, bayangan panjang ──
function Cahaya({ L }: { L: Layout }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  const half = Math.max(L.W, L.D) * 1.1 + 5;
  useEffect(() => {
    const s = sun.current;
    if (!s) return;
    const cam = s.shadow.camera;
    cam.left = cam.bottom = -half;
    cam.right = cam.top = half;
    cam.near = 1;
    cam.far = 60;
    cam.updateProjectionMatrix();
    s.target.position.set(0, -TEBING / 2, 0);
    s.target.updateMatrixWorld();
  }, [half]);
  return (
    <>
      <hemisphereLight args={["#d6e2f5", "#5d5444", 0.85]} />
      {/* Ketinggian matahari ±24°: cahaya pagi, bayangan memanjang. */}
      <directionalLight
        ref={sun}
        position={[-14, 7, 6]}
        intensity={3.2}
        color="#ffc98c"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={3}
      />
      {/* Cahaya isi dingin dari sisi berlawanan */}
      <directionalLight position={[10, 6, 8]} intensity={0.75} color="#a9c2ff" />
      <ambientLight intensity={0.1} />
    </>
  );
}

function Isi(p: KebunProps) {
  const L = useMemo(() => layout(p.cols, p.rows), [p.cols, p.rows]);
  const hourglass = useMemo(() => hourglassTexture(), []);
  const zTex = useMemo(() => zTexture(), []);
  const targets = useMemo(() => p.trees.map((t) => L.plotPos(t.plotIndex)), [p.trees, L]);
  const sleepAt = useMemo(() => new THREE.Vector3(L.saung.x - 0.1, 0.38, L.saung.z + 0.05), [L]);
  return (
    <>
      <Latar />
      <fog attach="fog" args={[LATAR.kabut, 36, 66]} />
      <Cahaya L={L} />
      <Sekitar L={L} />
      <AwanAwan reduceMotion={p.reduceMotion} L={L} />
      <Pulau L={L} name={p.name} reduceMotion={p.reduceMotion} />
      {p.trees.map((t) => (
        <Pohon
          key={t.id}
          t={t}
          position={L.plotPos(t.plotIndex)}
          selected={p.selectedId === t.id}
          grow={p.growId === t.id}
          reduceMotion={p.reduceMotion}
          onSelect={p.interactive === false ? undefined : (id) => p.onSelect(id)}
          hourglass={hourglass}
        />
      ))}
      <Pekerja
        targets={targets}
        sleepAt={sleepAt}
        asleep={p.asleep}
        wake={p.wake}
        reduceMotion={p.reduceMotion}
        zTex={zTex}
      />
    </>
  );
}

export default function Kebun3D(p: KebunProps) {
  const [ready, setReady] = useState(false);
  const L = useMemo(() => layout(p.cols, p.rows), [p.cols, p.rows]);
  const interactive = p.interactive !== false;
  return (
    <Canvas
      shadows="soft"
      orthographic
      dpr={[1, 2]}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.08;
        setReady(true);
      }}
      onPointerMissed={() => p.onSelect(null)}
      aria-label={p.name}
      role="img"
      style={{ touchAction: interactive ? "none" : "auto", opacity: ready ? 1 : 0, transition: "opacity .4s" }}
    >
      <Kamera L={L} interactive={interactive} />
      <Isi {...p} />
    </Canvas>
  );
}
