// Tulis daftar aset kebun yang terpasang di public/kebun/*.png ke
// src/config/kebun-aset.terpasang.json (dipakai src/config/kebun-aset.ts).
import { readdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), "public", "kebun");
const out = join(process.cwd(), "src", "config", "kebun-aset.terpasang.json");
const keys = existsSync(dir)
  ? readdirSync(dir)
      .filter((f) => f.endsWith(".png"))
      .map((f) => f.slice(0, -4))
      .sort()
  : [];
const next = JSON.stringify(keys, null, 2) + "\n";
if (!existsSync(out) || readFileSync(out, "utf8") !== next) writeFileSync(out, next);
console.log(`[kebun-aset] ${keys.length} aset terpasang`);
