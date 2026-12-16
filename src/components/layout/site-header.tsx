import Image from "next/image";
import Link from "@/components/link";
import type { User } from "@/db/schema";
import { k, peran } from "@/content/kamus";
import { env } from "@/lib/env";
import { dashboardLinks } from "@/lib/auth/dashboards";
import { demoAccountsFor } from "@/integrations/thalib/demo-accounts";
import { demoLogin, logout } from "@/features/akun/actions";
import { Avatar, cx } from "@/components/ui";
import { IconBell, IconCart } from "@/components/icons";
import { DesktopNav } from "./nav-links";

function hasDashboard(user: User, panitia: boolean) {
  return dashboardLinks(user.role, { panitia }).length > 0;
}

const menuCls =
  "absolute right-0 z-50 mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-line bg-white p-2 text-ink shadow-xl";
const itemCls = "block w-full rounded-xl px-3 py-2.5 text-left text-sm hover:bg-mint";

export function SiteHeader({
  user,
  notifUnread,
  cart,
  panitia = false,
}: {
  user: User | null;
  notifUnread: number;
  cart: number;
  panitia?: boolean;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-sage/10 bg-arang text-sage">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Link href="/" className="shrink-0" aria-label={k.app.name}>
          <Image
            src="/logo-tabur.png"
            alt={k.app.name}
            width={604}
            height={170}
            className="h-8 w-auto brightness-0 invert"
            priority
          />
        </Link>
        <DesktopNav />
        <div className="ml-auto flex items-center gap-2">
          {env.demoMode && <DemoRolePicker current={user?.username ?? null} />}
          {user && (
            <>
              <Link
                href="/toko#pesanan"
                className="relative hidden size-10 items-center justify-center rounded-full border border-sage/20 text-sage hover:bg-sage/10 sm:inline-flex"
                aria-label={`${k.nav.keranjang} (${cart})`}
              >
                <IconCart size={18} />
                {cart > 0 && <Badge n={cart} />}
              </Link>
              <Link
                href="/notifikasi"
                className="relative inline-flex size-10 items-center justify-center rounded-full border border-sage/20 text-sage hover:bg-sage/10"
                aria-label={`${k.nav.notifikasi} (${notifUnread})`}
              >
                <IconBell size={18} />
                {notifUnread > 0 && <Badge n={notifUnread} />}
              </Link>
            </>
          )}
          {user ? (
            <details className="relative">
              <summary
                className="list-none cursor-pointer rounded-full [&::-webkit-details-marker]:hidden"
                aria-label={`${k.nav.akun}: ${user.name}`}
              >
                <Avatar name={user.name} />
              </summary>
              <div className={menuCls}>
                <div className="px-3 py-2">
                  <div className="text-sm font-bold">{user.name}</div>
                  <div className="text-xs text-ink-soft">{peran[user.role]}</div>
                </div>
                <Link className={itemCls} href="/akun#tiket">
                  {k.nav.tiketSaya}
                </Link>
                <Link className={itemCls} href="/akun#rapor">
                  {k.nav.rapor}
                </Link>
                <Link className={itemCls} href="/akun#profil">
                  {k.nav.profil}
                </Link>
                <Link className={itemCls} href="/akun#pengaturan">
                  {k.nav.pengaturan}
                </Link>
                {hasDashboard(user, panitia) && (
                  <Link className={cx(itemCls, "font-semibold text-green-700")} href="/dashboard">
                    {k.nav.dashboard}
                  </Link>
                )}
                <form action={logout}>
                  <button className={cx(itemCls, "text-danger")}>{k.nav.keluar}</button>
                </form>
              </div>
            </details>
          ) : (
            <Link
              href="/masuk"
              className="font-display inline-flex min-h-10 items-center rounded-md bg-limau px-4 text-sm font-semibold text-arang hover:bg-limau-terang"
            >
              {k.nav.masuk}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

function Badge({ n }: { n: number }) {
  return (
    <span className="absolute -top-1 -right-1 min-w-5 rounded-full bg-danger px-1 text-center text-[11px] leading-5 font-bold text-white">
      {n > 9 ? "9+" : n}
    </span>
  );
}

/** Pemilih peran di header (mode demo). */
function DemoRolePicker({ current }: { current: string | null }) {
  const roles = ["owner", "host", "pengampu", "mentor", "petani"] as const;
  return (
    <details className="relative">
      <summary className="list-none cursor-pointer rounded-full border border-warn bg-warn-bg px-3 py-2 text-xs font-bold whitespace-nowrap text-warn-ink [&::-webkit-details-marker]:hidden">
        <span className="sm:hidden">{k.demo.pilihPeranPendek}</span>
        <span className="hidden sm:inline">{k.demo.pilihPeran}…</span>
      </summary>
      <div className={cx(menuCls, "max-h-[70vh] overflow-y-auto")}>
        <p className="px-3 py-2 text-xs text-ink-soft">{k.demo.pilihPeranHint}</p>
        {[...roles, "panitia" as const].map((r) => (
          <div key={r}>
            <div className="px-3 pt-2 text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              {r === "panitia" ? k.masuk.panitiaJudul : peran[r]}
            </div>
            {demoAccountsFor(r).map((a) => (
              <form key={a.username} action={demoLogin}>
                <input type="hidden" name="username" value={a.username} />
                <button
                  className={cx(itemCls, a.username === current && "bg-mint font-bold")}
                  aria-current={a.username === current}
                >
                  {a.name}
                  {a.group !== undefined && <span className="text-ink-soft"> · {k.masuk.demoKelompok(a.group)}</span>}
                </button>
              </form>
            ))}
          </div>
        ))}
      </div>
    </details>
  );
}
