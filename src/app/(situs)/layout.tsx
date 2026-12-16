import Image from "next/image";
import Link from "@/components/link";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { k } from "@/content/kamus";
import { SiteHeader } from "@/components/layout/site-header";
import { LiveLayer } from "@/components/live-layer";
import { totalUnread } from "@/features/chat/service";
import { cartCount } from "@/features/toko/service";
import { activeAssignments } from "@/features/panitia/service";

export default async function SitusLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  let notifUnread = 0;
  let chatUnread = 0;
  let cart = 0;
  let panitia = false;
  if (user) {
    const [r] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
    notifUnread = r?.n ?? 0;
    let assignments: unknown[];
    [chatUnread, cart, assignments] = await Promise.all([
      totalUnread(user),
      cartCount(user.id),
      activeAssignments(user.id),
    ]);
    panitia = assignments.length > 0;
  }
  return (
    <>
      <a
        href="#isi"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2"
      >
        {k.app.lewati}
      </a>
      {env.demoMode && (
        <div className="bg-warn-bg px-4 py-1.5 text-center text-xs text-warn-ink">
          <b>{k.app.demoBadge}.</b> {k.demo.banner}
        </div>
      )}
      <SiteHeader user={user} notifUnread={notifUnread} cart={cart} panitia={panitia} />
      <main id="isi" className="pb-safe mx-auto w-full max-w-6xl px-4 pt-6">
        {children}
      </main>
      <footer className="hidden border-t border-sage/10 bg-[#141a13] md:block">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-8 py-10">
          <Image
            src="/logo-tabur.png"
            alt={k.app.name}
            width={604}
            height={170}
            className="h-6 w-auto opacity-85 brightness-0 invert"
          />
          <p className="text-sm text-[#9fa99c]">
            {k.app.tagline} · {k.app.footer} ·{" "}
            <Link href="/kebijakan-privasi" className="text-sorot underline">
              {k.app.kebijakan}
            </Link>
          </p>
        </div>
      </footer>
      <LiveLayer loggedIn={!!user} initialChatUnread={chatUnread} />
    </>
  );
}
