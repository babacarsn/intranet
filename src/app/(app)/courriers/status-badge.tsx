import type { CourrierStatus } from "@/db/schema";
import { STATUS_META } from "./status-meta";

export function StatusBadge({ status }: { status: CourrierStatus }) {
  const m = STATUS_META[status];
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${m.className}`}>{m.label}</span>;
}
