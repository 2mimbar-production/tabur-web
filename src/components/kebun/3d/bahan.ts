/**
 * Bahan bersama Kebun Tabur 3D: material flat-shaded (gaya low poly), tekstur kanvas,
 * angka acak berbenih, dan pelonggaran gerak (easing) untuk animasi karakter.
 */
import * as THREE from "three";

const cache = new Map<string, THREE.MeshStandardMaterial>();

/** Material low poly: flat shading, kasar, tanpa logam. Dipakai bersama (di-cache). */
export function mat(color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const key = color + JSON.stringify(o);
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.92, metalness: 0, ...o });
    cache.set(key, m);
  }
  return m;
}

/** Material dengan warna per-verteks (tebing pulau). */
export const vertexMat = () => mat("#ffffff", { vertexColors: true });

export function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Acak berbenih (deterministik) agar pulau sama setiap kali dimuat. */
export function seeded(seed: number) {
  let s = Math.abs(Math.floor(seed)) % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function shade(hex: string, l = 0.1, s = 0) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, s, l);
  return "#" + c.getHexString();
}

// ── Easing untuk gerak karakter low poly: tegas, sedikit memantul ──
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
export const easeInCubic = (x: number) => x * x * x;
export const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const easeOutBack = (x: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
export const easeOutElastic = (x: number) =>
  x === 0 || x === 1 ? x : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;

/** Interpolasi sudut lewat jalur terpendek. */
export function lerpAngle(a: number, b: number, t: number) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/** Tekstur ikon di lingkaran (lencana menunggu, Z tidur). */
export function hourglassTexture() {
  return canvasTexture(128, 128, (x) => {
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
  });
}

export function zTexture() {
  return canvasTexture(128, 128, (x) => {
    x.fillStyle = "#ffffff";
    x.strokeStyle = "#2a6fae";
    x.lineWidth = 10;
    x.font = "900 96px Archivo, Arial, sans-serif";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.strokeText("Z", 64, 68);
    x.fillText("Z", 64, 68);
  });
}

// ── Tekstur kayu dan jerami (dibuat sekali, dipakai bersama) ──
let seratKayu: { v: THREE.CanvasTexture; h: THREE.CanvasTexture } | null = null;
/** Serat kayu abu-abu terang: dikalikan warna material, jadi satu tekstur cukup untuk semua kayu. */
function teksturKayu() {
  if (seratKayu) return seratKayu;
  const draw = (x: CanvasRenderingContext2D) => {
    const r = seeded(4242);
    x.fillStyle = "#f2f2f2";
    x.fillRect(0, 0, 64, 256);
    // Serat memanjang, bergelombang pelan.
    for (let i = 0; i < 26; i++) {
      const x0 = r() * 64;
      const g = 150 + Math.floor(r() * 70);
      x.strokeStyle = `rgb(${g},${g},${g})`;
      x.lineWidth = 0.8 + r() * 2.2;
      x.beginPath();
      for (let y = 0; y <= 256; y += 16) x.lineTo(x0 + Math.sin(y * 0.03 + i) * (1 + r() * 2), y);
      x.stroke();
    }
    // Mata kayu.
    for (let k = 0; k < 3; k++) {
      const cx = 8 + r() * 48;
      const cy = 20 + r() * 216;
      for (let j = 3; j > 0; j--) {
        const g = 120 + j * 25;
        x.fillStyle = `rgb(${g},${g},${g})`;
        x.beginPath();
        x.ellipse(cx, cy, j * 1.6, j * 4, 0, 0, Math.PI * 2);
        x.fill();
      }
    }
  };
  const v = canvasTexture(64, 256, draw);
  v.wrapS = v.wrapT = THREE.RepeatWrapping;
  const h = canvasTexture(64, 256, draw);
  h.wrapS = h.wrapT = THREE.RepeatWrapping;
  h.center.set(0.5, 0.5);
  h.rotation = Math.PI / 2; // untuk balok mendatar (palang pagar, papan lantai)
  seratKayu = { v, h };
  return seratKayu;
}

/** Material kayu bertekstur serat. `arah` "h" untuk balok mendatar. */
const kayuCache = new Map<string, THREE.MeshStandardMaterial>();
export function woodMat(color: string, arah: "v" | "h" = "v") {
  const key = color + arah;
  let m = kayuCache.get(key);
  if (!m) {
    const t = teksturKayu();
    // Warna sedikit dicerahkan karena tekstur (abu terang) menggelapkan hasil kali.
    m = new THREE.MeshStandardMaterial({
      color: shade(color, 0.05),
      map: arah === "v" ? t.v : t.h,
      flatShading: true,
      roughness: 0.95,
      metalness: 0,
    });
    kayuCache.set(key, m);
  }
  return m;
}

let jerami: THREE.CanvasTexture | null = null;
/** Jerami atap saung: helai-helai memanjang dari puncak ke tepi, berlapis. */
export function teksturJerami() {
  if (jerami) return jerami;
  jerami = canvasTexture(128, 128, (x) => {
    const r = seeded(808);
    x.fillStyle = "#d8a956";
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 420; i++) {
      const c = ["#f0cd7c", "#c9913e", "#e3b864", "#b07a32", "#f6dc96"][Math.floor(r() * 5)]!;
      x.strokeStyle = c;
      x.lineWidth = 0.6 + r() * 1.2;
      const x0 = r() * 128;
      const y0 = r() * 128;
      x.beginPath();
      x.moveTo(x0, y0);
      x.lineTo(x0 + (r() - 0.5) * 3, y0 + 10 + r() * 22);
      x.stroke();
    }
    // Garis lapisan ikatan.
    x.fillStyle = "rgba(110,70,25,.35)";
    for (const y of [42, 86]) x.fillRect(0, y, 128, 2);
  });
  jerami.wrapS = jerami.wrapT = THREE.RepeatWrapping;
  jerami.repeat.set(4, 1);
  return jerami;
}
