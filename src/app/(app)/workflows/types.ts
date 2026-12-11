// Types et validation partagés (client et serveur) du module Workflows.
// Un circuit décrit son formulaire (champs) et ses étapes de validation ;
// chaque demande garde une copie des deux au moment de sa soumission.
import { z } from "zod";

export const FIELD_TYPES = {
  text: "Texte court",
  textarea: "Texte long",
  number: "Nombre",
  amount: "Montant (FCFA)",
  date: "Date",
  select: "Liste de choix",
} as const;
export type FieldType = keyof typeof FIELD_TYPES;

export const fieldSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]{1,40}$/),
  label: z.string().trim().min(1, "Chaque champ doit avoir un libellé.").max(80),
  type: z.enum(Object.keys(FIELD_TYPES) as [FieldType, ...FieldType[]]),
  required: z.boolean(),
  options: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
});
export type WorkflowField = z.infer<typeof fieldSchema>;

export const APPROVER_TYPES = {
  ROLE: "Un responsable (rôle)",
  DEPARTMENT: "Un membre d’un service",
  USER: "Une personne précise",
} as const;
export type ApproverType = keyof typeof APPROVER_TYPES;

export const stepSchema = z
  .object({
    name: z.string().trim().min(1, "Chaque étape doit avoir un nom.").max(80),
    approverType: z.enum(["ROLE", "DEPARTMENT", "USER"]),
    role: z.enum(["MANAGER", "ADMIN"]).optional(),
    departmentId: z.string().optional(),
    userId: z.string().optional(),
  })
  .refine((s) => (s.approverType === "ROLE" ? !!s.role : s.approverType === "DEPARTMENT" ? !!s.departmentId : !!s.userId), {
    message: "Choisissez le valideur de chaque étape.",
  });
export type WorkflowStep = z.infer<typeof stepSchema>;

export const circuitSchema = z.object({
  name: z.string().trim().min(3, "Donnez un nom au circuit.").max(100),
  description: z.string().trim().max(500).optional(),
  category: z.string().trim().max(60).optional(),
  active: z.boolean(),
  fields: z
    .array(fieldSchema)
    .max(20)
    .refine((fs) => new Set(fs.map((f) => f.id)).size === fs.length, "Deux champs ont le même identifiant.")
    .refine((fs) => fs.every((f) => f.type !== "select" || (f.options?.length ?? 0) >= 2), "Une liste de choix doit avoir au moins deux options."),
  steps: z.array(stepSchema).min(1, "Ajoutez au moins une étape de validation.").max(8),
});
export type CircuitInput = z.infer<typeof circuitSchema>;

export const REQUEST_STATUS = {
  EN_COURS: { label: "En validation", className: "bg-[#E5EDFF] text-[#2546A8]" },
  VALIDEE: { label: "Validée", className: "bg-brand-50 text-brand-700" },
  REJETEE: { label: "Rejetée", className: "bg-[#FDECEC] text-[#B42318]" },
  ANNULEE: { label: "Annulée", className: "bg-[#EEF1F6] text-[#44506A]" },
} as const;
export type RequestStatus = keyof typeof REQUEST_STATUS;

export const ROLE_LABEL = { MANAGER: "Responsable", ADMIN: "Administrateur" } as const;

export const amountFmt = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

/** Affichage lisible d'une valeur saisie. */
export function displayValue(field: WorkflowField, value: unknown): string {
  if (value === undefined || value === null || value === "") return "—";
  if (field.type === "amount") return `${amountFmt.format(Number(value))} FCFA`;
  if (field.type === "date") {
    const d = new Date(`${value}T12:00:00Z`);
    return Number.isNaN(d.getTime()) ? String(value) : new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" }).format(d);
  }
  return String(value);
}

/** Construit le schéma Zod qui valide les valeurs saisies pour une liste de champs. */
export function valuesSchema(fields: WorkflowField[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of fields) {
    let s: z.ZodTypeAny;
    const req = `« ${f.label} » est obligatoire.`;
    switch (f.type) {
      case "number":
      case "amount":
        s = z.coerce.number({ message: `« ${f.label} » doit être un nombre.` }).min(0, `« ${f.label} » doit être positif.`).max(1e13);
        break;
      case "date":
        s = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, `« ${f.label} » : date invalide.`);
        break;
      case "select":
        s = z.enum((f.options ?? [""]) as [string, ...string[]], { message: `Choisissez une valeur pour « ${f.label} ».` });
        break;
      case "textarea":
        s = z.string().trim().max(5000);
        break;
      default:
        s = z.string().trim().max(300);
    }
    if (f.required) {
      shape[f.id] = z.preprocess((v) => (v === "" || v === null ? undefined : v), z.any().refine((v) => v !== undefined, req).pipe(s));
    } else {
      shape[f.id] = z.preprocess((v) => (v === "" || v === null ? undefined : v), s.optional());
    }
  }
  return z.object(shape);
}
