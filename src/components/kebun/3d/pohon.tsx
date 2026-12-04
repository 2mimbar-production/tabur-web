"use client";

/**
 * Pohon karya, low poly seperti acuan "Nature Tree Pack": tajuk gerombol bulat, kubus,
 * telur, dan cemara bertingkat (bentuk "round" divariasikan per jenis), palem dengan
 * pelepah menjuntai, anggur di para-para, dan tanaman merambat di tanah.
 * Buah perak/emas, lencana menunggu, animasi tumbuh (elastis), goyang angin.
 */
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { kebun } from "@/config/kebun";
import type { TreeView } from "@/features/kebun/service";
import { clamp01, easeOutElastic, hashStr, mat, seeded, shade, woodMat } from "./bahan";

type V3 = [number, number, number];

const GEO = {
  ico0: new THREE.IcosahedronGeometry(1, 0),
  ico1: new THREE.IcosahedronGeometry(1, 1),
  box: new THREE.BoxGeometry(1, 1, 1),
  fruit: new THREE.IcosahedronGeometry(1, 0),
};

function fruitMaterial(t: TreeView) {
  if (t.award === "perak") return mat(kebun.buah.perak, { metalness: 0.85, roughness: 0.25 });
  if (t.award === "emas")
    return mat(kebun.buah.emas, {
      metalness: 0.55,
      roughness: 0.28,
      emissive: new THREE.Color("#a77200"),
      emissiveIntensity: 0.6,
    });
  return mat(t.type.fruitColor, { roughness: 0.55 });
}

function Fruits({ t, at, r }: { t: TreeView; at: V3[]; r: number }) {
  const m = fruitMaterial(t);
  return (
    <>
      {at.map((p, i) => (
        <mesh key={i} position={p} scale={r} geometry={GEO.fruit} material={m} castShadow />
      ))}
    </>
  );
}

const trunk = () => woodMat("#8a5a33");

/** Titik buah di permukaan tajuk (berbenih). */
function fruitPoints(seed: number, n: number, center: V3, rad: V3): V3[] {
  const r = seeded(seed);
  return Array.from({ length: n }, () => {
    const a = r() * Math.PI * 2;
    const y = (r() - 0.35) * 0.9;
    const k = Math.sqrt(1 - Math.min(0.9, y * y));
    return [center[0] + Math.cos(a) * rad[0] * k, center[1] + y * rad[1], center[2] + Math.sin(a) * rad[2] * k];
  });
}

type RoundVariant = "gerombol" | "kubus" | "telur" | "cemara";
const ROUND: RoundVariant[] = ["gerombol", "kubus", "telur", "cemara"];

/** Bentuk tajuk untuk jenis "round" dipilih tetap per jenis, supaya tiap jenis mudah dikenali. */
export function roundVariant(slug: string): RoundVariant {
  return ROUND[hashStr(slug) % ROUND.length]!;
}

