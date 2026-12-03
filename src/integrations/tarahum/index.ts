import { env } from "@/lib/env";
import type { TarahumClient } from "./types";
import { tarahumMock } from "./mock";
import { tarahumReal } from "./real";

export const tarahum: TarahumClient = env.integration.tarahum === "real" ? tarahumReal : tarahumMock;
export type { TarahumTransaction, TarahumTxStatus } from "./types";
export { TarahumWebhookError } from "./types";
