import { env } from "./env";

/** Vercel Cron mengirim Authorization: Bearer CRON_SECRET. */
export function isCronAuthorized(req: Request) {
  if (!env.cronSecret) return false;
  return req.headers.get("authorization") === `Bearer ${env.cronSecret}`;
}
