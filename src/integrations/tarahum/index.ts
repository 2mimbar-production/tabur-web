import { env } from "@/lib/env";
import type { TarahumProgress } from "./types";
import { tarahumMock } from "./mock";
import { tarahumReal } from "./real";

export const tarahum: TarahumProgress = env.integration.tarahum === "real" ? tarahumReal : tarahumMock;
export type { Campaign } from "./types";
