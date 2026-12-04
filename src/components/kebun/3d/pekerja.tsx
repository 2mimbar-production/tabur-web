"use client";

/**
 * Pekerja kebun: karakter low poly bergaya kotak (kepala kubus, janggut, caping, rompi,
 * sabuk, sepatu bot), seperti acuan karakter low poly. Gerak dibuat tegas dan sedikit
 * memantul, cocok untuk karakter low poly:
 *
 * - Jalan: langkah kaki-tangan berlawanan, badan memantul dan sedikit miring, kepala
 *   menahan goyang, berbelok halus ke arah tujuan.
 * - Mencangkul: ancang-ancang (tangan naik, badan condong ke belakang), hentakan cepat,
 *   badan memampat sesaat dan debu tanah terlempar.
 * - Menyiram: gembor diangkat dan dimiringkan, tetes air jatuh ke pangkal pohon.
 * - Diam: bernapas, menoleh kiri-kanan.
 * - Tidur: berbaring di saung, dada naik-turun, Z melayang.
 * - Bangun: duduk, melompat dengan regang-mampat, merentangkan tangan, lalu kembali bekerja.
 */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { kebun } from "@/config/kebun";
import { clamp01, easeInCubic, easeInOut, easeOutBack, easeOutCubic, lerpAngle, mat } from "./bahan";

type Mode = "jalan" | "cangkul" | "siram" | "diam" | "tidur" | "bangun";

type Rig = {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  hoe: THREE.Group;
  can: THREE.Group;
};

const C = {
  kulit: "#f0b48c",
  kulitGelap: "#d99872",
  janggut: "#5a3b26",
  alis: "#4a2f1d",
  mata: "#2a2522",
  baju: "#f0c14b",
  bajuGelap: "#d9a73a",
  rompi: "#5d6a4f",
  celana: "#5a4a3c",
  sabuk: "#6b4428",
  gesper: "#e2ddcf",
  bot: "#6e452a",
  caping: "#e3bf6a",
  capingGelap: "#c79f4c",
  gagang: "#9a6a3c",
  besi: "#9aa3a8",
  gembor: "#3f9be0",
};

function Box({
  s,
  p,
  c,
  r,
}: {
  s: [number, number, number];
  p: [number, number, number];
  c: string;
  r?: [number, number, number];
}) {
  return (
    <mesh position={p} rotation={r} castShadow material={mat(c)}>
      <boxGeometry args={s} />
    </mesh>
  );
}

