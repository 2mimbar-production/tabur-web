export const env = {
  demoMode: process.env.DEMO_MODE === "true",
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
  sessionSecret: process.env.SESSION_SECRET ?? "",
  integration: {
    thalib: (process.env.INTEGRATION_THALIB ?? "mock") as "mock" | "real",
    kursiHikmah: (process.env.INTEGRATION_KURSI_HIKMAH ?? "mock") as "mock" | "real",
    payments: (process.env.INTEGRATION_PAYMENTS ?? "mock") as "mock" | "sandbox" | "real",
    tarahum: (process.env.INTEGRATION_TARAHUM ?? "mock") as "mock" | "real",
    push: (process.env.INTEGRATION_PUSH ?? "mock") as "mock" | "real",
  },
  khWebhookSecret: process.env.KH_WEBHOOK_SECRET ?? "",
  cronSecret: process.env.CRON_SECRET ?? "",
  tarahumWebhookSecret: process.env.TARAHUM_WEBHOOK_SECRET ?? "",
  /** Domain link fundraiser yang boleh diinput host, dipisah koma. Kosong = semua https. TODO(tarahum): isi domain resmi. */
  tarahumFundraiserHosts: (process.env.TARAHUM_FUNDRAISER_HOSTS ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean),
};

export function sessionKey(): Uint8Array {
  const s = env.sessionSecret;
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === "production" && !env.demoMode) {
      throw new Error("SESSION_SECRET minimal 32 karakter");
    }
    return new TextEncoder().encode((s || "tabur-dev-secret").padEnd(32, "#"));
  }
  return new TextEncoder().encode(s);
}
