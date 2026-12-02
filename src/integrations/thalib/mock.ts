import type { ThalibAuth } from "./types";
import { DEMO_ACCOUNTS } from "./demo-accounts";

/** Mock: "access token" adalah thalibId akun demo. */
export const thalibMock: ThalibAuth = {
  kind: "mock",
  async getProfile(accessToken) {
    const a = DEMO_ACCOUNTS.find((x) => x.thalibId === accessToken);
    if (!a) throw new Error("Akun demo tidak ditemukan");
    const { role: _r, username: _u, group: _g, ...profile } = a;
    return profile;
  },
  async authorizeUrl() {
    return "/masuk";
  },
  async exchangeCode({ code }) {
    return { accessToken: code };
  },
};
