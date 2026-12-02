import type { Notifier } from "./types";

/** Mock: tidak mengirim push; notifikasi tetap tampil di kotak notifikasi dan toast di aplikasi. */
export const pushMock: Notifier = {
  kind: "mock",
  async send(userId, n) {
    if (process.env.NODE_ENV !== "test") console.info(`[push:mock] → ${userId}: ${n.title}`);
  },
};
