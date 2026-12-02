import Image from "next/image";
import Link from "next/link";
import type { User } from "@/db/schema";
import { k, peran } from "@/content/kamus";
import { env } from "@/lib/env";
import { can } from "@/lib/auth/permissions";
import { DEMO_ACCOUNTS } from "@/integrations/thalib/demo-accounts";
import { demoLogin, logout } from "@/features/akun/actions";
import { Avatar, cx } from "@/components/ui";
import { IconBell, IconCart } from "@/components/icons";
import { DesktopNav } from "./nav-links";

function dashLinks(user: User) {
  const out: { href: string; label: string }[] = [];
  if (can(user.role, "dashboard.mentor.read")) out.push({ href: "/mentor", label: k.nav.dashMentor });
  if (can(user.role, "dashboard.pengampu.read")) out.push({ href: "/pengampu", label: k.nav.dashPengampu });
  if (can(user.role, "dashboard.host")) out.push({ href: "/host", label: k.nav.dashHost });
  if (can(user.role, "dashboard.owner")) out.push({ href: "/owner", label: k.nav.dashOwner });
  return out;
}

const menuCls =
  "absolute right-0 z-50 mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-line bg-white p-2 shadow-xl";
const itemCls = "block w-full rounded-xl px-3 py-2.5 text-left text-sm hover:bg-mint";

export function SiteHeader({ user, notifUnread, cart }: { user: User | null; notifUnread: number; cart: number }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-cream/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Link href="/" className="shrink-0" aria-label={k.app.name}>
          <Image src="/logo-tabur.png" alt={k.app.name} width={604} height={170} className="h-8 w-auto" priority />
        </Link>
        <DesktopNav />
        <div className="ml-auto flex items-center gap-2">
          {env.demoMode && <DemoRolePicker current={user?.username ?? null} />}
          {user && (
            <>
              <Link
                href="/toko#pesanan"
                className="relative hidden size-10 items-center justify-center rounded-full border border-line bg-white sm:inline-flex"
                aria-label={`${k.nav.keranjang} (${cart})`}
              >
                <IconCart size={18} />
                {cart > 0 && <Badge n={cart} />}
              </Link>
              <Link
                href="/notifikasi"
                className="relative inline-flex size-10 items-center justify-center rounded-full border border-line bg-white"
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
                <Link className={itemCls} href="/akun">
                  {k.nav.akun}
                </Link>
                <Link className={itemCls} href="/kebun">
                  {k.nav.kebun}
                </Link>
                <Link className={itemCls} href="/rapor/indahkan-lukamu">
                  {k.nav.rapor}
                </Link>
                <Link className={cx(itemCls, "lg:hidden")} href="/etalase">
                  {k.nav.etalase}
                </Link>
                <Link className={cx(itemCls, "lg:hidden")} href="/amal-club">
                  {k.nav.amal}
                </Link>
                <Link className={cx(itemCls, "lg:hidden")} href="/toko">
                  {k.nav.toko}
                </Link>
                {dashLinks(user).map((l) => (
                  <Link key={l.href} className={cx(itemCls, "font-semibold text-green-700")} href={l.href}>
                    {l.label}
                  </Link>
                ))}
                <form action={logout}>
                  <button className={cx(itemCls, "text-danger")}>{k.nav.keluar}</button>
                </form>
              </div>
            </details>
          ) : (
            <Link
              href="/masuk"
              className="inline-flex min-h-10 items-center rounded-full bg-green-700 px-4 text-sm font-semibold text-white"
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
        {roles.map((r) => (
          <div key={r}>
            <div className="px-3 pt-2 text-[11px] font-bold tracking-wide text-ink-soft uppercase">{peran[r]}</div>
            {DEMO_ACCOUNTS.filter((a) => a.role === r).map((a) => (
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
