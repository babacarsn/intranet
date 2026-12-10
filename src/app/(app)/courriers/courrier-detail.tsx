import { CircleCheck, History, MessageSquare, Send, UserPlus } from "lucide-react";
import { canManage, type CurrentUser } from "@/lib/session";
import { formatDate, formatDateTime } from "@/lib/format";
import { initials } from "@/lib/format";
import { addComment, assignCourrier, changeStatus } from "./actions";
import { canChangeStatus, getCourrier, listOrgUsers } from "./data";
import { DIRECTION_LABEL } from "./status-meta";
import { StatusBadge } from "./status-badge";
import { SubmitButton } from "./submit-button";

type Detail = NonNullable<Awaited<ReturnType<typeof getCourrier>>>;
type OrgUser = Awaited<ReturnType<typeof listOrgUsers>>[number];

const NEXT_STATUS = {
  A_TRAITER: { status: "EN_COURS", label: "Commencer le traitement" },
  EN_COURS: { status: "TRAITE", label: "Marquer comme traité" },
  TRAITE: { status: "ARCHIVE", label: "Archiver" },
  ARCHIVE: null,
} as const;

export function CourrierDetail({ courrier: c, user, users }: { courrier: Detail; user: CurrentUser; users: OrgUser[] }) {
  const next = NEXT_STATUS[c.status];
  const mayChange = canChangeStatus(user, c);

  return (
    <aside aria-label={`Courrier ${c.reference}`} className="card flex flex-col gap-5 p-6">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] font-bold text-muted">{c.reference}</span>
        <StatusBadge status={c.status} />
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="text-xl font-extrabold leading-snug">{c.subject}</h2>
        {c.priority === "URGENTE" && <span className="self-start rounded-md bg-[#FDECEC] px-2 py-0.5 text-xs font-bold text-[#B42318]">Urgent</span>}
        {c.summary && <p className="whitespace-pre-line text-sm leading-relaxed text-body">{c.summary}</p>}
      </div>

      <dl className="text-sm">
        {[
          ["Correspondant", c.correspondent],
          ["Sens", DIRECTION_LABEL[c.direction]],
          [c.direction === "ENTRANT" ? "Reçu le" : "Envoyé le", formatDate(c.receivedAt)],
          ["Affecté à", c.assignee?.name ?? "Non affecté"],
          ["Enregistré par", c.createdBy.name],
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 border-t border-[#EEF1F6] py-3">
            <dt className="text-muted">{k}</dt>
            <dd className="text-right font-semibold">{v}</dd>
          </div>
        ))}
      </dl>

      {/* Actions */}
      {(canManage(user) || (mayChange && next)) && (
        <div className="flex flex-col gap-3 rounded-2xl bg-page p-4">
          {canManage(user) && (
            <form action={assignCourrier.bind(null, c.id)} className="flex flex-col gap-2">
              <label htmlFor="assigneeId" className="flex items-center gap-2 text-sm font-bold">
                <UserPlus className="size-4 text-brand-600" aria-hidden />
                Affecter à
              </label>
              <div className="flex gap-2">
                <select id="assigneeId" name="assigneeId" defaultValue={c.assigneeId ?? ""} required className="input min-w-0 flex-1">
                  <option value="" disabled>Choisir une personne…</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{u.name}{u.jobTitle ? ` — ${u.jobTitle}` : ""}</option>
                  ))}
                </select>
                <SubmitButton className="btn-secondary">Affecter</SubmitButton>
              </div>
            </form>
          )}
          {mayChange && next && (
            <form action={changeStatus.bind(null, c.id)}>
              <input type="hidden" name="status" value={next.status} />
              <SubmitButton className="btn-primary w-full">
                <CircleCheck className="size-[18px]" aria-hidden />
                {next.label}
              </SubmitButton>
            </form>
          )}
        </div>
      )}

      {/* Historique */}
      <section aria-labelledby="hist-title" className="flex flex-col gap-3">
        <h3 id="hist-title" className="flex items-center gap-2 text-sm font-bold text-muted">
          <History className="size-4" aria-hidden />
          Historique
        </h3>
        <ol className="flex flex-col gap-3.5">
          {c.events.map((e) => (
            <li key={e.id} className="flex gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 text-[11px] font-bold text-brand-700" aria-hidden>
                {e.type === "COMMENT" ? <MessageSquare className="size-3.5" /> : initials(e.author.name)}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5 text-sm">
                <span className={e.type === "COMMENT" ? "whitespace-pre-line rounded-xl bg-soft px-3 py-2 text-body" : "font-semibold"}>
                  {e.type === "STATUS_CHANGED" ? `Passé à « ${e.message.replace(/^Statut : /, "")} »` : e.message}
                </span>
                <span className="text-xs text-muted">{e.author.name} · {formatDateTime(e.createdAt)}</span>
              </span>
            </li>
          ))}
        </ol>
        <form action={addComment.bind(null, c.id)} className="mt-1 flex flex-col gap-2">
          <label htmlFor="message" className="sr-only">Ajouter un commentaire</label>
          <textarea id="message" name="message" rows={2} required maxLength={2000} placeholder="Ajouter un commentaire…" className="input min-h-20 resize-y py-2.5" />
          <SubmitButton className="btn-secondary self-end">
            <Send className="size-4" aria-hidden />
            Commenter
          </SubmitButton>
        </form>
      </section>
    </aside>
  );
}

