"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Ellipsis, House, LayoutGrid, User } from "lucide-react";
import clsx from "clsx";

const TABS = [
  { href: "/", label: "Accueil", icon: House, match: (p: string) => p === "/" },
  { href: "/#applications", label: "Applications", icon: LayoutGrid, match: (p: string) => p.startsWith("/m/") || p.startsWith("/courriers") },
  { href: "/notifications", label: "Alertes", icon: Bell, match: (p: string) => p.startsWith("/notifications") },
  { href: "/#profil", label: "Profil", icon: User, match: () => false },
  { href: "/#plus", label: "Plus", icon: Ellipsis, match: () => false },
];

export function MobileTabBar({ unread = 0 }: { unread?: number }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-white px-1.5 pb-[max(14px,env(safe-area-inset-bottom))] pt-2 shadow-[0_-6px_20px_rgb(10_40_30/0.06)] md:hidden"
    >
      {TABS.map(({ href, label, icon: Icon, match }) => {
        const active = match(pathname);
        return (
          <Link
            key={label}
            href={href}
            aria-current={active ? "page" : undefined}
            className={clsx(
              "relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 text-[11px]",
              active ? "font-extrabold text-brand-600" : "font-semibold text-[#3B465C]",
            )}
          >
            <span className="relative">
              <Icon className="size-[22px]" strokeWidth={1.9} aria-hidden />
              {label === "Alertes" && unread > 0 && (
                <span className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#E5383B] px-1 text-[10px] font-bold text-white">
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </span>
            {label}
            {label === "Alertes" && unread > 0 && <span className="sr-only">, {unread} non lues</span>}
            {active && <span className="absolute -bottom-1.5 h-[3px] w-9 rounded-full bg-brand-600" />}
          </Link>
        );
      })}
    </nav>
  );
}
