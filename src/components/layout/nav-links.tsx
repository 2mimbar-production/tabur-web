"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { k } from "@/content/kamus";
import { cx } from "@/components/ui";
import { IconBook, IconChat, IconHome, IconSprout, IconUser } from "@/components/icons";

const DESKTOP = [
  { href: "/", label: k.nav.beranda },
  { href: "/seminar/indahkan-lukamu", label: k.nav.seminar, match: "/seminar" },
  { href: "/kelas", label: k.nav.kelas },
  { href: "/kebun", label: k.nav.kebun },
  { href: "/etalase", label: k.nav.etalase },
  { href: "/amal-club", label: k.nav.amal },
  { href: "/toko", label: k.nav.toko },
];

function isActive(path: string, href: string, match?: string) {
  if (href === "/") return path === "/";
  return path.startsWith(match ?? href);
}

export function DesktopNav() {
  const path = usePathname();
  return (
    <nav aria-label={k.nav.menu} className="hidden items-center gap-1 lg:flex">
      {DESKTOP.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={isActive(path, l.href, l.match) ? "page" : undefined}
          className={cx(
            "rounded-full px-3 py-2 text-sm font-semibold transition-colors",
            isActive(path, l.href, l.match) ? "bg-mint text-green-700" : "text-ink hover:bg-mint/60",
          )}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

/** Bilah bawah di HP: Beranda, Kelas, Kebun, Chat, Akun (SPEC §13). */
export function BottomNav({ chatUnread }: { chatUnread: number }) {
  const path = usePathname();
  const items = [
    { href: "/", label: k.nav.beranda, Icon: IconHome },
    { href: "/kelas", label: k.nav.kelas, Icon: IconBook },
    { href: "/kebun", label: k.nav.kebun, Icon: IconSprout },
    { href: "/chat", label: k.nav.chat, Icon: IconChat, badge: chatUnread },
    { href: "/akun", label: k.nav.akun, Icon: IconUser },
  ];
  return (
    <nav
      aria-label={k.nav.menu}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-5">
        {items.map(({ href, label, Icon, badge }) => {
          const active = isActive(path, href);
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
