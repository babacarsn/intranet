"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { WfFormState } from "../actions";
import { APPROVER_TYPES, FIELD_TYPES, type ApproverType, type CircuitInput, type FieldType, type WorkflowField, type WorkflowStep } from "../types";

type Option = { id: string; name: string };

function slug(label: string, taken: Set<string>) {
  const base =
    label
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 30) || "champ";
  let id = base;
  for (let i = 2; taken.has(id); i++) id = `${base}_${i}`;
  return id;
}

function move<T>(xs: T[], i: number, d: -1 | 1) {
  const j = i + d;
  if (j < 0 || j >= xs.length) return xs;
  const out = [...xs];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

type FieldDraft = WorkflowField & { optionsText: string; isNew?: boolean };

export function CircuitEditor({
  action,
  initial,
  departments,
  users,
}: {
  action: (p: WfFormState, fd: FormData) => Promise<WfFormState>;
  initial: CircuitInput;
  departments: Option[];
  users: Option[];
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [name, setName] = useState(initial.name);
  const [category, setCategory] = useState(initial.category ?? "");
  const [description, setDescription] = useState(initial.description ?? "");
  const [active, setActive] = useState(initial.active);
  const [fields, setFields] = useState<FieldDraft[]>(initial.fields.map((f) => ({ ...f, optionsText: (f.options ?? []).join("\n") })));
  const [steps, setSteps] = useState<WorkflowStep[]>(initial.steps);

  const updateField = (i: number, patch: Partial<FieldDraft>) => setFields((fs) => fs.map((f, k) => (k === i ? { ...f, ...patch } : f)));
  const updateStep = (i: number, patch: Partial<WorkflowStep>) => setSteps((ss) => ss.map((s, k) => (k === i ? { ...s, ...patch } : s)));

  // Les nouveaux champs reçoivent un identifiant tiré du libellé ; les anciens gardent le leur.
  const payload: CircuitInput = (() => {
    const taken = new Set(fields.filter((f) => !f.isNew).map((f) => f.id));
    return {
      name,
      category,
      description,
      active,
      fields: fields.map(({ optionsText, isNew, ...f }) => {
        const id = isNew ? slug(f.label, taken) : f.id;
        if (isNew) taken.add(id);
        return { ...f, id, options: f.type === "select" ? optionsText.split("\n").map((o) => o.trim()).filter(Boolean) : undefined };
      }),
      steps,
    };
  })();

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <input type="hidden" name="circuit" value={JSON.stringify(payload)} />

      {/* Informations */}
      <section className="card flex flex-col gap-5 p-6 md:p-7">
        <h2 className="text-lg font-extrabold">Informations</h2>
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label htmlFor="c-name" className="label">Nom du circuit</label>
            <input id="c-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required className="input" placeholder="Ex. Demande de congé" />
          </div>
          <div>
            <label htmlFor="c-cat" className="label">Catégorie <span className="font-normal text-muted">(facultatif)</span></label>
            <input id="c-cat" value={category} onChange={(e) => setCategory(e.target.value)} maxLength={60} className="input" placeholder="Ex. Ressources humaines" />
          </div>
        </div>
        <div>
          <label htmlFor="c-desc" className="label">Description <span className="font-normal text-muted">(facultatif)</span></label>
          <textarea id="c-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} rows={2} className="input resize-y py-2.5" placeholder="À quoi sert ce circuit ?" />
        </div>
        <label className="flex cursor-pointer items-center gap-3 self-start">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-5 accent-brand-600" />
          <span className="flex flex-col">
            <span className="font-bold">Circuit actif</span>
            <span className="text-sm text-muted">Décochez pour qu’il ne soit plus proposé ; les demandes en cours continuent.</span>
          </span>
        </label>
      </section>

      {/* Étapes */}
      <section className="card flex flex-col gap-4 p-6 md:p-7">
        <div>
          <h2 className="text-lg font-extrabold">Étapes de validation</h2>
          <p className="text-sm text-muted">Dans l’ordre. Le demandeur ne valide jamais sa propre demande ; un administrateur peut débloquer une étape.</p>
        </div>
        <ol className="flex flex-col gap-3">
          {steps.map((s, i) => (
            <li key={i} className="flex flex-col gap-3 rounded-2xl border border-line p-4 md:flex-row md:items-end">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-50 font-extrabold text-brand-700 md:mb-1">{i + 1}</span>
              <div className="grid flex-1 gap-3 md:grid-cols-3">
                <div>
                  <label htmlFor={`s-name-${i}`} className="label">Nom de l’étape</label>
                  <input id={`s-name-${i}`} value={s.name} onChange={(e) => updateStep(i, { name: e.target.value })} maxLength={80} className="input" placeholder="Ex. Validation RH" />
                </div>
                <div>
                  <label htmlFor={`s-type-${i}`} className="label">Valideur</label>
                  <select id={`s-type-${i}`} value={s.approverType} onChange={(e) => updateStep(i, { approverType: e.target.value as ApproverType, role: e.target.value === "ROLE" ? "MANAGER" : undefined, departmentId: undefined, userId: undefined })} className="input">
                    {(Object.keys(APPROVER_TYPES) as ApproverType[]).map((t) => <option key={t} value={t}>{APPROVER_TYPES[t]}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor={`s-who-${i}`} className="label">{s.approverType === "ROLE" ? "Rôle" : s.approverType === "DEPARTMENT" ? "Service" : "Personne"}</label>
                  {s.approverType === "ROLE" ? (
                    <select id={`s-who-${i}`} value={s.role ?? "MANAGER"} onChange={(e) => updateStep(i, { role: e.target.value as "MANAGER" | "ADMIN" })} className="input">
                      <option value="MANAGER">Un responsable (ou admin)</option>
                      <option value="ADMIN">Un administrateur</option>
                    </select>
                  ) : s.approverType === "DEPARTMENT" ? (
                    <select id={`s-who-${i}`} value={s.departmentId ?? ""} onChange={(e) => updateStep(i, { departmentId: e.target.value })} className="input">
                      <option value="" disabled>Choisir un service…</option>
                      {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  ) : (
                    <select id={`s-who-${i}`} value={s.userId ?? ""} onChange={(e) => updateStep(i, { userId: e.target.value })} className="input">
                      <option value="" disabled>Choisir une personne…</option>
                      {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </select>
                  )}
                </div>
              </div>
              <div className="flex gap-1">
                <button type="button" onClick={() => setSteps((ss) => move(ss, i, -1))} disabled={i === 0} aria-label={`Monter l’étape ${i + 1}`} className="grid size-11 place-items-center rounded-xl border border-line-strong disabled:opacity-40"><ArrowUp className="size-4" aria-hidden /></button>
                <button type="button" onClick={() => setSteps((ss) => move(ss, i, 1))} disabled={i === steps.length - 1} aria-label={`Descendre l’étape ${i + 1}`} className="grid size-11 place-items-center rounded-xl border border-line-strong disabled:opacity-40"><ArrowDown className="size-4" aria-hidden /></button>
                <button type="button" onClick={() => setSteps((ss) => ss.filter((_, k) => k !== i))} aria-label={`Supprimer l’étape ${i + 1}`} className="grid size-11 place-items-center rounded-xl border border-[#F3C7C7] text-[#B42318] hover:bg-[#FDECEC]"><Trash2 className="size-4" aria-hidden /></button>
              </div>
            </li>
          ))}
        </ol>
        <button type="button" onClick={() => setSteps((ss) => [...ss, { name: "", approverType: "ROLE", role: "MANAGER" }])} disabled={steps.length >= 8} className="btn-secondary self-start">
          <Plus className="size-4" aria-hidden />
          Ajouter une étape
        </button>
      </section>

      {/* Champs */}
      <section className="card flex flex-col gap-4 p-6 md:p-7">
        <div>
          <h2 className="text-lg font-extrabold">Formulaire de la demande</h2>
          <p className="text-sm text-muted">L’objet de la demande et les pièces jointes sont toujours demandés. Ajoutez les informations propres à ce circuit.</p>
        </div>
        <ul className="flex flex-col gap-3">
          {fields.map((f, i) => (
            <li key={i} className="flex flex-col gap-3 rounded-2xl border border-line p-4 md:flex-row md:items-start">
              <div className="grid flex-1 gap-3 md:grid-cols-[2fr_1fr_auto]">
                <div>
                  <label htmlFor={`f-label-${i}`} className="label">Libellé</label>
                  <input id={`f-label-${i}`} value={f.label} onChange={(e) => updateField(i, { label: e.target.value })} maxLength={80} className="input" placeholder="Ex. Montant TTC" />
                </div>
                <div>
                  <label htmlFor={`f-type-${i}`} className="label">Type</label>
                  <select id={`f-type-${i}`} value={f.type} onChange={(e) => updateField(i, { type: e.target.value as FieldType })} className="input">
                    {(Object.keys(FIELD_TYPES) as FieldType[]).map((t) => <option key={t} value={t}>{FIELD_TYPES[t]}</option>)}
                  </select>
                </div>
                <label className="flex min-h-11 cursor-pointer items-center gap-2 md:mt-[26px]">
                  <input type="checkbox" checked={f.required} onChange={(e) => updateField(i, { required: e.target.checked })} className="size-5 accent-brand-600" />
                  <span className="text-sm font-semibold">Obligatoire</span>
                </label>
                {f.type === "select" && (
                  <div className="md:col-span-3">
                    <label htmlFor={`f-opts-${i}`} className="label">Choix proposés <span className="font-normal text-muted">(un par ligne)</span></label>
                    <textarea id={`f-opts-${i}`} value={f.optionsText} onChange={(e) => updateField(i, { optionsText: e.target.value })} rows={3} className="input resize-y py-2.5" />
                  </div>
                )}
              </div>
              <div className="flex gap-1 md:mt-[26px]">
                <button type="button" onClick={() => setFields((fs) => move(fs, i, -1))} disabled={i === 0} aria-label={`Monter le champ ${f.label || i + 1}`} className="grid size-11 place-items-center rounded-xl border border-line-strong disabled:opacity-40"><ArrowUp className="size-4" aria-hidden /></button>
                <button type="button" onClick={() => setFields((fs) => move(fs, i, 1))} disabled={i === fields.length - 1} aria-label={`Descendre le champ ${f.label || i + 1}`} className="grid size-11 place-items-center rounded-xl border border-line-strong disabled:opacity-40"><ArrowDown className="size-4" aria-hidden /></button>
                <button type="button" onClick={() => setFields((fs) => fs.filter((_, k) => k !== i))} aria-label={`Supprimer le champ ${f.label || i + 1}`} className="grid size-11 place-items-center rounded-xl border border-[#F3C7C7] text-[#B42318] hover:bg-[#FDECEC]"><Trash2 className="size-4" aria-hidden /></button>
              </div>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setFields((fs) => [...fs, { id: "", label: "", type: "text", required: false, optionsText: "", isNew: true }])} disabled={fields.length >= 20} className="btn-secondary self-start">
          <Plus className="size-4" aria-hidden />
          Ajouter un champ
        </button>
      </section>

      {state?.error && <p role="alert" className="rounded-xl bg-[#FDECEC] px-4 py-3 text-sm font-semibold text-[#B42318]">{state.error}</p>}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Link href="/workflows/circuits" className="btn-secondary">Annuler</Link>
        <button type="submit" disabled={pending} className="btn-primary px-6">{pending ? "Enregistrement…" : "Enregistrer le circuit"}</button>
      </div>
    </form>
  );
}
