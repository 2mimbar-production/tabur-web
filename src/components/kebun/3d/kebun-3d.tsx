"use client";
/* eslint-disable react-hooks/immutability -- objek three.js (kamera, tekstur) memang dimutasi per frame, di luar state React */

/**
 * Kebun Tabur 3D low poly (keputusan #77, #81): diorama pulau di atas meja dengan awan
 * seperti kapas. Kamera ortografis isometrik yang bisa diputar dan di-zoom (tanpa geser),
 * cahaya matahari hangat berkontras tinggi dengan bayangan lembut.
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

const ISO_POLAR = 0.9553; // atan(√2): sudut isometrik
/** Latar & meja: biru-abu kalem supaya diorama menonjol (kontras seperti acuan). */
const LATAR = { atas: "#5d727b", bawah: "#7f939b", meja: "#6e8189", kabut: "#73878f" };

// ── Kamera & kontrol ────────────────────────────────────
function Kamera({ L, interactive, onAzimuth }: { L: Layout; interactive: boolean; onAzimuth: (a: number) => void }) {
  const { camera, gl, size } = useThree();
  const controls = useRef<OrbitControls | null>(null);
  // Muatkan pulau ke layar: permukaan + pohon di atas, tebing dan air terjun di bawah.
  // Proyeksi isometrik: tinggi dunia × 0.8165, kedalaman horizontal × 0.577.
  const fit = useMemo(() => {
    const diag = (L.W + L.D) * 0.7071;
    const above = diag * 0.2887 + 1.5;
    const below = diag * 0.2887 + TEBING * 0.8165 + 0.35;
    const zoom = Math.min(size.width / (diag + 0.8), (size.height * 0.8) / (above + below));
    // Geser titik pandang supaya pulau berada di tengah (sedikit ke bawah untuk HUD atas).
    const targetY = -((below - above) / 2) / 0.8165 + 0.3;
    return { zoom, targetY };
  }, [L.W, L.D, size.width, size.height]);

  useEffect(() => {
    const cam = camera as THREE.OrthographicCamera;
    const target = new THREE.Vector3(0, fit.targetY, 0);
    cam.position.set(target.x + 16, target.y + 16, target.z + 16); // sudut isometrik
    cam.zoom = fit.zoom;
    cam.near = -100;
    cam.far = 200;
    cam.updateProjectionMatrix();
    if (!interactive) {
      cam.lookAt(target);
      return;
    }
    const c = new OrbitControls(cam, gl.domElement);
    c.target.copy(target);
    c.enablePan = false;
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.rotateSpeed = 0.6;
    c.minPolarAngle = c.maxPolarAngle = ISO_POLAR;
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
    controls.current?.update();
    const cam = camera;
    onAzimuth(Math.atan2(cam.position.x, cam.position.z));
  });
  return null;
}

// ── Latar, meja, awan kapas ─────────────────────────────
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

/** Meja tempat diorama diletakkan: menerima bayangan, memudar ke latar oleh kabut. */
function Meja() {
  return (
    <mesh position={[0, -TEBING, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[120, 120]} />
      <meshStandardMaterial color={LATAR.meja} roughness={1} />
    </mesh>
  );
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
    ref.current.position.y = at[1] + Math.sin(clock.elapsedTime * speed * 1.7 + seed) * 0.06;
  });
  return (
    <group ref={ref} position={at} scale={s}>
      {puffs.map((p, i) => (
        <mesh
          key={i}
          position={p.p}
          scale={[p.r * 1.15, p.r, p.r]}
          geometry={BOLA}
          material={bahanKapas()}
          castShadow
        />
      ))}
    </group>
  );
}

/** Awan latar ikut berputar bersama kamera supaya selalu di belakang; awan depan rendah di dekat meja. */
function AwanAwan({
  azimuth,
  reduceMotion,
  L,
}: {
  azimuth: React.RefObject<number>;
  reduceMotion: boolean;
  L: Layout;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (ref.current) ref.current.rotation.y = azimuth.current;
  });
  const R = Math.max(L.W, L.D) * 0.75 + 2.5;
  return (
    <>
      <group ref={ref}>
        {/* Di proyeksi isometrik benda jauh tampak lebih tinggi; turunkan sebanding. */}
        <group position={[0, -R * 0.707, -R]}>
          <Awan at={[-R * 0.75, 1.6, 0]} s={1.2} seed={11} reduceMotion={reduceMotion} speed={0.12} />
          <Awan at={[R * 0.7, 2.4, -1]} s={1} seed={23} reduceMotion={reduceMotion} speed={0.09} />
        </group>
      </group>
      <Awan
        at={[L.W / 2 + 0.9, -TEBING + 0.4, -L.D / 2 + 0.4]}
        s={0.75}
        seed={5}
        reduceMotion={reduceMotion}
        speed={0.1}
      />
      <Awan
        at={[-L.W / 2 - 0.2, -TEBING + 0.3, L.D / 2 + 0.6]}
        s={0.6}
        seed={8}
        reduceMotion={reduceMotion}
        speed={0.13}
      />
    </>
  );
}

// ── Cahaya: kontras tinggi, matahari hangat dari kiri atas ──
function Cahaya({ L }: { L: Layout }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  const half = Math.max(L.W, L.D) * 0.8 + 2;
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
      <hemisphereLight args={["#e4eeff", "#6a6448", 0.9]} />
      <directionalLight
        ref={sun}
        position={[-9, 13, 6]}
        intensity={3.4}
        color="#ffe6bd"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={3}
      />
      {/* Cahaya isi dingin dari sisi berlawanan */}
      <directionalLight position={[10, 6, 8]} intensity={0.9} color="#b9d0ff" />
      <ambientLight intensity={0.08} />
    </>
  );
}

function Isi(p: KebunProps & { azimuth: React.RefObject<number> }) {
  const L = useMemo(() => layout(p.cols, p.rows), [p.cols, p.rows]);
  const hourglass = useMemo(() => hourglassTexture(), []);
  const zTex = useMemo(() => zTexture(), []);
  const targets = useMemo(() => p.trees.map((t) => L.plotPos(t.plotIndex)), [p.trees, L]);
  const sleepAt = useMemo(() => new THREE.Vector3(L.saung.x - 0.1, 0.38, L.saung.z + 0.05), [L]);
  return (
    <>
      <Latar />
      <fog attach="fog" args={[LATAR.kabut, 38, 70]} />
      <Cahaya L={L} />
      <Meja />
      <AwanAwan azimuth={p.azimuth} reduceMotion={p.reduceMotion} L={L} />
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
  const azimuth = useRef(Math.PI / 4);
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
        gl.toneMappingExposure = 1.0;
        setReady(true);
      }}
      onPointerMissed={() => p.onSelect(null)}
      aria-label={p.name}
      role="img"
      style={{ touchAction: interactive ? "none" : "auto", opacity: ready ? 1 : 0, transition: "opacity .4s" }}
    >
      <Kamera L={L} interactive={interactive} onAzimuth={(a) => (azimuth.current = a)} />
      <Isi {...p} azimuth={azimuth} />
    </Canvas>
  );
}