function Round({ t, canopy }: { t: TreeView; canopy: React.RefObject<THREE.Group | null> }) {
  const leaf = t.type.leafColor;
  const light = shade(leaf, 0.08);
  const dark = shade(leaf, -0.06);
  const v = roundVariant(t.type.slug);
  const seed = hashStr(t.id);
  switch (v) {
    case "kubus":
      return (
        <>
          <mesh position={[0, 0.28, 0]} castShadow material={trunk()}>
            <boxGeometry args={[0.13, 0.56, 0.13]} />
          </mesh>
          <group ref={canopy}>
            <mesh
              position={[0, 0.78, 0]}
              scale={[0.62, 0.56, 0.62]}
              geometry={GEO.box}
              material={mat(leaf)}
              castShadow
              receiveShadow
            />
            <mesh
              position={[0.08, 1.11, -0.05]}
              scale={[0.4, 0.2, 0.4]}
              geometry={GEO.box}
              material={mat(light)}
              castShadow
            />
            <mesh
              position={[0.32, 0.86, 0.12]}
              scale={[0.14, 0.16, 0.14]}
              geometry={GEO.box}
              material={mat(light)}
              castShadow
            />
            <Fruits
              t={t}
              r={0.06}
              at={[
                [0.32, 0.7, 0.2],
                [-0.2, 0.62, 0.32],
                [0.1, 0.9, 0.32],
                [-0.32, 0.88, -0.1],
              ]}
            />
          </group>
        </>
      );
    case "telur":
      return (
        <>
          <mesh position={[0, 0.3, 0]} castShadow material={trunk()}>
            <cylinderGeometry args={[0.05, 0.08, 0.6, 5]} />
          </mesh>
          <group ref={canopy}>
            <mesh
              position={[0, 0.95, 0]}
              scale={[0.34, 0.58, 0.34]}
              geometry={GEO.ico1}
              material={mat(leaf)}
              castShadow
              receiveShadow
            />
            <mesh
              position={[0.2, 0.7, 0.12]}
              scale={[0.2, 0.3, 0.2]}
              geometry={GEO.ico1}
              material={mat(dark)}
              castShadow
            />
            <Fruits t={t} r={0.055} at={fruitPoints(seed, 5, [0, 0.95, 0], [0.34, 0.5, 0.34])} />
          </group>
        </>
      );
    case "cemara":
      return (
        <>
          <mesh position={[0, 0.15, 0]} castShadow material={trunk()}>
            <cylinderGeometry args={[0.06, 0.08, 0.3, 5]} />
          </mesh>
          <group ref={canopy}>
            {[
              [0.32, 0.44, 0.46],
              [0.65, 0.36, 0.38],
              [0.94, 0.28, 0.28],
              [1.18, 0.22, 0.17],
            ].map(([y, h, r], i) => (
              <mesh
                key={i}
                position={[0, y, 0]}
                rotation={[0, i * 0.5, 0]}
                castShadow
                receiveShadow
                material={mat(i % 2 ? light : leaf)}
              >
                <coneGeometry args={[r, h! * 1.4, 7]} />
              </mesh>
            ))}
            <Fruits
              t={t}
              r={0.05}
              at={[
                [0.34, 0.3, 0.12],
                [-0.2, 0.58, 0.24],
                [0.18, 0.86, -0.15],
                [-0.28, 0.32, -0.2],
              ]}
            />
          </group>
        </>
      );
    default:
      return (
        <>
          <mesh position={[0, 0.3, 0]} castShadow material={trunk()}>
            <cylinderGeometry args={[0.06, 0.1, 0.6, 5]} />
          </mesh>
          <mesh position={[0.1, 0.55, 0]} rotation={[0, 0, -0.9]} castShadow material={trunk()}>
            <cylinderGeometry args={[0.025, 0.04, 0.26, 4]} />
          </mesh>
          <group ref={canopy}>
            <mesh
              position={[0, 0.86, 0]}
              scale={0.38}
              rotation={[0.3, 0.2, 0]}
              geometry={GEO.ico0}
              material={mat(light)}
              castShadow
              receiveShadow
            />
            <mesh
              position={[0.24, 0.7, 0.1]}
              scale={0.27}
              rotation={[0.6, 0.1, 0]}
              geometry={GEO.ico0}
              material={mat(leaf)}
              castShadow
            />
            <mesh
              position={[-0.22, 0.72, -0.06]}
              scale={0.29}
              rotation={[0.1, 0.8, 0]}
              geometry={GEO.ico0}
              material={mat(leaf)}
              castShadow
            />
            <mesh
              position={[0.02, 0.66, 0.26]}
              scale={0.24}
              rotation={[0.9, 0.4, 0]}
              geometry={GEO.ico0}
              material={mat(dark)}
              castShadow
            />
            <Fruits t={t} r={0.06} at={fruitPoints(seed, 6, [0, 0.8, 0], [0.4, 0.3, 0.4])} />
          </group>
        </>
      );
  }
}