/** Model karakter (satuan ±1 tinggi, diskalakan di luar). Pivot sendi di bahu & pinggul. */
function Model({ rig }: { rig: React.RefObject<Partial<Rig>> }) {
  const set = (k: keyof Rig) => (o: THREE.Group | null) => {
    if (o) rig.current[k] = o as never;
  };
  return (
    <group ref={set("body")}>
      {/* Kaki: pivot di pinggul */}
      {(["legL", "legR"] as const).map((k, i) => (
        <group key={k} ref={set(k)} position={[i ? 0.085 : -0.085, 0.4, 0]}>
          <Box s={[0.14, 0.3, 0.15]} p={[0, -0.15, 0]} c={C.celana} />
          <Box s={[0.155, 0.11, 0.21]} p={[0, -0.35, 0.025]} c={C.bot} />
          <Box s={[0.16, 0.03, 0.22]} p={[0, -0.395, 0.025]} c="#4a2e1b" />
        </group>
      ))}
      {/* Badan */}
      <Box s={[0.38, 0.36, 0.25]} p={[0, 0.6, 0]} c={C.baju} />
      <Box s={[0.385, 0.08, 0.255]} p={[0, 0.445, 0]} c={C.sabuk} />
      <Box s={[0.08, 0.06, 0.02]} p={[0, 0.445, 0.13]} c={C.gesper} />
      {/* Rompi & tali */}
      <Box s={[0.1, 0.3, 0.02]} p={[-0.11, 0.61, 0.127]} c={C.rompi} />
      <Box s={[0.1, 0.3, 0.02]} p={[0.11, 0.61, 0.127]} c={C.rompi} />
      <Box s={[0.39, 0.3, 0.02]} p={[0, 0.61, -0.127]} c={C.rompi} />
      <Box s={[0.1, 0.08, 0.03]} p={[0.1, 0.52, 0.14]} c="#8a6a45" />
      {/* Lengan: pivot di bahu */}
      {(["armL", "armR"] as const).map((k, i) => (
        <group key={k} ref={set(k)} position={[i ? 0.235 : -0.235, 0.74, 0]}>
          <Box s={[0.12, 0.14, 0.14]} p={[0, -0.04, 0]} c={C.bajuGelap} />
          <Box s={[0.1, 0.2, 0.11]} p={[0, -0.2, 0]} c={C.kulit} />
          <Box s={[0.115, 0.1, 0.12]} p={[0, -0.33, 0.005]} c={C.kulitGelap} />
          {i === 1 && (
            <>
              {/* Cangkul di tangan kanan */}
              <group ref={set("hoe")} position={[0, -0.33, 0.02]}>
                <Box s={[0.035, 0.035, 0.62]} p={[0, 0, 0.2]} c={C.gagang} />
                <Box s={[0.14, 0.02, 0.12]} p={[0, -0.06, 0.5]} c={C.besi} r={[0.4, 0, 0]} />
              </group>
              {/* Gembor (penyiram) */}
              <group ref={set("can")} position={[0, -0.38, 0.06]}>
                <Box s={[0.13, 0.12, 0.17]} p={[0, -0.02, 0.06]} c={C.gembor} />
                <Box s={[0.03, 0.03, 0.16]} p={[0, 0.02, 0.2]} c={C.gembor} r={[-0.5, 0, 0]} />
                <Box s={[0.05, 0.05, 0.02]} p={[0, 0.06, 0.27]} c="#2f7fbf" />
              </group>
            </>
          )}
        </group>
      ))}
      {/* Kepala: pivot di leher */}
      <group ref={set("head")} position={[0, 0.79, 0]}>
        <Box s={[0.32, 0.3, 0.3]} p={[0, 0.15, 0]} c={C.kulit} />
        {/* Telinga */}
        <Box s={[0.04, 0.08, 0.06]} p={[-0.175, 0.15, 0]} c={C.kulitGelap} />
        <Box s={[0.04, 0.08, 0.06]} p={[0.175, 0.15, 0]} c={C.kulitGelap} />
        {/* Janggut & kumis */}
        <Box s={[0.33, 0.13, 0.07]} p={[0, 0.03, 0.135]} c={C.janggut} />
        <Box s={[0.24, 0.07, 0.06]} p={[0, -0.05, 0.12]} c={C.janggut} />
        <Box s={[0.2, 0.04, 0.03]} p={[0, 0.1, 0.165]} c={C.janggut} />
        <Box s={[0.33, 0.1, 0.22]} p={[0, 0.04, 0.02]} c={C.janggut} />
        {/* Hidung, mata, alis */}
        <Box s={[0.06, 0.08, 0.06]} p={[0, 0.15, 0.17]} c={C.kulitGelap} />
        <Box s={[0.045, 0.045, 0.01]} p={[-0.075, 0.2, 0.152]} c={C.mata} />
        <Box s={[0.045, 0.045, 0.01]} p={[0.075, 0.2, 0.152]} c={C.mata} />
        <Box s={[0.08, 0.025, 0.02]} p={[-0.075, 0.25, 0.155]} c={C.alis} />
        <Box s={[0.08, 0.025, 0.02]} p={[0.075, 0.25, 0.155]} c={C.alis} />
        {/* Caping low poly */}
        <mesh position={[0, 0.355, 0]} castShadow material={mat(C.caping)}>
          <coneGeometry args={[0.36, 0.16, 8]} />
        </mesh>
        <mesh position={[0, 0.28, 0]} castShadow material={mat(C.capingGelap)}>
          <cylinderGeometry args={[0.36, 0.36, 0.02, 8]} />
        </mesh>
        <Box s={[0.33, 0.04, 0.31]} p={[0, 0.3, 0]} c={C.capingGelap} />
      </group>
    </group>
  );
}

