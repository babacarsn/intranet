import { AppHeader } from "@/components/app-header";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { requireUser } from "@/lib/session";
import { unreadCount } from "@/lib/notifications";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const unread = await unreadCount(user.id);
  return (
    <div className="relative min-h-screen pb-28 md:pb-12 print:min-h-0 print:p-0">
      <div aria-hidden className="band absolute inset-x-0 top-0 h-[250px] md:h-[330px] rounded-b-[36px] print:hidden" />
      <div className="relative mx-auto flex max-w-[1280px] flex-col gap-5 px-4 pt-4 md:gap-6 md:px-7 md:pt-[22px] print:max-w-none print:p-0">
        <div className="print:hidden"><AppHeader user={user} notifications={unread} /></div>
        <main id="contenu" className="flex flex-col gap-5 md:gap-6">{children}</main>
      </div>
      <div className="print:hidden"><MobileTabBar unread={unread} /></div>
    </div>
  );
}
