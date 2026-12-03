"use client";

import Link from "@/components/link";
import { usePathname } from "next/navigation";
import { k } from "@/content/kamus";
import { cx } from "@/components/ui";
import { IconBook, IconChat, IconHome, IconSprout, IconUser } from "@/components/icons";

/** Lima tab utama (SPEC §5 Navigasi): kata biasa di menu, metafora di dalam halaman. */
const TABS = [
  { href: "/", label: k.nav.beranda, Icon: IconHome, match: ["/seminar", "/tiket", "/amal-club", "/toko", "/bayar"] },
  { href: "/kelas", label: k.nav.kelas, Icon: IconBook, match: ["/kelas", "/rapor"] },
  { href: "/kebun", label: k.nav.kebun, Icon: IconSprout, match: ["/kebun", "/panen-terbaik", "/karya"] },
  { href: "/chat", label: k.nav.chat, Icon: IconChat, match: ["/chat"] },
  {
    href: "/akun",
    label: k.nav.akun,
    Icon: IconUser,
    match: ["/akun", "/notifikasi", "/dashboard", "/mentor", "/pengampu", "/host", "/owner"],
  },
];

function isActive(path: string, tab: (typeof TABS)[number]) {
  if (tab.match.some((m) => path.startsWith(m))) return true;
  return tab.href === "/" ? path === "/" : path.startsWith(tab.href);
}

export function DesktopNav() {
  const path = usePathname();
  return (
    <nav aria-label={k.nav.menu} className="hidden items-center gap-1 md:flex">
      {TABS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={isActive(path, l) ? "page" : undefined}
          className={cx(
            "rounded-full px-3 py-2 text-sm font-semibold transition-colors",
            isActive(path, l) ? "bg-mint text-green-700" : "text-ink hover:bg-mint/60",
          )}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

/** Bilah bawah di HP: Beranda, Kelas, Kebun, Obrolan, Akun (SPEC §5). */
export function BottomNav({ chatUnread }: { chatUnread: number }) {
  const path = usePathname();
  const items = TABS.map((t) => ({ ...t, badge: t.href === "/chat" ? chatUnread : 0 }));
  return (
    <nav
      aria-label={k.nav.menu}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-5">
        {items.map((tab) => {
          const { href, label, Icon, badge } = tab;
          const active = isActive(path, tab);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold",
                  active ? "text-green-700" : "text-ink-soft",
                )}
              >
                <Icon size={22} />
                {label}
                {!!badge && (
                  <span className="absolute top-1.5 left-1/2 ml-2 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] leading-4 text-white">
                    {badge > 9 ? "9+" : badge}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