export function Pekerja({
  targets,
  sleepAt,
  asleep,
  wake,
  reduceMotion,
  zTex,
}: {
  targets: THREE.Vector3[];
  /** Titik tidur (lantai saung). */
  sleepAt: THREE.Vector3;
  asleep: boolean;
  wake: boolean;
  reduceMotion: boolean;
  zTex: THREE.Texture;
}) {
  const rig = useRef<Partial<Rig>>({});
  const root = useRef<THREE.Group>(null);
  const zs = useRef<THREE.Group>(null);
  const drops = useRef<THREE.Group>(null);
  const dust = useRef<THREE.Group>(null);
  const S = useRef({
    mode: (asleep ? "tidur" : "diam") as Mode,
    t: 0,
    phase: 0,
    goal: new THREE.Vector3(),
    face: 0,
    tree: new THREE.Vector3(),
    strikes: 0,
    task: 0,
  });

  const list = useMemo(() => (targets.length ? targets : [new THREE.Vector3(0, 0, 0)]), [targets]);

  const pickGoal = () => {
    const s = S.current;
    const p = list[Math.floor(Math.random() * list.length)]!;
    s.tree.copy(p);
    // Berdiri di depan pohon (sisi yang menghadap kamera), sedikit menyamping.
    const side = Math.random() < 0.5 ? -1 : 1;
    s.goal.set(p.x + side * 0.2, 0, p.z + 0.5);
  };

  const setMode = (m: Mode) => {
    const s = S.current;
    s.mode = m;
    s.t = 0;
  };

  useEffect(() => {
    const s = S.current;
    const r = root.current;
    if (!r) return;
    if (asleep) {
      setMode("tidur");
      r.position.set(sleepAt.x, sleepAt.y, sleepAt.z);
      if (wake) {
        const id = setTimeout(() => setMode("bangun"), 1400);
        return () => clearTimeout(id);
      }
    } else {
      pickGoal();
      r.position.set(s.goal.x - 0.8, 0, s.goal.z + 0.3);
      setMode(reduceMotion ? "diam" : "jalan");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asleep, wake, sleepAt, reduceMotion]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const time = state.clock.elapsedTime;
    const s = S.current;
    const g = rig.current;
    const r = root.current;
    if (!r || !g.body || !g.head || !g.armL || !g.armR || !g.legL || !g.legR || !g.hoe || !g.can) return;
    s.t += dt;

    // Pose dasar setiap frame, lalu tiap mode menimpa bagian yang perlu.
    g.body.position.set(0, 0, 0);
    g.body.rotation.set(0, 0, 0);
    g.body.scale.set(1, 1, 1);
    g.head.rotation.set(0, 0, 0);
    g.armL.rotation.set(0, 0, 0.08);
    g.armR.rotation.set(0, 0, -0.08);
    g.legL.rotation.set(0, 0, 0);
    g.legR.rotation.set(0, 0, 0);
    g.hoe.visible = s.task === 0;
    g.can.visible = s.task === 1;
    g.can.rotation.set(0, 0, 0);
    if (zs.current) zs.current.visible = false;
    if (drops.current) drops.current.visible = false;
    if (dust.current) dust.current.visible = false;

    const breathe = Math.sin(time * 2.2) * 0.012;

    switch (s.mode) {
      case "tidur": {
        // Berbaring miring di lantai saung, dada naik-turun.
        r.position.set(sleepAt.x, sleepAt.y, sleepAt.z);
        r.rotation.set(0, 0.5, 0);
        g.body.rotation.set(0, 0, Math.PI / 2);
        g.body.position.set(0.42, 0.13, 0);
        g.body.scale.set(1, 1 + breathe * 2, 1 + breathe * 3);
        g.armR.rotation.set(0, 0, -0.4);
        g.legL.rotation.set(0.25, 0, 0);
        g.legR.rotation.set(-0.15, 0, 0);
        g.hoe.visible = g.can.visible = false;
        if (zs.current && !reduceMotion) {
          zs.current.visible = true;
          zs.current.children.forEach((z, i) => {
            const k = (time * 0.45 + i * 0.5) % 1;
            z.position.set(sleepAt.x + 0.1 + k * 0.35, sleepAt.y + 0.45 + k * 0.6, sleepAt.z + Math.sin(k * 6) * 0.06);
            z.scale.setScalar(0.12 + k * 0.14);
            ((z as THREE.Sprite).material as THREE.SpriteMaterial).opacity = Math.min(1, (1 - k) * 2);
          });
        } else if (zs.current) {
          zs.current.visible = true;
          zs.current.children.forEach((z, i) => {
            z.position.set(sleepAt.x + 0.15 + i * 0.2, sleepAt.y + 0.6 + i * 0.25, sleepAt.z);
            z.scale.setScalar(0.18);
          });
        }
        break;
      }
      case "bangun": {
        // 0–0.6 duduk, 0.6–1.1 lompat (regang), 1.1–1.3 mendarat (mampat), 1.3–2.1 merentang.
        const T = s.t;
        r.position.set(sleepAt.x, sleepAt.y, sleepAt.z);
        r.rotation.y = lerpAngle(0.5, 0.2, clamp01(T / 0.6));
        if (T < 0.6) {
          const k = easeOutCubic(T / 0.6);
          g.body.rotation.z = (Math.PI / 2) * (1 - k);
          g.body.position.set(0.42 * (1 - k), 0.13 * (1 - k), 0);
        } else if (T < 1.1) {
          const k = (T - 0.6) / 0.5;
          r.position.y = sleepAt.y + Math.sin(k * Math.PI) * 0.32;
          g.body.scale.set(0.94, 1.1, 0.94);
          g.armL.rotation.z = 0.9;
          g.armR.rotation.z = -0.9;
          g.legL.rotation.x = -0.3;
          g.legR.rotation.x = 0.3;
        } else if (T < 1.3) {
          const k = (T - 1.1) / 0.2;
          const sq = Math.sin(k * Math.PI) * 0.14;
          g.body.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);
        } else if (T < 2.1) {
          const k = easeInOut(clamp01((T - 1.3) / 0.8));
          const up = Math.sin(k * Math.PI);
          g.armL.rotation.set(0, 0, 0.08 + up * 2.6);
          g.armR.rotation.set(0, 0, -0.08 - up * 2.6);
          g.body.rotation.x = -up * 0.12;
          g.head.rotation.x = -up * 0.25;
        } else {
          pickGoal();
          setMode("jalan");
        }
        break;
      }
      case "jalan": {
        const d = new THREE.Vector3().subVectors(s.goal, r.position);
        d.y = 0;
        const dist = d.length();
        if (dist < 0.04) {
          // Hadapkan ke pohon, lalu bekerja.
          s.task = Math.random() < 0.5 ? 0 : 1;
          s.strikes = 0;
          setMode(s.task === 0 ? "cangkul" : "siram");
          break;
        }
        d.normalize();
        const speed = kebun.pekerja.kecepatan * Math.min(1, 0.4 + s.t * 2); // mulai pelan
        r.position.addScaledVector(d, Math.min(dist, dt * speed));
        s.face = lerpAngle(s.face, Math.atan2(d.x, d.z), Math.min(1, dt * 10));
        r.rotation.set(0, s.face, 0);
        s.phase += dt * kebun.pekerja.langkahPerDetik * Math.PI;
        const sw = Math.sin(s.phase);
        g.legL.rotation.x = sw * 0.6;
        g.legR.rotation.x = -sw * 0.6;
        g.armL.rotation.x = -sw * 0.55;
        g.armR.rotation.x = sw * 0.45;
        g.body.position.y = Math.abs(Math.cos(s.phase)) * 0.045;
        g.body.rotation.z = sw * 0.04;
        g.body.rotation.x = 0.06;
        g.head.rotation.z = -sw * 0.04; // kepala menahan goyang
        r.position.y = THREE.MathUtils.damp(r.position.y, 0, 10, dt); // turun dari saung
        break;
      }
      case "cangkul": {
        // Menghadap pohon.
        const to = Math.atan2(s.tree.x - r.position.x, s.tree.z - r.position.z);
        s.face = lerpAngle(s.face, to, Math.min(1, dt * 8));
        r.rotation.set(0, s.face, 0);
        const cycle = 0.95;
        const k = (s.t % cycle) / cycle;
        let arm: number; // rotasi x kedua lengan (negatif = ke atas/depan)
        let lean: number;
        let squash = 0;
        if (k < 0.5) {
          // Ancang-ancang: lengan naik ke atas kepala, badan condong ke belakang.
          const e = easeOutCubic(k / 0.5);
          arm = -0.5 - e * 2.3;
          lean = -0.12 * e;
        } else if (k < 0.62) {
          // Hentakan cepat ke tanah.
          const e = easeInCubic((k - 0.5) / 0.12);
          arm = -2.8 + e * 2.3;
          lean = -0.12 + e * 0.34;
        } else {
          // Tertahan sesaat, badan memampat, debu terlempar.
          const e = (k - 0.62) / 0.38;
          arm = -0.5;
          lean = 0.22 * (1 - easeOutCubic(e));
          squash = Math.sin(clamp01(e * 3) * Math.PI) * 0.07;
          if (dust.current) {
            dust.current.visible = true;
            dust.current.children.forEach((p, i) => {
              const a = (i / dust.current!.children.length) * Math.PI * 2;
              const q = easeOutCubic(e);
              p.position.set(
                Math.cos(a) * 0.08 + Math.cos(a) * q * 0.25,
                0.04 + Math.sin(q * Math.PI) * 0.18,
                0.55 + Math.sin(a) * q * 0.2,
              );
              p.scale.setScalar(0.04 * (1 - q) + 0.005);
            });
          }
        }
        g.armL.rotation.set(arm, 0, 0.25);
        g.armR.rotation.set(arm, 0, -0.25);
        g.hoe.rotation.set(-0.3, 0, 0);
        g.body.rotation.x = lean;
        g.body.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
        g.legL.rotation.x = -0.15;
        g.legR.rotation.x = 0.25;
        if (s.t > cycle * kebun.pekerja.ayunanCangkul) setMode("diam");
        break;
      }
      case "siram": {
        const to = Math.atan2(s.tree.x - r.position.x, s.tree.z - r.position.z);
        s.face = lerpAngle(s.face, to, Math.min(1, dt * 8));
        r.rotation.set(0, s.face, 0);
        const T = s.t;
        const dur = kebun.pekerja.lamaSiramDetik;
        const raise = easeOutBack(clamp01(T / 0.45));
        const lower = easeInOut(clamp01((T - (dur - 0.4)) / 0.4));
        const up = raise * (1 - lower);
        g.armR.rotation.set(-1.25 * up, 0, -0.08);
        g.armL.rotation.set(-0.3 * up, 0, 0.12);
        // Gembor dimiringkan, sedikit bergoyang saat menuang.
        g.can.rotation.set(0.9 * up + Math.sin(time * 6) * 0.06 * up, 0, 0);
        g.body.rotation.x = 0.08 * up;
        g.body.scale.y = 1 + breathe;
        if (drops.current && up > 0.8) {
          drops.current.visible = true;
          drops.current.children.forEach((dr, i) => {
            const q = (time * 1.8 + i * 0.2) % 1;
            dr.position.set((i % 2 ? 0.03 : -0.03) + 0.2, 0.42 - q * 0.42, 0.62 + q * 0.05);
            dr.scale.setScalar(0.022 * (1 - q * 0.4));
          });
        }
        if (T > dur) setMode("diam");
        break;
      }
      case "diam": {
        r.rotation.set(0, s.face, 0);
        g.body.scale.y = 1 + breathe;
        // Menoleh kiri-kanan dengan jeda.
        const look = Math.sin(s.t * 2.4);
        g.head.rotation.y = Math.abs(look) > 0.4 ? Math.sign(look) * 0.45 : look * 0.45;
        g.armL.rotation.z = 0.12 + breathe * 3;
        g.armR.rotation.z = -0.12 - breathe * 3;
        if (!reduceMotion && s.t > kebun.pekerja.jedaDiamDetik) {
          pickGoal();
          setMode("jalan");
        }
        break;
      }
    }
  });

  return (
    <>
      <group ref={root} scale={0.74}>
        <Model rig={rig} />
        <group ref={drops}>
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} material={mat("#8fd3f7", { roughness: 0.2 })}>
              <icosahedronGeometry args={[1, 0]} />
            </mesh>
          ))}
        </group>
        <group ref={dust}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <mesh key={i} material={mat(i % 2 ? "#9c6a3d" : "#b98a5a")}>
              <boxGeometry args={[1, 1, 1]} />
            </mesh>
          ))}
        </group>
      </group>
      <group ref={zs}>
        {[0, 1].map((i) => (
          <sprite key={i} scale={[0.2, 0.2, 1]}>
            <spriteMaterial map={zTex} transparent depthTest={false} />
          </sprite>
        ))}
      </group>
    </>
  );
}
