"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import clsx from "clsx";
import { Paperclip, Search, X } from "lucide-react";
import type { FormState } from "./actions";
import { CHANNEL_LABEL, CHANNELS, TYPE_LABEL, TYPES } from "./status-meta";

type Option = { id: string; name: string; jobTitle?: string | null };

export type CourrierFormValues = {
  direction: "ENTRANT" | "SORTANT";
  correspondent: string;
  subject: string;
  summary: string;
  type: string;
  channel: string;
  externalReference: string;
  receivedAt: string;
  dueAt: string;
  priority: "NORMALE" | "URGENTE";
  assigneeId: string;
  departmentId: string;
  copies: string[];
  inReplyToId: string;
};

function FieldError({ id, msg }: { id: string; msg?: string }) {
  return msg ? <p id={id} className="mt-1.5 text-sm font-semibold text-[#B42318]">{msg}</p> : null;
}

const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,application/pdf,image/jpeg,image/png,image/webp";

export function CourrierForm({
  mode,
  action,
  initial,
  users,
  departments,
  canAssign,
  replyTo,
  cancelHref,
}: {
  mode: "create" | "edit";
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  initial: CourrierFormValues;
  users: Option[];
  departments: Option[];
  /** false : l'utilisateur ne peut affecter qu'à lui-même (création) ou pas du tout (modification). */
  canAssign: boolean;
  replyTo?: { reference: string; subject: string };
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const fe = state?.fieldErrors ?? {};
  const v = { ...initial, ...(state?.values as Partial<CourrierFormValues> | undefined) };
  const lockDirection = mode === "edit" || !!replyTo;

  const [copies, setCopies] = useState<string[]>(v.copies ?? []);
  const [filter, setFilter] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const visibleUsers = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return f ? users.filter((u) => u.name.toLowerCase().includes(f)) : users;
  }, [filter, users]);

  const tooBig = files.find((f) => f.size > 10 * 1024 * 1024);
  const input = (name: keyof typeof fe) => clsx("input", fe[name] && "border-[#B42318]");

  return (
    <form key={JSON.stringify(state?.values ?? {})} action={formAction} className="flex flex-col gap-6" noValidate>
      {replyTo && (
        <p className="rounded-2xl bg-brand-50 px-4 py-3 text-sm text-brand-800">
          Réponse au courrier <strong>{replyTo.reference}</strong> — {replyTo.subject}. Le courrier d’origine passera en « Traité ».
        </p>
      )}
      <input type="hidden" name="inReplyToId" value={v.inReplyToId} />

      {/* Sens */}
      {/* Hors du fieldset : un champ dans un fieldset désactivé n'est pas envoyé. */}
      {lockDirection && <input type="hidden" name="direction" value={v.direction} />}
      <fieldset disabled={lockDirection}>
        <legend className="label">Sens du courrier</legend>
        <div className="grid grid-cols-2 gap-3">
          {[
            { val: "ENTRANT", l: "Entrant", d: "Reçu par l’entreprise" },
            { val: "SORTANT", l: "Sortant", d: "Envoyé par l’entreprise" },
          ].map((o) => (
            <label key={o.val} className="flex cursor-pointer flex-col gap-0.5 rounded-xl border border-line-strong p-3.5 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50 has-[:disabled]:cursor-default has-[:disabled]:opacity-70">
              <span className="flex items-center gap-2 font-bold">
                <input type="radio" name={lockDirection ? undefined : "direction"} value={o.val} defaultChecked={v.direction === o.val} className="accent-brand-600" />
                {o.l}
              </span>
              <span className="pl-6 text-[13px] text-muted">{o.d}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* Informations */}
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="correspondent" className="label">Correspondant</label>
          <input id="correspondent" name="correspondent" required defaultValue={v.correspondent} className={input("correspondent")} placeholder="Ex. Mairie de Dakar" aria-invalid={!!fe.correspondent} aria-describedby={fe.correspondent ? "err-correspondent" : undefined} />
          <FieldError id="err-correspondent" msg={fe.correspondent} />
        </div>
        <div>
          <label htmlFor="receivedAt" className="label">{v.direction === "SORTANT" ? "Date d’envoi" : "Date de réception"}</label>
          <input id="receivedAt" name="receivedAt" type="date" required defaultValue={v.receivedAt} className={input("receivedAt")} aria-invalid={!!fe.receivedAt} />
          <FieldError id="err-receivedAt" msg={fe.receivedAt} />
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        <div>
          <label htmlFor="type" className="label">Type</label>
          <select id="type" name="type" defaultValue={v.type} className="input">
            {TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="channel" className="label">{v.direction === "SORTANT" ? "Mode d’envoi" : "Mode de réception"}</label>
          <select id="channel" name="channel" defaultValue={v.channel} className="input">
            {CHANNELS.map((t) => <option key={t} value={t}>{CHANNEL_LABEL[t]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="externalReference" className="label">Réf. du correspondant <span className="font-normal text-muted">(facult.)</span></label>
          <input id="externalReference" name="externalReference" defaultValue={v.externalReference} maxLength={100} className="input" placeholder="Ex. N° 452/MD/2026" />
        </div>
      </div>

      <div>
        <label htmlFor="subject" className="label">Objet</label>
        <input id="subject" name="subject" required defaultValue={v.subject} className={input("subject")} placeholder="Ex. Demande d’autorisation de travaux" aria-invalid={!!fe.subject} aria-describedby={fe.subject ? "err-subject" : undefined} />
        <FieldError id="err-subject" msg={fe.subject} />
      </div>

      <div>
        <label htmlFor="summary" className="label">Résumé <span className="font-normal text-muted">(facultatif)</span></label>
        <textarea id="summary" name="summary" rows={3} defaultValue={v.summary} className="input resize-y py-2.5" placeholder="Points importants du courrier…" />
      </div>

      {/* Traitement */}
      <div className="grid gap-5 md:grid-cols-3">
        <div>
          <label htmlFor="departmentId" className="label">Service</label>
          <select id="departmentId" name="departmentId" defaultValue={v.departmentId} className="input">
            <option value="">Aucun service</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="dueAt" className="label">Échéance <span className="font-normal text-muted">(facultatif)</span></label>
          <input id="dueAt" name="dueAt" type="date" defaultValue={v.dueAt} className={input("dueAt")} aria-invalid={!!fe.dueAt} aria-describedby={fe.dueAt ? "err-dueAt" : undefined} />
          <FieldError id="err-dueAt" msg={fe.dueAt} />
        </div>
        <div>
          <label htmlFor="priority" className="label">Priorité</label>
          <select id="priority" name="priority" defaultValue={v.priority} className="input">
            <option value="NORMALE">Normale</option>
            <option value="URGENTE">Urgente</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="assigneeId" className="label">Affecter à {mode === "create" && <span className="font-normal text-muted">(facultatif)</span>}</label>
        {canAssign ? (
          <select id="assigneeId" name="assigneeId" defaultValue={v.assigneeId} className="input">
            <option value="">Personne pour l’instant</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}{u.jobTitle ? ` — ${u.jobTitle}` : ""}</option>)}
          </select>
        ) : (
          <>
            <input type="hidden" name="assigneeId" value={v.assigneeId} />
            <p className="text-sm text-muted">Seul un responsable peut changer l’affectation.</p>
          </>
        )}
      </div>

      {/* Copies */}
      <fieldset>
        <legend className="label">Mettre en copie <span className="font-normal text-muted">({copies.length} sélectionné{copies.length > 1 ? "s" : ""})</span></legend>
        {copies.map((id) => <input key={id} type="hidden" name="copies" value={id} />)}
        {copies.length > 0 && (
          <div className="mb-2.5 flex flex-wrap gap-2">
            {copies.map((id) => {
              const u = users.find((x) => x.id === id);
              return (
                <span key={id} className="flex items-center gap-1.5 rounded-full bg-brand-50 py-1 pl-3 pr-1 text-sm font-semibold text-brand-800">
                  {u?.name ?? "?"}
                  <button type="button" onClick={() => setCopies((c) => c.filter((x) => x !== id))} aria-label={`Retirer ${u?.name} de la copie`} className="grid size-6 place-items-center rounded-full hover:bg-brand-100">
                    <X className="size-3.5" aria-hidden />
                  </button>
                </span>
              );
            })}
          </div>
        )}
        <div className="rounded-xl border border-line-strong">
          <label className="flex items-center gap-2 border-b border-line px-3 text-muted">
            <Search className="size-4" aria-hidden />
            <span className="sr-only">Filtrer les collègues</span>
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrer les collègues…" className="min-h-10 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none" />
          </label>
          <ul className="max-h-44 overflow-y-auto p-1.5">
            {visibleUsers.map((u) => (
              <li key={u.id}>
                <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-sm hover:bg-soft">
                  <input
                    type="checkbox"
                    checked={copies.includes(u.id)}
                    onChange={(e) => setCopies((c) => (e.target.checked ? [...c, u.id] : c.filter((x) => x !== u.id)))}
                    className="size-4 accent-brand-600"
                  />
                  <span className="font-semibold">{u.name}</span>
                  {u.jobTitle && <span className="text-muted">— {u.jobTitle}</span>}
                </label>
              </li>
            ))}
            {visibleUsers.length === 0 && <li className="px-2 py-2 text-sm text-muted">Aucun collègue trouvé.</li>}
          </ul>
        </div>
      </fieldset>

      {/* Pièces jointes (création) */}
      {mode === "create" && (
        <div>
          <span className="label">Pièces jointes <span className="font-normal text-muted">(scan du courrier, annexes)</span></span>
          <label className="flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed border-line-strong px-4 py-6 text-center hover:border-brand-500 hover:bg-brand-50/40">
            <Paperclip className="size-6 text-brand-600" aria-hidden />
            <span className="font-bold">Choisir des fichiers</span>
            <span className="text-[13px] text-muted">PDF, image ou Word · 10 Mo max par fichier</span>
            <input type="file" name="files" multiple accept={ACCEPT} className="sr-only" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
          </label>
          {files.length > 0 && (
            <ul className="mt-2.5 flex flex-col gap-1.5 text-sm">
              {files.map((f) => (
                <li key={f.name + f.size} className="flex items-center justify-between gap-3 rounded-lg bg-soft px-3 py-2">
                  <span className="truncate font-semibold">{f.name}</span>
                  <span className={clsx("shrink-0", f.size > 10 * 1024 * 1024 ? "font-bold text-[#B42318]" : "text-muted")}>
                    {f.size > 1024 * 1024 ? `${(f.size / 1024 / 1024).toFixed(1).replace(".", ",")} Mo` : `${Math.max(1, Math.round(f.size / 1024))} Ko`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {(tooBig || state?.error) && (
        <p role="alert" className="rounded-xl bg-[#FDECEC] px-4 py-3 text-sm font-semibold text-[#B42318]">
          {tooBig ? `« ${tooBig.name} » dépasse 10 Mo : retirez-le ou choisissez un autre fichier.` : state?.error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
        <Link href={cancelHref} className="btn-secondary">Annuler</Link>
        <button type="submit" disabled={pending || !!tooBig} className="btn-primary px-6">
          {pending ? "Enregistrement…" : mode === "create" ? (replyTo ? "Enregistrer la réponse" : "Enregistrer le courrier") : "Enregistrer les modifications"}
        </button>
      </div>
    </form>
  );
}
