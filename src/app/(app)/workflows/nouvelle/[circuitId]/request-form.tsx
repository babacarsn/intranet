"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import clsx from "clsx";
import { Paperclip } from "lucide-react";
import type { WfFormState } from "../../actions";
import type { WorkflowField } from "../../types";

export function RequestForm({ action, fields }: { action: (p: WfFormState, fd: FormData) => Promise<WfFormState>; fields: WorkflowField[] }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [files, setFiles] = useState<File[]>([]);
  const fe = state?.fieldErrors ?? {};
  const v = state?.values ?? {};
  const tooBig = files.find((f) => f.size > 10 * 1024 * 1024);

  const err = (id: string) =>
    fe[id] ? (
      <p id={`err-${id}`} className="mt-1.5 text-sm font-semibold text-[#B42318]">{fe[id]}</p>
    ) : null;
  const cls = (id: string) => clsx("input", fe[id] && "border-[#B42318]");
  const aria = (id: string) => ({ "aria-invalid": !!fe[id], "aria-describedby": fe[id] ? `err-${id}` : undefined });

  return (
    <form key={JSON.stringify(v)} action={formAction} noValidate className="flex flex-col gap-5">
      <div>
        <label htmlFor="title" className="label">Objet de la demande</label>
        <input id="title" name="title" required maxLength={200} defaultValue={v.title} className={cls("title")} placeholder="Résumez votre demande en une phrase" {...aria("title")} />
        {err("title")}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {fields.map((f) => {
          const id = `f_${f.id}`;
          const label = (
            <label htmlFor={id} className="label">
              {f.label} {!f.required && <span className="font-normal text-muted">(facultatif)</span>}
            </label>
          );
          const common = { id, name: id, required: f.required, defaultValue: v[f.id], className: cls(f.id), ...aria(f.id) };
          const wide = f.type === "textarea";
          return (
            <div key={f.id} className={wide ? "md:col-span-2" : undefined}>
              {label}
              {f.type === "textarea" ? (
                <textarea {...common} rows={4} className={clsx(common.className, "resize-y py-2.5")} />
              ) : f.type === "select" ? (
                <select {...common} defaultValue={v[f.id] ?? ""}>
                  <option value="" disabled>Choisir…</option>
                  {f.options?.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : f.type === "amount" ? (
                <div className="relative">
                  <input {...common} type="number" inputMode="numeric" min={0} step={1} className={clsx(common.className, "pr-16")} />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">FCFA</span>
                </div>
              ) : (
                <input {...common} type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"} min={f.type === "number" ? 0 : undefined} step={f.type === "number" ? "any" : undefined} />
              )}
              {err(f.id)}
            </div>
          );
        })}
      </div>

      <div>
        <span className="label">Pièces justificatives <span className="font-normal text-muted">(facultatif)</span></span>
        <label className="flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed border-line-strong px-4 py-5 text-center hover:border-brand-500 hover:bg-brand-50/40">
          <Paperclip className="size-6 text-brand-600" aria-hidden />
          <span className="font-bold">Joindre des fichiers</span>
          <span className="text-[13px] text-muted">Devis, facture, justificatif… · PDF, image ou Word · 10 Mo max</span>
          <input type="file" name="files" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx" className="sr-only" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
        </label>
        {files.length > 0 && (
          <ul className="mt-2.5 flex flex-col gap-1.5 text-sm">
            {files.map((f) => (
              <li key={f.name + f.size} className="flex justify-between gap-3 rounded-lg bg-soft px-3 py-2">
                <span className="truncate font-semibold">{f.name}</span>
                <span className={f.size > 10 * 1024 * 1024 ? "font-bold text-[#B42318]" : "text-muted"}>{Math.max(1, Math.round(f.size / 1024))} Ko</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {(tooBig || state?.error) && (
        <p role="alert" className="rounded-xl bg-[#FDECEC] px-4 py-3 text-sm font-semibold text-[#B42318]">
          {tooBig ? `« ${tooBig.name} » dépasse 10 Mo.` : state?.error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
        <Link href="/workflows/nouvelle" className="btn-secondary">Annuler</Link>
        <button type="submit" disabled={pending || !!tooBig} className="btn-primary px-6">{pending ? "Envoi…" : "Envoyer la demande"}</button>
      </div>
    </form>
  );
}
