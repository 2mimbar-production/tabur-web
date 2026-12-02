import type { KursiHikmahClient } from "./types";

/**
 * TODO(kursi-hikmah): kontrak openEnrollment belum disepakati.
 * Usulan: POST ${KH_API_URL}/tabur/enrollments dengan Bearer KH_API_KEY.
 */
export const kursiHikmahReal: KursiHikmahClient = {
  kind: "real",
  async openEnrollment(input) {
    const base = process.env.KH_API_URL;
    if (!base) throw new Error("KH_API_URL belum diisi");
    const res = await fetch(`${base.replace(/\/$/, "")}/tabur/enrollments`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.KH_API_KEY ?? ""}`,
        "idempotency-key": input.orderId,
      },
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error(`Kursi Hikmah menolak (${res.status})`);
    return (await res.json()) as { khEnrollmentId: string; classUrl: string };
  },
};
