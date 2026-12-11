// Lecture et écriture des filtres du module Courriers dans l'URL.
// Partagé par la liste, le registre et l'export Excel.
import type { CourrierDirection, CourrierStatus, CourrierType } from "@/db/schema";
import type { ListFilters } from "./data";
import { STATUSES, TYPES } from "./status-meta";

export type SearchParams = {
  statut?: string;
  sens?: string;
  q?: string;
  id?: string;
  retard?: string;
  type?: string;
  service?: string;
  du?: string;
  au?: string;
  page?: string;
};

const isDay = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(s).getTime());

export function parseFilters(sp: SearchParams) {
  const status = STATUSES.includes(sp.statut as CourrierStatus) ? (sp.statut as CourrierStatus) : undefined;
  const direction = sp.sens === "ENTRANT" || sp.sens === "SORTANT" ? (sp.sens as CourrierDirection) : undefined;
  const type = TYPES.includes(sp.type as CourrierType) ? (sp.type as CourrierType) : undefined;
  const q = sp.q?.trim().slice(0, 100) || undefined;
  const overdue = sp.retard === "1" && !status;
  const departmentId = sp.service || undefined;
  const du = isDay(sp.du) ? sp.du : undefined;
  const au = isDay(sp.au) ? sp.au : undefined;
  const page = Math.max(1, Math.min(10_000, Number.parseInt(sp.page ?? "1", 10) || 1));

  const filters: ListFilters = {
    status,
    direction,
    q,
    overdue,
    type,
    departmentId,
    from: du ? new Date(`${du}T00:00:00Z`) : undefined,
    to: au ? new Date(`${au}T00:00:00Z`) : undefined,
  };
  /** Paramètres « propres » à remettre dans les liens. */
  const params: SearchParams = {
    statut: status,
    sens: direction,
    q,
    retard: overdue ? "1" : undefined,
    type,
    service: departmentId,
    du,
    au,
  };
  return { filters, params, page };
}

export function toQuery(params: SearchParams, patch: Partial<SearchParams> = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...patch })) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : "";
}
