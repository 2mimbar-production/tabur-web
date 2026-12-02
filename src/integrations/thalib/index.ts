import { env } from "@/lib/env";
import type { ThalibAuth } from "./types";
import { thalibMock } from "./mock";
import { thalibReal } from "./real";

export const thalib: ThalibAuth = env.integration.thalib === "real" ? thalibReal : thalibMock;
export type { ThalibAuth, ThalibProfile } from "./types";
