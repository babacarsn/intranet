// Téléchargement / aperçu protégé d'une pièce jointe.
// Le fichier n'est servi que si l'utilisateur a accès au module ET au courrier.
import { auth } from "@/auth";
import { getAccessibleModules } from "@/lib/session";
import { getObject, INLINE_TYPES } from "@/lib/storage";
import { getCourrier } from "@/app/(app)/courriers/data";

export async function GET(req: Request, { params }: { params: Promise<{ id: string; attachmentId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return new Response("Non connecté", { status: 401 });
  const user = session.user;

  const modules = await getAccessibleModules(user);
  if (!modules.some((m) => m.key === "courriers")) return new Response("Introuvable", { status: 404 });

  const { id, attachmentId } = await params;
  const courrier = await getCourrier(user, id);
  const att = courrier?.attachments.find((a) => a.id === attachmentId);
  if (!att) return new Response("Introuvable", { status: 404 });

  let data: Buffer;
  try {
    data = await getObject(att.storageKey);
  } catch {
    return new Response("Fichier manquant", { status: 404 });
  }

  const download = new URL(req.url).searchParams.has("telecharger") || !INLINE_TYPES.has(att.mimeType);
  const encoded = encodeURIComponent(att.fileName);
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": att.mimeType,
      "Content-Length": String(data.length),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${encoded}"; filename*=UTF-8''${encoded}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=0, must-revalidate",
      // Un fichier déposé ne doit jamais pouvoir exécuter de script dans le domaine de l'intranet.
      // (Le lecteur PDF du navigateur ne fonctionne pas en mode « sandbox », d'où l'exception.)
      ...(att.mimeType === "application/pdf" ? {} : { "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox" }),
    },
  });
}
