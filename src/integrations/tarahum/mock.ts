import type { TarahumClient } from "./types";
import { parseProposedWebhook } from "./webhook";

/**
 * Tiruan Tarahum: fundraiser tiruan di /demo/tarahum/[fundraiserId] mengirim webhook
 * usulan v0 ke endpoint Tabur yang sama dengan sistem sungguhan.
 */
export const tarahumMock: TarahumClient = {
  kind: "mock",
  parseWebhook(rawBody, headers, now) {
    return parseProposedWebhook(rawBody, headers, process.env.TARAHUM_WEBHOOK_SECRET ?? "", now);
  },
  async listTransactions() {
    return null;
  },
};
