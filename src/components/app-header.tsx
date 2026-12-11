import Link from "next/link";
import { Bell, Building2, Menu } from "lucide-react";
import type { CurrentUser } from "@/lib/session";
import { UserMenu } from "./user-menu";

export function AppHeader({ user, notifications = 0 }: { user: CurrentUser; notifications?: number }) {
  return (
    <header className="relative flex items-center justify-between gap-3 text-white">
      <div className="flex items-center gap-3 sm:gap-5">
        <Link
          href="/"
          aria-label="Menu principal"
          className="grid size-11 place-items-center rounded-xl bg-white/15 hover:bg-white/25 transition-colors"
        >
          <Menu className="size-[22px]" strokeWidth={2} aria-hidden />
        </Link>
        <Link href="/" className="flex items-center gap-2.5 text-white">
          <Building2 className="size-8 sm:size-9 text-brand-200" strokeWidth={1.7} aria-hidden />
          <span className="flex flex-col leading-tight">
            <span className="text-[19px] sm:text-[22px] font-extrabold tracking-tight">Intranet</span>
            <span className="hidden sm:block text-[13px] text-brand-100/90">Votre entreprise</span>
          </span>
        </Link>
      </div>
      <div className="flex items-center gap-1.5 sm:gap-4">
        <Link
          href="/notifications"
          aria-label={notifications ? `Notifications, ${notifications} non lue${notifications > 1 ? "s" : ""}` : "Notifications"}
          className="relative grid size-11 place-items-center rounded-xl hover:bg-white/10 transition-colors"
        >
          <Bell className="size-6" strokeWidth={1.8} aria-hidden />
          {notifications > 0 && (
            <span className="absolute right-1 top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#E5383B] px-1 text-[11px] font-bold">
              {notifications > 99 ? "99+" : notifications}
            </span>
          )}
        </Link>
        <UserMenu name={user.name ?? ""} jobTitle={user.jobTitle} role={user.role} />
      </div>
    </header>
  );
}
