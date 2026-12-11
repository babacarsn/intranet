// Stockage des fichiers joints.
// Implémentation sur disque local (dossier STORAGE_DIR). L'interface est volontairement
// minimale pour pouvoir la remplacer par un stockage S3 compatible en production.
import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(process.env.STORAGE_DIR ?? "./storage");

function resolveKey(key: string) {
  const full = path.resolve(ROOT, key);
  // Empêche toute sortie du dossier de stockage (../../etc/passwd).
  if (!full.startsWith(ROOT + path.sep)) throw new Error("Clé de stockage invalide.");
  return full;
}

export async function putObject(key: string, data: Buffer | Uint8Array) {
  const full = resolveKey(key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, data);
}

export async function getObject(key: string) {
  return readFile(resolveKey(key));
}

export async function deleteObject(key: string) {
  await rm(resolveKey(key), { force: true });
}

/** Supprime tout un dossier (ex. toutes les pièces d'un courrier supprimé). */
export async function deletePrefix(prefix: string) {
  await rm(resolveKey(prefix), { recursive: true, force: true });
}

// ---------- Règles d'envoi ----------

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 Mo
export const MAX_FILES_PER_UPLOAD = 10;
export const MAX_UPLOAD_TOTAL = 25 * 1024 * 1024; // 25 Mo par envoi

export const ALLOWED_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};

/** Types affichables directement dans le navigateur (aperçu). */
export const INLINE_TYPES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

/** Vérifie la signature réelle du fichier pour ne pas se fier au seul type annoncé. */
export function sniffMatches(mime: string, buf: Buffer) {
  const hex = buf.subarray(0, 8).toString("hex");
  switch (mime) {
    case "application/pdf":
      return buf.subarray(0, 5).toString("latin1") === "%PDF-";
    case "image/jpeg":
      return hex.startsWith("ffd8ff");
    case "image/png":
      return hex === "89504e470d0a1a0a";
    case "image/webp":
      return buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP";
    case "application/msword":
      return hex === "d0cf11e0a1b11ae1";
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      return hex.startsWith("504b0304");
    default:
      return false;
  }
}

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
}
