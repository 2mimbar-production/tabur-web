import { env } from "@/lib/env";
import type { KursiHikmahClient } from "./types";
import { kursiHikmahMock } from "./mock";
import { kursiHikmahReal } from "./real";

export const kursiHikmah: KursiHikmahClient =
  env.integration.kursiHikmah === "real" ? kursiHikmahReal : kursiHikmahMock;
export * from "./types";