function Palm({ t, canopy }: { t: TreeView; canopy: React.RefObject<THREE.Group | null> }) {
  const leaf = t.type.leafColor;
  const light = shade(leaf, 0.1);
  const segs = 5;
  return (
    <>
      {Array.from({ length: segs }, (_, s) => (
        <mesh
          key={s}
          position={[Math.sin(s * 0.35) * 0.06, 0.1 + s * 0.2, 0]}
          rotation={[0, s * 0.4, -0.06]}
          castShadow
          material={woodMat(s % 2 ? "#a06f42" : "#8f6038")}
        >
          <cylinderGeometry args={[0.065 - s * 0.004, 0.085 - s * 0.004, 0.21, 6]} />
        </mesh>
      ))}
      <group ref={canopy} position={[0.08, 1.06, 0]}>
        {Array.from({ length: 8 }, (_, k) => (
          <group key={k} rotation={[0, (k * Math.PI * 2) / 8, 0]}>
            {/* Pelepah dua ruas yang menjuntai */}
            <mesh position={[0.2, 0.04, 0]} rotation={[0, 0, -0.25]} castShadow material={mat(k % 2 ? leaf : light)}>
              <boxGeometry args={[0.4, 0.025, 0.17]} />
            </mesh>
            <mesh position={[0.5, -0.1, 0]} rotation={[0, 0, -0.75]} castShadow material={mat(k % 2 ? light : leaf)}>
              <boxGeometry args={[0.3, 0.022, 0.13]} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.03, 0]} scale={0.09} geometry={GEO.ico0} material={mat("#c9a24a")} />
        <Fruits
          t={t}
          r={0.05}
          at={[
            [0.06, -0.08, 0.06],
            [-0.06, -0.09, 0.05],
            [0.07, -0.1, -0.06],
            [-0.05, -0.12, -0.05],
            [0, -0.15, 0.02],
          ]}
        />
      </group>
    </>
  );
}

function Vine({ t, canopy }: { t: TreeView; canopy: React.RefObject<THREE.Group | null> }) {
  const leaf = t.type.leafColor;
  const light = shade(leaf, 0.08);
  const w = woodMat("#8a5a33");
  const wh = woodMat("#8a5a33", "h");
  const grapes: V3[] = [];
  for (const cx of [-0.18, 0.14])
    for (const [x, y, z] of [
      [0, 0.7, 0],
      [-0.045, 0.69, 0.04],
      [0.045, 0.69, 0.04],
      [0, 0.62, 0.03],
      [-0.03, 0.56, 0.03],
      [0.025, 0.56, 0.02],
      [0, 0.5, 0.02],
    ] as V3[])
      grapes.push([cx + x, y, z + 0.08]);
  return (
    <>
      {[-0.34, 0.34].map((x) => (
        <mesh key={x} position={[x, 0.43, 0]} castShadow material={w}>
          <boxGeometry args={[0.06, 0.86, 0.06]} />
        </mesh>
      ))}
      <mesh position={[0, 0.86, 0]} castShadow material={wh}>
        <boxGeometry args={[0.84, 0.05, 0.05]} />
      </mesh>
      <mesh position={[0, 0.6, 0]} castShadow material={wh}>
        <boxGeometry args={[0.7, 0.035, 0.035]} />
      </mesh>
      <group ref={canopy}>
        {[-0.3, -0.12, 0.06, 0.24, 0.36].map((x, i) => (
          <mesh
            key={i}
            position={[x, 0.92 + (i % 2) * 0.05, i % 2 ? 0.05 : -0.05]}
            rotation={[i, i * 0.7, 0]}
            scale={[0.17, 0.13, 0.17]}
            geometry={GEO.ico0}
            material={mat(i % 2 ? leaf : light)}
            castShadow
          />
        ))}
        <mesh position={[-0.34, 0.68, 0.05]} scale={0.13} geometry={GEO.ico0} material={mat(leaf)} castShadow />
        <mesh position={[0.34, 0.66, -0.05]} scale={0.13} geometry={GEO.ico0} material={mat(light)} castShadow />
        <Fruits t={t} r={0.045} at={grapes} />
      </group>
    </>
  );
}

function Ground({ t, canopy }: { t: TreeView; canopy: React.RefObject<THREE.Group | null> }) {
  const leaf = t.type.leafColor;
  const light = shade(leaf, 0.08);
  const fm = fruitMaterial(t);
  const big = t.type.fruitColor !== "#2b2b2b" && !t.type.slug.includes("sawi");
  return (
    <group ref={canopy}>
      {(
        [
          [0.26, 0],
          [0.08, 0.26],
          [-0.24, 0.12],
          [-0.18, -0.2],
          [0.14, -0.25],
        ] as [number, number][]
      ).map(([x, z], i) => (
        <mesh
          key={i}
          position={[x, 0.08, z]}
          rotation={[0, i, 0]}
          scale={[0.22, 0.09, 0.22]}
          geometry={GEO.ico0}
          material={mat(i % 2 ? leaf : light)}
          castShadow
          receiveShadow
        />
      ))}
      {big
        ? (
            [
              [-0.1, 0.12, 0.08, 0.17],
              [0.16, 0.1, -0.08, 0.14],
            ] as [number, number, number, number][]
          ).map(([x, y, z, r], i) => (
            <group key={i} position={[x, y, z]}>
              {/* Labu bersegi: beberapa ruas pipih */}
              {[0, 1, 2, 3].map((s) => (
                <mesh
                  key={s}
                  rotation={[0, (s * Math.PI) / 4, 0]}
                  scale={[r, r * 0.8, r * 0.55]}
                  material={fm}
                  castShadow
                >
                  <sphereGeometry args={[1, 7, 5]} />
                </mesh>
              ))}
              <mesh position={[0, r * 0.85, 0]} material={mat("#4f7a1f")}>
                <cylinderGeometry args={[0.018, 0.026, 0.08, 4]} />
              </mesh>
            </group>
          ))
        : [0, 1, 2, 3, 4].map((i) => (
            <group key={i} position={[Math.cos(i * 1.3) * 0.2, 0, Math.sin(i * 1.3) * 0.2]}>
              <mesh position={[0, 0.18, 0]} material={mat(leaf)} castShadow>
                <cylinderGeometry args={[0.012, 0.016, 0.36, 4]} />
              </mesh>
              <mesh position={[0, 0.38, 0]} scale={0.045} geometry={GEO.fruit} material={fm} castShadow />
            </group>
          ))}
    </group>
  );
}

export function Pohon({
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
  const root = useRef<THREE.Group>(null);
  const canopy = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);
  const sparks = useRef<THREE.Group>(null);
  const badge = useRef<THREE.Sprite>(null);
  const ring = useRef<THREE.Mesh>(null);
  const phase = useMemo(() => (hashStr(t.id) % 628) / 100, [t.id]);
  const [startsSmall] = useState(grow && !reduceMotion);
  const growT = useRef(startsSmall ? 0 : 1);

  useFrame((state, rawDt) => {
    const g = root.current;
    if (!g) return;
    const dt = Math.min(rawDt, 0.05);
    const time = state.clock.elapsedTime;
    if (growT.current < 1) {
      growT.current = clamp01(growT.current + dt * 0.7);
      const k = easeOutElastic(growT.current);
      g.scale.set(
        Math.max(0.01, k),
        Math.max(0.01, k * (1 + Math.sin(growT.current * Math.PI) * 0.15)),
        Math.max(0.01, k),
      );
    }
    if (reduceMotion) return;
    if (canopy.current) {
      // Goyang angin: tajuk saja, batang diam.
      canopy.current.rotation.z = Math.sin(time * 1.2 + phase) * 0.035;
      canopy.current.rotation.x = Math.sin(time * 0.9 + phase * 1.3) * 0.02;
    }
    if (halo.current) (halo.current.material as THREE.MeshBasicMaterial).opacity = 0.14 + Math.sin(time * 2) * 0.05;
    if (sparks.current)
      sparks.current.children.forEach((s, i) => {
        const a = time * 0.8 + i * 1.57;
        s.position.set(Math.cos(a) * 0.55, 0.85 + Math.sin(time * 1.5 + i) * 0.2, Math.sin(a) * 0.55);
        s.rotation.y = time * 2;
      });
    if (badge.current) badge.current.position.y = 1.45 + Math.sin(time * 2.2 + phase) * 0.05;
    if (ring.current) ring.current.rotation.z = time * 0.8;
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!onSelect || e.delta > 6) return;
    e.stopPropagation();
    onSelect(t.id);
  };

  return (
    <group position={[position.x, 0.07, position.z]}>
      {selected && (
        <mesh ref={ring} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.4, 0.47, 6]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      )}
      <group
        ref={root}
        scale={startsSmall ? 0.01 : 1}
        onClick={handleClick}
        onPointerOver={(e) => {
          if (!onSelect) return;
          e.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => (document.body.style.cursor = "")}
      >
        {t.type.shape === "palm" ? (
          <Palm t={t} canopy={canopy} />
        ) : t.type.shape === "vine" ? (
          <Vine t={t} canopy={canopy} />
        ) : t.type.shape === "ground" ? (
          <Ground t={t} canopy={canopy} />
        ) : (
          <Round t={t} canopy={canopy} />
        )}
        {t.award === "emas" && (
          <>
            <mesh ref={halo} position={[0, 0.75, 0]}>
              <sphereGeometry args={[0.72, 10, 7]} />
              <meshBasicMaterial color="#ffe27a" transparent opacity={0.18} depthWrite={false} />
            </mesh>
            <pointLight color="#ffd54a" intensity={1.8} distance={2.4} position={[0, 0.9, 0]} />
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
      </group>
      {t.reviewStatus === "menunggu" && (
        <sprite ref={badge} position={[0.28, 1.45, 0.28]} scale={[0.34, 0.34, 1]}>
          <spriteMaterial map={hourglass} depthTest={false} />
        </sprite>
      )}
    </group>
  );
}
