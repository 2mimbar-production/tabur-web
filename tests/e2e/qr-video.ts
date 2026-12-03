import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import QRCode from "qrcode";

/**
 * Buat video Y4M berisi QR satu kode tiket, untuk kamera palsu Chromium
 * (--use-file-for-fake-video-capture). Dipakai tes laman panitia.
 */
export function qrVideo(code: string) {
  const W = 640;
  const H = 480;
  const qr = QRCode.create(code, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const scale = 10;
  const quiet = 4;
  const side = (n + quiet * 2) * scale;
  const x0 = Math.floor((W - side) / 2);
  const y0 = Math.floor((H - side) / 2);
  const Y = Buffer.alloc(W * H, 200); // latar abu terang
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const mx = Math.floor(x / scale) - quiet;
      const my = Math.floor(y / scale) - quiet;
      const dark = mx >= 0 && my >= 0 && mx < n && my < n && qr.modules.get(my, mx);
      Y[(y0 + y) * W + (x0 + x)] = dark ? 16 : 235;
    }
  }
  const UV = Buffer.alloc((W / 2) * (H / 2) * 2, 128);
  const frame = Buffer.concat([Buffer.from("FRAME\n"), Y, UV]);
  const header = Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420jpeg\n`);
  const dir = path.resolve("test-results", "kamera");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${code}.y4m`);
  writeFileSync(file, Buffer.concat([header, ...Array.from({ length: 10 }, () => frame)]));
  return file;
}

export function cameraLaunch(file: string) {
  return {
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      `--use-file-for-fake-video-capture=${file}`,
    ],
  };
}
