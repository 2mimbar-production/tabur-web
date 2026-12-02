import { execSync } from "node:child_process";

/** Mulai dari data demo yang bersih. */
export default function setup() {
  execSync("pnpm db:seed", { stdio: "inherit" });
}
