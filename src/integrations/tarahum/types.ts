export type Campaign = {
  title: string;
  milestones: { name: string; target: number; collected: number }[];
  updatedAt: string;
};

export interface TarahumProgress {
  readonly kind: "mock" | "real";
  getCampaign(campaignId: string): Promise<Campaign>;
}
