import type { CourrierDirection, CourrierStatus } from "@/db/schema";

export const STATUS_META: Record<CourrierStatus, { label: string; className: string }> = {
  A_TRAITER: { label: "À traiter", className: "bg-[#FEF3C7] text-[#92400E]" },
  EN_COURS: { label: "En cours", className: "bg-[#E5EDFF] text-[#2546A8]" },
  TRAITE: { label: "Traité", className: "bg-brand-50 text-brand-700" },
  ARCHIVE: { label: "Archivé", className: "bg-[#EEF1F6] text-[#44506A]" },
};
export const STATUSES = Object.keys(STATUS_META) as CourrierStatus[];
export const DIRECTION_LABEL: Record<CourrierDirection, string> = { ENTRANT: "Entrant", SORTANT: "Sortant" };
