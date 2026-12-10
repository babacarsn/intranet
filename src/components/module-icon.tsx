import {
  BarChart3,
  ClipboardList,
  FileText,
  Headphones,
  Mail,
  MessageSquareMore,
  Package,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import type { ModuleKey } from "@/lib/modules";

const ICONS: Record<ModuleKey, LucideIcon> = {
  courriers: Mail,
  documents: FileText,
  rh: Users,
  finance: Wallet,
  commercial: ShoppingCart,
  stocks: Package,
  projets: ClipboardList,
  communication: MessageSquareMore,
  support: Headphones,
  logistique: Truck,
  pilotage: BarChart3,
  workflows: Workflow,
};

export function ModuleIcon({
  moduleKey,
  className,
  strokeWidth = 1.8,
}: {
  moduleKey: ModuleKey;
  className?: string;
  strokeWidth?: number;
}) {
  const Icon = ICONS[moduleKey];
  return <Icon aria-hidden className={className} strokeWidth={strokeWidth} />;
}
