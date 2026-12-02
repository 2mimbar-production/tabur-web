import type { Campaign, TarahumProgress } from "./types";

/** TODO(produser): kontrak API progres Tarahum belum ada. Usulan: GET ${TARAHUM_API_URL}/campaigns/:id */
export const tarahumReal: TarahumProgress = {
  kind: "real",
  async getCampaign(campaignId) {
    const base = process.env.TARAHUM_API_URL;
    if (!base) throw new Error("TARAHUM_API_URL belum diisi");
    const res = await fetch(`${base.replace(/\/$/, "")}/campaigns/${encodeURIComponent(campaignId)}`, {
      headers: { authorization: `Bearer ${process.env.TARAHUM_API_KEY ?? ""}` },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Tarahum gagal (${res.status})`);
    return (await res.json()) as Campaign;
  },
};
