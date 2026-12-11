// Validation commune des fichiers envoyés (courriers, workflows…).
import "server-only";
import { ALLOWED_TYPES, MAX_FILE_SIZE, MAX_FILES_PER_UPLOAD, MAX_UPLOAD_TOTAL, sniffMatches } from "./storage";

export type PreparedFile = { name: string; mime: string; buf: Buffer; ext: string };

export async function prepareFiles(formData: FormData, field = "files"): Promise<{ files: PreparedFile[] } | { error: string }> {
  const raw = formData.getAll(field).filter((f): f is File => f instanceof File && f.size > 0);
  if (raw.length > MAX_FILES_PER_UPLOAD) return { error: `${MAX_FILES_PER_UPLOAD} fichiers maximum à la fois.` };
  if (raw.reduce((n, f) => n + f.size, 0) > MAX_UPLOAD_TOTAL) return { error: "25 Mo maximum par envoi." };
  const files: PreparedFile[] = [];
  for (const f of raw) {
    if (f.size > MAX_FILE_SIZE) return { error: `« ${f.name} » dépasse 10 Mo.` };
    const ext = ALLOWED_TYPES[f.type];
    if (!ext) return { error: `« ${f.name} » : format non accepté (PDF, image ou Word).` };
    const buf = Buffer.from(await f.arrayBuffer());
    if (!sniffMatches(f.type, buf)) return { error: `« ${f.name} » semble corrompu ou n’est pas du type annoncé.` };
    const name = f.name.replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 180) || `fichier.${ext}`;
    files.push({ name, mime: f.type, buf, ext });
  }
  return { files };
}
