import "server-only";
import webpush from "web-push";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import type { Notifier } from "./types";

let configured = false;
function configure() {
  if (configured) return;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) throw new Error("Kunci VAPID belum diisi");
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:admin@tabur.id", pub, priv);
  configured = true;
}

export const pushReal: Notifier = {
  kind: "real",
  async send(userId, n) {
    configure();
    const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
    if (subs.length === 0) {
      // TODO(produser): fallback email bila push tidak tersedia (SPEC §11). Penyedia email belum dipilih.
      return;
    }
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(n), { TTL: 86400 });
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) {
            await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, s.id));
          } else {
            console.error("[push] gagal", e);
          }
        }
      }),
    );
  },
};
