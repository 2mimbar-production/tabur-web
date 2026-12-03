/**
 * Adapter Tarahum untuk Tabur Amal Club (SPEC §7.4).
 *
 * Tarahum adalah sumber kebenaran transaksi donasi. Tabur hanya menyimpan cermin
 * transaksi fundraiser milik program Amal Club untuk menampilkan progres.
 *
 * TODO(tarahum): kontrak resmi (format webhook, tanda tangan, API tarik transaksi)
 * belum tersedia. Webhook memakai **kontrak usulan v0** (docs/integrasi-tarahum.md);
 * tarik transaksi (rekonsiliasi) belum diimplementasikan.
 */
export type TarahumTxStatus = "menunggu" | "berhasil" | "gagal" | "dikembalikan";

export type TarahumTransaction = {
  /** ID transaksi unik dari Tarahum (kunci anti hitung ganda). */
  transactionId: string;
  fundraiserId: string;
  /** Rupiah, bilangan bulat. */
  amount: number;
  status: TarahumTxStatus;
  /** ISO 8601. */
  transactedAt: string;
  /** null bila donatur tidak mengizinkan identitasnya dibagikan ke Tabur. */
  donor: { name: string | null; thalibId: string | null } | null;
};

export class TarahumWebhookError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export interface TarahumClient {
  readonly kind: "mock" | "real";
  /** Verifikasi tanda tangan lalu terjemahkan isi webhook. Lempar TarahumWebhookError bila tidak sah. */
  parseWebhook(rawBody: string, headers: Headers, now?: Date): TarahumTransaction;
  /**
   * Tarik transaksi satu fundraiser sejak waktu tertentu (rekonsiliasi bila webhook terlewat).
   * Mengembalikan null bila belum didukung.
   */
  listTransactions(fundraiserId: string, since: Date | null): Promise<TarahumTransaction[] | null>;
}
