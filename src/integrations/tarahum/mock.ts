import "server-only";
import { and, eq, sum } from "drizzle-orm";
import { db } from "@/db";
import { donations } from "@/db/schema";
import type { TarahumProgress } from "./types";
import { MOCK_CAMPAIGN_BASE } from "./mock-data";

export { MOCK_CAMPAIGN_BASE };

export const tarahumMock: TarahumProgress = {
  kind: "mock",
  async getCampaign() {
    const [row] = await db
      .select({ total: sum(donations.amount) })
      .from(donations)
      .where(and(eq(donations.status, "paid")));
    let extra = Number(row?.total ?? 0);
    const milestones = MOCK_CAMPAIGN_BASE.milestones.map((m) => ({ ...m }));
    for (const m of milestones) {
      const room = m.target - m.collected;
      const add = Math.min(room, extra);
      m.collected += add;
      extra -= add;
    }
    if (extra > 0) milestones[milestones.length - 1]!.collected += extra;
    return { ...MOCK_CAMPAIGN_BASE, milestones, updatedAt: new Date().toISOString() };
  },
};
