import Link from "next/link";
import {
  AlarmClock,
  CircleCheck,
  CornerUpLeft,
  Download,
  Eye,
  FileImage,
  FileText,
  History,
  Link2,
  MessageSquare,
  Paperclip,
  Pencil,
  Printer,
  Send,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { canManage, type CurrentUser } from "@/lib/session";
import { formatDate, formatDateTime, initials } from "@/lib/format";
import { formatSize, INLINE_TYPES } from "@/lib/storage";
import { addAttachments, addComment, assignCourrier, changeStatus, deleteCourrier, removeAttachment } from "./actions";
import {
  canChangeStatus,
  canDelete,
  canEdit,
  canRemoveAttachment,
  isOverdue,
  listOrgUsers,
  type CourrierDetailData,
} from "./data";
import { CHANNEL_LABEL, DIRECTION_LABEL, TYPE_LABEL } from "./status-meta";
import { StatusBadge } from "./status-badge";
import { SubmitButton } from "./submit-button";
import { AttachmentUpload } from "./attachment-upload";
import { DeleteCourrier } from "./delete-courrier";

type OrgUser = Awaited<ReturnType<typeof listOrgUsers>>[number];

const NEXT_STATUS = {
  A_TRAITER: { status: "EN_COURS", label: "Commencer le traitement" },
  EN_COURS: { status: "TRAITE", label: "Marquer comme traité" },
  TRAITE: { status: "ARCHIVE", label: "Archiver" },
  ARCHIVE: null,
} as const;

export function CourrierDetail({ courrier: c, user, users }: { courrier: CourrierDetailData; user: CurrentUser; users: OrgUser[] }) {
  const next = NEXT_STATUS[c.status];
  const mayChange = canChangeStatus(user, c);
  const late = isOverdue(c);
  const mayEdit = canEdit(user, c);
  const mayReply = c.direction === "ENTRANT" && c.status !== "ARCHIVE";

  return (
    <aside aria-label={`Courrier ${c.reference}`} className="card flex flex-col gap-5 p-6">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] font-bold text-muted">{c.reference}</span>
        <StatusBadge status={c.status} />
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="text-xl font-extrabold leading-snug">{c.subject}</h2>
        {(c.priority === "URGENTE" || late) && (
          <div className="flex flex-wrap gap-2">
            {c.priority === "URGENTE" && <span className="rounded-md bg-[#FDECEC] px-2 py-0.5 text-xs font-bold text-[#B42318]">Urgent</span>}
            {late && (
              <span className="flex items-center gap-1 rounded-md bg-[#FDECEC] px-2 py-0.5 text-xs font-bold text-[#B42318]">
                <AlarmClock className="size-3.5" aria-hidden />
                En retard
              </span>
            )}
          </div>
        )}
        {c.summary && <p className="whitespace-pre-line text-sm leading-relaxed text-body">{c.summary}</p>}
      </div>

      {/* Boutons principaux */}
      {(mayEdit || mayReply) && (
        <div className="flex flex-wrap gap-2">
          {mayReply && (
            <Link href={`/courriers/nouveau?reponse=${c.id}`} className="btn-primary flex-1">
              <CornerUpLeft className="size-4" aria-hidden />
              Répondre
            </Link>
          )}
          {mayEdit && (
            <Link href={`/courriers/${c.id}/modifier`} className="btn-secondary flex-1">
              <Pencil className="size-4" aria-hidden />
              Modifier
            </Link>
          )}
        </div>
      )}
      <Link href={`/courriers/${c.id}/bordereau`} className="-mt-2 flex items-center gap-1.5 self-start text-sm font-semibold text-brand-700 hover:text-brand-900">
        <Printer className="size-4" aria-hidden />
        Bordereau de transmission
      </Link>

      {/* Liens réponse */}
      {(c.inReplyTo || c.replies.length > 0) && (
        <div className="flex flex-col gap-2 rounded-2xl bg-brand-50/60 p-3.5 text-sm">
          {c.inReplyTo && (
            <Link href={`/courriers?id=${c.inReplyTo.id}`} className="flex items-start gap-2 font-semibold text-brand-800 hover:underline">
              <Link2 className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>En réponse à {c.inReplyTo.reference} — {c.inReplyTo.subject}</span>
            </Link>
          )}
          {c.replies.map((r) => (
            <Link key={r.id} href={`/courriers?id=${r.id}`} className="flex items-start gap-2 font-semibold text-brand-800 hover:underline">
              <CornerUpLeft className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>Réponse : {r.reference} — {r.subject}</span>
            </Link>
          ))}
        </div>
      )}

      <dl className="text-sm">
        {[
          ["Correspondant", c.correspondent],
          ["Sens", DIRECTION_LABEL[c.direction]],
          ["Type", TYPE_LABEL[c.type]],
          [c.direction === "ENTRANT" ? "Reçu par" : "Envoyé par", CHANNEL_LABEL[c.channel]],
          ...(c.externalReference ? [["Réf. du correspondant", c.externalReference]] : []),
          [c.direction === "ENTRANT" ? "Reçu le" : "Envoyé le", formatDate(c.receivedAt)],
          ["Échéance", c.dueAt ? formatDate(c.dueAt) : "Aucune"],
          ["Service", c.department?.name ?? "Aucun"],
          ["Affecté à", c.assignee?.name ?? "Non affecté"],
          ["Enregistré par", c.createdBy.name],
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 border-t border-[#EEF1F6] py-3">
            <dt className="text-muted">{k}</dt>
            <dd className={`text-right font-semibold ${k === "Échéance" && late ? "text-[#B42318]" : ""}`}>{v}</dd>
          </div>
        ))}
        {c.copies.length > 0 && (
          <div className="flex justify-between gap-4 border-t border-[#EEF1F6] py-3">
            <dt className="flex items-center gap-1.5 text-muted"><Users className="size-4" aria-hidden />En copie</dt>
            <dd className="text-right font-semibold">{c.copies.map((x) => x.user.name).join(", ")}</dd>
          </div>
        )}
      </dl>

      {/* Pièces jointes */}
      <section aria-labelledby="att-title" className="flex flex-col gap-3">
        <h3 id="att-title" className="flex items-center gap-2 text-sm font-bold text-muted">
          <Paperclip className="size-4" aria-hidden />
          Pièces jointes ({c.attachments.length})
        </h3>
        {c.attachments.length > 0 && (
          <ul className="flex flex-col gap-2">
            {c.attachments.map((a) => {
              const url = `/api/courriers/${c.id}/pieces/${a.id}`;
              const Icon = a.mimeType.startsWith("image/") ? FileImage : FileText;
              return (
                <li key={a.id} className="flex items-center gap-3 rounded-xl border border-line p-2.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-soft text-brand-700">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-semibold" title={a.fileName}>{a.fileName}</span>
                    <span className="text-xs text-muted">{formatSize(a.size)} · {a.uploadedBy.name}</span>
                  </span>
                  <span className="flex shrink-0 items-center">
                    {INLINE_TYPES.has(a.mimeType) && (
                      <a href={url} target="_blank" rel="noopener" aria-label={`Afficher ${a.fileName}`} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink">
                        <Eye className="size-[18px]" aria-hidden />
                      </a>
                    )}
                    <a href={`${url}?telecharger`} aria-label={`Télécharger ${a.fileName}`} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink">
                      <Download className="size-[18px]" aria-hidden />
                    </a>
                    {canRemoveAttachment(user, a) && (
                      <form action={removeAttachment.bind(null, c.id, a.id)}>
                        <SubmitButton className="grid size-9 place-items-center rounded-lg text-muted hover:bg-[#FDECEC] hover:text-[#B42318]">
                          <X className="size-[18px]" aria-hidden />
                          <span className="sr-only">Retirer {a.fileName}</span>
                        </SubmitButton>
                      </form>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {(c.status !== "ARCHIVE" || user.role === "ADMIN") && <AttachmentUpload action={addAttachments.bind(null, c.id)} />}
      </section>

      {/* Traitement */}
      {(canManage(user) || (mayChange && next)) && (
        <div className="flex flex-col gap-3 rounded-2xl bg-page p-4">
          {canManage(user) && (
            <form action={assignCourrier.bind(null, c.id)} className="flex flex-col gap-2">
              <label htmlFor="assign-to" className="flex items-center gap-2 text-sm font-bold">
                <UserPlus className="size-4 text-brand-600" aria-hidden />
                Affecter à
              </label>
              <div className="flex gap-2">
                <select id="assign-to" name="assigneeId" defaultValue={c.assigneeId ?? ""} required className="input min-w-0 flex-1">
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

      {canDelete(user) && (
        <div className="border-t border-line pt-4">
          <DeleteCourrier action={deleteCourrier.bind(null, c.id)} reference={c.reference} />
        </div>
      )}
    </aside>
  );
}
