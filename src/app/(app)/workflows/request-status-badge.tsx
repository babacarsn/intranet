import { REQUEST_STATUS, type RequestStatus } from "./types";

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const s = REQUEST_STATUS[status];
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${s.className}`}>{s.label}</span>;
}
