import type { TarahumClient } from "./types";
import { parseProposedWebhook } from "./webhook";

/**
 * Tarahum sungguhan.
 * TODO(tarahum): format webhook resmi dan cara tanda tangan. Sementara memakai kontrak usulan v0.
 * TODO(tarahum): API untuk menarik transaksi per fundraiser (rekonsiliasi). Belum ada dokumentasi,
 *   jadi tidak dipanggil: endpoint, autentikasi, dan paginasinya tidak ditebak.
 */
export const tarahumReal: TarahumClient = {
  kind: "real",
  parseWebhook(rawBody, headers, now) {
    return parseProposedWebhook(rawBody, headers, process.env.TARAHUM_WEBHOOK_SECRET ?? "", now);
  },
  async listTransactions() {
    return null;
  },
};
