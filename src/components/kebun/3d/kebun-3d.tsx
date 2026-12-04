"use client";
/* eslint-disable react-hooks/immutability -- objek three.js (kamera, tekstur) memang dimutasi per frame, di luar state React */

/**
 * Kebun Tabur 3D low poly (keputusan #77): pulau melayang di langit, kamera ortografis
 * isometrik yang bisa diputar dan di-zoom (tanpa geser), cahaya matahari hangat dengan
 * bayangan lembut, cahaya langit, kabut tipis, awan, dan pulau-pulau jauh.
 * Props sama dengan cadangan 2D (`../kebun-2d.tsx`), jadi keduanya bisa saling ganti.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { kebun } from "@/config/kebun";
import type { KebunProps } from "../kebun-2d";
import { canvasTexture, hourglassTexture, mat, seeded, zTexture } from "./bahan";
import { Pohon } from "./pohon";
import { Pekerja } from "./pekerja";
import { Pulau, TEBING, layout, type Layout } from "./pulau";

const ISO_POLAR = 0.9553; // atan(√2): sudut isometrik
const LANGIT = { atas: "#7ec4ee", tengah: "#bfe3f6", bawah: "#f4efdc" };

// ── Kamera & kontrol ────────────────────────────────────
function Kamera({ L, interactive, onAzimuth }: { L: Layout; interactive: boolean; onAzimuth: (a: number) => void }) {
  const { camera, gl, size } = useThree();
  const controls = useRef<OrbitControls | null>(null);
  // Muatkan pulau ke layar: permukaan + pohon di atas, tebing dan air terjun di bawah.
  // Proyeksi isometrik: tinggi dunia × 0.8165, kedalaman horizontal × 0.577.
  const fit = useMemo(() => {
    const diag = (L.W + L.D) * 0.7071;
    const above = diag * 0.2887 + 1.5;
    const below = Math.max(diag * 0.2887, TEBING * 0.8165) + 0.4;
    const zoom = Math.min(size.width / (diag + 0.8), (size.height * 0.8) / (above + below));
    // Geser titik pandang supaya pulau berada di tengah (sedikit ke bawah untuk HUD atas).
    const targetY = -((below - above) / 2) / 0.8165 + 0.6;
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

// ── Langit, awan, pulau jauh ────────────────────────────
function Langit() {
  const { scene } = useThree();
  useEffect(() => {
    const t = canvasTexture(4, 256, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, LANGIT.atas);
      g.addColorStop(0.55, LANGIT.tengah);
      g.addColorStop(1, LANGIT.bawah);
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

function Awan({
  at,
  s,
  reduceMotion,
  speed,
}: {
  at: [number, number, number];
  s: number;
  reduceMotion: boolean;
  speed: number;
}) {
  const ref = useRef<THREE.Group>(null);
  const puffs = useMemo(() => {
    const r = seeded(Math.round(at[0] * 100 + at[2] * 7));
    return Array.from({ length: 5 }, (_, i) => ({
      p: [(i - 2) * 0.55 + (r() - 0.5) * 0.2, (r() - 0.3) * 0.25, (r() - 0.5) * 0.4] as [number, number, number],
      r: 0.38 + r() * 0.3 - Math.abs(i - 2) * 0.08,
    }));
  }, [at]);
  useFrame(({ clock }) => {
    if (reduceMotion || !ref.current) return;
    ref.current.position.x = at[0] + Math.sin(clock.elapsedTime * speed) * 1.2;
    ref.current.position.y = at[1] + Math.sin(clock.elapsedTime * speed * 1.7) * 0.1;
  });
  const m = mat("#ffffff", { roughness: 1, emissive: new THREE.Color("#dfefff"), emissiveIntensity: 0.25 });
  return (
    <group ref={ref} position={at} scale={s}>
      {puffs.map((p, i) => (
        <mesh key={i} position={p.p} scale={[p.r * 1.2, p.r, p.r]} material={m}>
          <icosahedronGeometry args={[1, 0]} />
        </mesh>
      ))}
    </group>
  );
}

/** Pulau jauh: warna dicampur warna langit supaya terasa berjarak (perspektif udara). */
function PulauJauh({ at, s, seed }: { at: [number, number, number]; s: number; seed: number }) {
  const r = seeded(seed);
  const blobs = [0, 1, 2].map(() => ({
    p: [(r() - 0.5) * 1.6, 0.35 + r() * 0.3, (r() - 0.5) * 1.2] as [number, number, number],
    s: 0.3 + r() * 0.25,
  }));
  return (
    <group position={at} scale={s}>
      <mesh position={[0, -0.12, 0]} material={mat("#a9d89a")}>
        <cylinderGeometry args={[1.25, 1.2, 0.24, 7]} />
      </mesh>
      <mesh position={[0, -1.25, 0]} rotation={[Math.PI, seed, 0]} material={mat("#c2ab98")}>
        <coneGeometry args={[1.2, 2.1, 7]} />
      </mesh>
      {blobs.map((b, i) => (
        <group key={i} position={b.p}>
          <mesh position={[0, -0.2, 0]} material={mat("#b59a82")}>
            <cylinderGeometry args={[0.04, 0.06, 0.4, 5]} />
          </mesh>
          <mesh scale={b.s} material={mat(i % 2 ? "#9fd08a" : "#8fc47c")}>
            <icosahedronGeometry args={[1, 0]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Latar yang selalu berada di belakang pulau, ikut berputar bersama kamera. */
function Latar({ azimuth, reduceMotion, L }: { azimuth: React.RefObject<number>; reduceMotion: boolean; L: Layout }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (ref.current) ref.current.rotation.y = azimuth.current;
  });
  const R = Math.max(L.W, L.D) * 0.9 + 4;
  return (
    <group ref={ref}>
      {/* z negatif = di belakang pulau dari sudut kamera */}
      {/* Di proyeksi isometrik, benda yang lebih jauh tampak lebih tinggi; turunkan sebanding. */}
      <group position={[0, -R * 0.707, -R]}>
        <PulauJauh at={[-R * 0.78, -1.5, 0]} s={1.3} seed={11} />
        <PulauJauh at={[R * 0.82, 0.2, -2]} s={1} seed={23} />
        <PulauJauh at={[R * 0.3, -5.2, -4]} s={0.7} seed={5} />
        <Awan at={[-R * 0.4, 2.6, 0]} s={1.1} reduceMotion={reduceMotion} speed={0.12} />
        <Awan at={[R * 0.55, 3.4, -1]} s={0.9} reduceMotion={reduceMotion} speed={0.09} />
        <Awan at={[-R * 0.9, -4.2, -2]} s={1.2} reduceMotion={reduceMotion} speed={0.07} />
      </group>
      {/* Awan di bawah pulau, di depan */}
      <Awan at={[R * 0.45, -TEBING - 1.2, R * 0.4]} s={1.1} reduceMotion={reduceMotion} speed={0.1} />
      <Awan at={[-R * 0.5, -TEBING + 0.2, R * 0.2]} s={0.8} reduceMotion={reduceMotion} speed={0.13} />
    </group>
  );
}

// ── Cahaya ──────────────────────────────────────────────
function Cahaya({ L }: { L: Layout }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  const half = Math.max(L.W, L.D) * 0.75 + 1.5;
  useEffect(() => {
    const s = sun.current;
    if (!s) return;
    const cam = s.shadow.camera;
    cam.left = cam.bottom = -half;
    cam.right = cam.top = half;
    cam.near = 1;
    cam.far = 60;
    cam.updateProjectionMatrix();
    s.target.position.set(0, -1, 0);
    s.target.updateMatrixWorld();
  }, [half]);
  return (
    <>
      {/* Langit biru dari atas, pantulan rumput dari bawah */}
      <hemisphereLight args={["#d9eeff", "#7a8f4a", 1.35]} />
      {/* Matahari sore yang hangat, bayangan lembut */}
      <directionalLight
        ref={sun}
        position={[-7, 14, 9]}
        intensity={2.6}
        color="#fff0d2"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={4}
      />
      {/* Cahaya isi dari sisi berlawanan agar sisi tebing tidak gelap total */}
      <directionalLight position={[10, 4, -6]} intensity={0.55} color="#bcd8ff" />
      <ambientLight intensity={0.18} />
    </>
  );
}

function Isi(p: KebunProps & { azimuth: React.RefObject<number> }) {
  const L = useMemo(() => layout(p.cols, p.rows), [p.cols, p.rows]);
  const hourglass = useMemo(() => hourglassTexture(), []);
  const zTex = useMemo(() => zTexture(), []);
  const targets = useMemo(() => p.trees.map((t) => L.plotPos(t.plotIndex)), [p.trees, L]);
  const sleepAt = useMemo(() => new THREE.Vector3(L.saung.x - 0.1, 0.38, L.saung.z + 0.05), [L]);
  const island = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    // Pulau melayang naik-turun pelan.
    if (!p.reduceMotion && island.current) island.current.position.y = Math.sin(clock.elapsedTime * 0.55) * 0.07;
  });
  return (
    <>
      <Langit />
      <fog attach="fog" args={[LANGIT.tengah, 40, 90]} />
      <Cahaya L={L} />
      <Latar azimuth={p.azimuth} reduceMotion={p.reduceMotion} L={L} />
      <group ref={island}>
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
      </group>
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
        gl.toneMappingExposure = 1.05;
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
