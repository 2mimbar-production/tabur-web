import "server-only";
import { env } from "@/lib/env";
import { postToSelf } from "@/lib/self-fetch";
import { buildProposedWebhook } from "./webhook";

/**
 * Fundraiser tiruan mengirim transaksi ke webhook Tabur yang SAMA dengan yang dipakai
 * Tarahum sungguhan (kontrak usulan v0), lengkap dengan tanda tangan.
 */
export async function sendMockTarahumTransaction(input: {
  fundraiserId: string;
  amount: number;
  status: "success" | "failed";
  donor: { consent: boolean; name?: string | null; thalibId?: string | null };
}) {
  const id = `TRH-DEMO-${crypto.randomUUID()}`;
  const { raw, headers } = buildProposedWebhook(
    {
      event_id: `evt_${id}`,
      transaction: {
        id,
        fundraiser_id: input.fundraiserId,
        amount: input.amount,
        currency: "IDR",
        status: input.status,
        occurred_at: new Date().toISOString(),
        donor: input.donor.consent
          ? { consent: true, name: input.donor.name ?? null, thalib_id: input.donor.thalibId ?? null }
          : { consent: false },
      },
    },
    env.tarahumWebhookSecret,
  );
  return postToSelf("/api/integrations/tarahum/transaksi", raw, headers);
}
