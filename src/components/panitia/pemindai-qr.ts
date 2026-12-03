/**
 * Pembaca QR terus-menerus dari kamera belakang. Memakai BarcodeDetector bila ada
 * (Android Chrome), selain itu jsQR (iPhone, Firefox, Chromium desktop).
 */
type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

export type QrReader = { stop: () => void };

export async function startQrReader(
  video: HTMLVideoElement,
  onCode: (code: string) => void,
  intervalMs = 180,
): Promise<QrReader> {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
    audio: false,
  });
  video.srcObject = stream;
  video.setAttribute("playsinline", "true");
  video.muted = true;
  await video.play().catch(() => undefined);

  const W = window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector };
  let detector: Detector | null = null;
  if (W.BarcodeDetector) {
    try {
      detector = new W.BarcodeDetector({ formats: ["qr_code"] });
    } catch {
      detector = null;
    }
  }
  const jsQR = detector ? null : (await import("jsqr")).default;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const tick = async () => {
    if (stopped) return;
    try {
      if (video.readyState >= 2 && video.videoWidth > 0) {
        let value: string | null = null;
        if (detector) {
          const found = await detector.detect(video);
          value = found[0]?.rawValue ?? null;
        } else if (jsQR && ctx) {
          // Perkecil agar ringan di HP.
          const scale = Math.min(1, 640 / video.videoWidth);
          canvas.width = Math.round(video.videoWidth * scale);
          canvas.height = Math.round(video.videoHeight * scale);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          value = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" })?.data ?? null;
        }
        if (value && !stopped) onCode(value);
      }
    } catch {
      // Abaikan bingkai yang gagal dibaca.
    }
    if (!stopped) timer = setTimeout(tick, intervalMs);
  };
  tick();

  return {
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
      stream.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
    },
  };
}

/** Getar + bunyi bip pendek (Web Audio, tanpa file). Getar tidak tersedia di iPhone. */
export function feedback(kind: "masuk" | "sudah" | "tidak") {
  try {
    navigator.vibrate?.(kind === "masuk" ? 120 : kind === "sudah" ? [80, 60, 80] : [250, 80, 250]);
  } catch {
    /* tidak didukung */
  }
  try {
    const AC =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ac = (feedback as unknown as { ac?: AudioContext }).ac ?? new AC();
    (feedback as unknown as { ac?: AudioContext }).ac = ac;
    const tones = kind === "masuk" ? [880] : kind === "sudah" ? [660, 660] : [220, 180];
    tones.forEach((f, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = kind === "tidak" ? "square" : "sine";
      o.frequency.value = f;
      const t0 = ac.currentTime + i * 0.18;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
      o.connect(g).connect(ac.destination);
      o.start(t0);
      o.stop(t0 + 0.16);
    });
  } catch {
    /* audio diblokir */
  }
}
