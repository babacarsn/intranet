import { AppHeader } from "@/components/app-header";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="relative min-h-screen pb-28 md:pb-12">
      <div aria-hidden className="band absolute inset-x-0 top-0 h-[250px] md:h-[330px] rounded-b-[36px]" />
      <div className="relative mx-auto flex max-w-[1280px] flex-col gap-5 px-4 pt-4 md:gap-6 md:px-7 md:pt-[22px]">
        <AppHeader user={user} notifications={3} />
        {children}
      </div>
      <MobileTabBar />
    </div>
  );
}
