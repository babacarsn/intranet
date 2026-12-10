"use client";

import Link from "next/link";
import { useActionState } from "react";
import clsx from "clsx";
import { createCourrier } from "../actions";

type U = { id: string; name: string; jobTitle: string | null };

function FieldError({ msg }: { msg?: string }) {
  return msg ? <p className="mt-1.5 text-sm font-semibold text-[#B42318]">{msg}</p> : null;
}

export function NewCourrierForm({ users, today }: { users: U[]; today: string }) {
  const [state, action, pending] = useActionState(createCourrier, undefined);
  const fe = state?.fieldErrors ?? {};
  const v = state?.values ?? {};

  return (
    <form key={JSON.stringify(v)} action={action} className="flex flex-col gap-5" noValidate>
      <fieldset>
        <legend className="label">Sens du courrier</legend>
        <div className="grid grid-cols-2 gap-3">
          {[
            { v: "ENTRANT", l: "Entrant", d: "Reçu par l’entreprise" },
            { v: "SORTANT", l: "Sortant", d: "Envoyé par l’entreprise" },
          ].map((o, i) => (
            <label key={o.v} className="flex cursor-pointer flex-col gap-0.5 rounded-xl border border-line-strong p-3.5 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
              <span className="flex items-center gap-2 font-bold">
                <input type="radio" name="direction" value={o.v} defaultChecked={v.direction ? v.direction === o.v : i === 0} className="accent-brand-600" />
                {o.l}
              </span>
              <span className="pl-6 text-[13px] text-muted">{o.d}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="correspondent" className="label">Correspondant</label>
          <input id="correspondent" name="correspondent" required defaultValue={v.correspondent} className={clsx("input", fe.correspondent && "border-[#B42318]")} placeholder="Ex. Mairie de Dakar" aria-invalid={!!fe.correspondent} />
          <FieldError msg={fe.correspondent} />
        </div>
        <div>
          <label htmlFor="receivedAt" className="label">Date</label>
          <input id="receivedAt" name="receivedAt" type="date" required defaultValue={v.receivedAt || today} className={clsx("input", fe.receivedAt && "border-[#B42318]")} />
          <FieldError msg={fe.receivedAt} />
        </div>
      </div>

      <div>
        <label htmlFor="subject" className="label">Objet</label>
        <input id="subject" name="subject" required defaultValue={v.subject} className={clsx("input", fe.subject && "border-[#B42318]")} placeholder="Ex. Demande d’autorisation de travaux" aria-invalid={!!fe.subject} />
        <FieldError msg={fe.subject} />
      </div>

      <div>
        <label htmlFor="summary" className="label">Résumé <span className="font-normal text-muted">(facultatif)</span></label>
        <textarea id="summary" name="summary" rows={4} defaultValue={v.summary} className="input resize-y py-2.5" placeholder="Points importants du courrier…" />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="priority" className="label">Priorité</label>
          <select id="priority" name="priority" defaultValue={v.priority || "NORMALE"} className="input">
            <option value="NORMALE">Normale</option>
            <option value="URGENTE">Urgente</option>
          </select>
        </div>
        <div>
          <label htmlFor="assigneeId" className="label">Affecter à <span className="font-normal text-muted">(facultatif)</span></label>
          <select id="assigneeId" name="assigneeId" defaultValue={v.assigneeId ?? ""} className="input">
            <option value="">Personne pour l’instant</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.name}{u.jobTitle ? ` — ${u.jobTitle}` : ""}</option>
            ))}
          </select>
        </div>
      </div>

      {state?.error && (
        <p role="alert" className="rounded-xl bg-[#FDECEC] px-4 py-3 text-sm font-semibold text-[#B42318]">{state.error}</p>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
        <Link href="/courriers" className="btn-secondary">Annuler</Link>
        <button type="submit" disabled={pending} className="btn-primary px-6">
          {pending ? "Enregistrement…" : "Enregistrer le courrier"}
        </button>
      </div>
    </form>
  );
}
