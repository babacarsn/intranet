// Données de démonstration : une organisation, quelques utilisateurs et des courriers.
// Lancer avec : npm run db:seed
import "dotenv/config";
import bcrypt from "bcryptjs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db, schema } from "./index";
import type { CourrierChannel, CourrierType } from "./schema";
import { MODULE_KEYS } from "../lib/modules";

const DEMO_PASSWORD = "Demo2026!";

async function main() {
  console.log("→ Nettoyage…");
  await db.delete(schema.organizations); // cascade sur tout le reste

  console.log("→ Organisation de démonstration");
  const [org] = await db
    .insert(schema.organizations)
    .values({ name: "Entreprise Démo", slug: "demo" })
    .returning();

  await db
    .insert(schema.organizationModules)
    .values(MODULE_KEYS.map((moduleKey) => ({ orgId: org.id, moduleKey })));

  console.log("→ Services");
  const deps = await db
    .insert(schema.departments)
    .values(["Direction", "Accueil", "Comptabilité", "Ressources humaines", "Commercial", "Informatique"].map((name) => ({ orgId: org.id, name })))
    .returning();
  const dep = Object.fromEntries(deps.map((d) => [d.name, d.id]));

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const people = [
    { name: "Sophie Martin", email: "admin@demo.sn", role: "ADMIN" as const, jobTitle: "Directrice administrative", departmentId: dep["Direction"] },
    { name: "Awa Diop", email: "awa@demo.sn", role: "MANAGER" as const, jobTitle: "Responsable du courrier", departmentId: dep["Accueil"] },
    { name: "Moussa Ndiaye", email: "moussa@demo.sn", role: "MEMBER" as const, jobTitle: "Agent d’accueil", departmentId: dep["Accueil"] },
    { name: "Fatou Sow", email: "fatou@demo.sn", role: "MEMBER" as const, jobTitle: "Comptable", departmentId: dep["Comptabilité"] },
    { name: "Ibrahima Fall", email: "ibrahima@demo.sn", role: "MEMBER" as const, jobTitle: "Technicien informatique", departmentId: dep["Informatique"] },
  ];
  const created = await db
    .insert(schema.users)
    .values(people.map((p) => ({ ...p, orgId: org.id, passwordHash })))
    .returning();
  const byEmail = Object.fromEntries(created.map((u) => [u.email, u]));
  const admin = byEmail["admin@demo.sn"];
  const awa = byEmail["awa@demo.sn"];
  const moussa = byEmail["moussa@demo.sn"];
  const fatou = byEmail["fatou@demo.sn"];

  // Droits : les membres n'ont accès qu'à certains modules
  await db.insert(schema.modulePermissions).values([
    ...["courriers", "documents", "communication", "workflows", "pilotage"].map((k) => ({ userId: awa.id, moduleKey: k })),
    ...["courriers", "communication", "support"].map((k) => ({ userId: moussa.id, moduleKey: k })),
    ...["finance", "courriers", "documents", "communication"].map((k) => ({ userId: fatou.id, moduleKey: k })),
    ...["courriers", "support"].map((k) => ({ userId: byEmail["ibrahima@demo.sn"].id, moduleKey: k })),
  ]);

  console.log("→ Courriers");
  // 9 h le jour donné, sans jamais dépasser l'heure actuelle (sinon l'historique serait dans le désordre).
  const d = (s: string) => new Date(Math.min(new Date(s + "T09:00:00Z").getTime(), Date.now() - 3 * 3600_000));
  const days = (n: number) => new Date(Date.now() + n * 86400_000);
  type Sample = {
    reference: string; direction: "ENTRANT" | "SORTANT"; correspondent: string; subject: string; receivedAt: Date;
    status: "A_TRAITER" | "EN_COURS" | "TRAITE"; priority: "NORMALE" | "URGENTE"; assigneeId: string | null;
    departmentId: string | null; dueAt: Date | null; copies?: string[]; summary?: string;
    type: CourrierType; channel: CourrierChannel; externalReference: string | null;
  };
  const samples: Sample[] = [
    { reference: "CE-2026-0001", type: "DEMANDE", channel: "MAIN_PROPRE", externalReference: "N° 452/MD/2026", direction: "ENTRANT", correspondent: "Mairie de Dakar", subject: "Demande d’autorisation de travaux", receivedAt: d("2026-12-05"), status: "A_TRAITER", priority: "URGENTE", assigneeId: null, departmentId: dep["Direction"], dueAt: days(3), summary: "La mairie demande les plans du projet d’extension avant instruction du dossier." },
    { reference: "CE-2026-0002", type: "LETTRE", channel: "POSTE", externalReference: null, direction: "ENTRANT", correspondent: "Banque partenaire", subject: "Relevé de compte novembre", receivedAt: d("2026-12-04"), status: "EN_COURS", priority: "NORMALE", assigneeId: fatou.id, departmentId: dep["Comptabilité"], dueAt: days(10) },
    { reference: "CE-2026-0003", type: "FACTURE", channel: "EMAIL", externalReference: "FA-2026-889", direction: "ENTRANT", correspondent: "Fournisseur Alpha", subject: "Facture n° 2026-889", receivedAt: d("2026-11-20"), status: "A_TRAITER", priority: "NORMALE", assigneeId: fatou.id, departmentId: dep["Comptabilité"], dueAt: days(-2), copies: [admin.id] },
    { reference: "CE-2026-0004", type: "CONVOCATION", channel: "COURSIER", externalReference: "IT/DK/118", direction: "ENTRANT", correspondent: "Inspection du travail", subject: "Avis de contrôle", receivedAt: d("2026-12-03"), status: "EN_COURS", priority: "URGENTE", assigneeId: awa.id, departmentId: dep["Ressources humaines"], dueAt: days(5), copies: [admin.id, fatou.id] },
    { reference: "CE-2026-0005", type: "RECLAMATION", channel: "EMAIL", externalReference: null, direction: "ENTRANT", correspondent: "Client Delta", subject: "Réclamation livraison", receivedAt: d("2026-12-01"), status: "TRAITE", priority: "NORMALE", assigneeId: moussa.id, departmentId: dep["Commercial"], dueAt: null },
    { reference: "CS-2026-0001", type: "LETTRE", channel: "EMAIL", externalReference: null, direction: "SORTANT", correspondent: "Client Delta", subject: "Réponse : Réclamation livraison", receivedAt: d("2026-12-02"), status: "TRAITE", priority: "NORMALE", assigneeId: moussa.id, departmentId: dep["Commercial"], dueAt: null },
  ];
  // Historique sur 11 mois pour la pagination et les statistiques (aléatoire mais reproductible).
  let seed = 42;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
  const correspondents = ["Ministère des Finances", "Sénélec", "Orange Sénégal", "Cabinet Ndiaye & Associés", "Port autonome de Dakar", "Chambre de commerce", "Fournisseur Alpha", "Client Delta", "Groupe Sahel", "Banque partenaire", "Agence de l’emploi", "Mairie de Thiès"];
  const subjects: Record<string, string[]> = {
    LETTRE: ["Demande d’information", "Suivi de dossier", "Courrier de relance"],
    FACTURE: ["Facture de prestation", "Facture de maintenance", "Avoir sur facture"],
    CONVOCATION: ["Convocation à une réunion", "Convocation à l’assemblée générale"],
    INVITATION: ["Invitation à un séminaire", "Invitation à la cérémonie annuelle"],
    DEMANDE: ["Demande de partenariat", "Demande de stage", "Demande de devis"],
    RECLAMATION: ["Réclamation client", "Contestation de facture"],
    CONTRAT: ["Projet de contrat", "Avenant au contrat"],
    NOTE: ["Note de service", "Note d’information"],
    AUTRE: ["Documents divers"],
  };
  const types = Object.keys(subjects) as CourrierType[];
  const channels: CourrierChannel[] = ["POSTE", "POSTE", "EMAIL", "EMAIL", "MAIN_PROPRE", "COURSIER"];
  const depIds = Object.values(dep);
  const staff = [awa.id, moussa.id, fatou.id, byEmail["ibrahima@demo.sn"].id];
  const history: (Sample & { treatedAfterDays?: number })[] = [];
  for (let i = 0; i < 46; i++) {
    const day = new Date(Date.UTC(2026, 0, 6) + Math.floor(rand() * 320) * 86400_000);
    const type = pick(types);
    const treated = rand() < 0.88;
    history.push({
      reference: `H-${i}`,
      direction: rand() < 0.3 ? "SORTANT" : "ENTRANT",
      type,
      channel: pick(channels),
      externalReference: rand() < 0.4 ? `${Math.floor(rand() * 900 + 100)}/${day.getUTCFullYear()}` : null,
      correspondent: pick(correspondents),
      subject: pick(subjects[type]),
      receivedAt: new Date(day.getTime() + 9 * 3600_000),
      status: treated ? "TRAITE" : "EN_COURS",
      priority: rand() < 0.15 ? "URGENTE" : "NORMALE",
      assigneeId: pick(staff),
      departmentId: pick(depIds),
      dueAt: new Date(day.getTime() + 7 * 86400_000 + 86399_000),
      treatedAfterDays: treated ? 1 + Math.floor(rand() * 9) : undefined,
    });
  }

  // Références dans l'ordre chronologique, par sens et par année.
  const all = [...history, ...samples].sort((a, b) => a.receivedAt.getTime() - b.receivedAt.getTime());
  const counters: Record<string, number> = {};
  const realRef: Record<string, string> = {};
  for (const s of all) {
    const prefix = `${s.direction === "ENTRANT" ? "CE" : "CS"}-${s.receivedAt.getUTCFullYear()}-`;
    counters[prefix] = (counters[prefix] ?? 0) + 1;
    realRef[s.reference] = prefix + String(counters[prefix]).padStart(4, "0");
  }

  const ids: Record<string, string> = {};
  for (const { copies, treatedAfterDays, ...s } of all as (Sample & { treatedAfterDays?: number })[]) {
    const [c] = await db
      .insert(schema.courriers)
      .values({ ...s, reference: realRef[s.reference], summary: s.summary ?? null, orgId: org.id, createdById: moussa.id, createdAt: s.receivedAt })
      .returning();
    ids[s.reference] = c.id;
    if (treatedAfterDays) {
      await db.insert(schema.courrierEvents).values({ courrierId: c.id, type: "STATUS_CHANGED", message: "Statut : Traité", authorId: s.assigneeId ?? awa.id, createdAt: new Date(s.receivedAt.getTime() + treatedAfterDays * 86400_000) });
    }
    if (copies?.length) await db.insert(schema.courrierCopies).values(copies.map((userId) => ({ courrierId: c.id, userId })));
    await db.insert(schema.courrierEvents).values({ courrierId: c.id, type: "CREATED", message: "Courrier enregistré", authorId: moussa.id, createdAt: s.receivedAt });
    if (s.assigneeId) {
      const who = created.find((u) => u.id === s.assigneeId)!;
      await db.insert(schema.courrierEvents).values({ courrierId: c.id, type: "ASSIGNED", message: `Affecté à ${who.name}`, authorId: awa.id, createdAt: new Date(s.receivedAt.getTime() + 3600_000) });
    }
  }
  // CS-0001 répond à CE-0005
  await db.update(schema.courriers).set({ inReplyToId: ids["CE-2026-0005"] }).where(eq(schema.courriers.id, ids["CS-2026-0001"]));
  await db.insert(schema.courrierEvents).values({ courrierId: ids["CE-2026-0005"], type: "REPLY", message: `Réponse enregistrée : ${realRef["CS-2026-0001"]}`, authorId: moussa.id, createdAt: d("2026-12-02") });

  // Quelques notifications de démonstration
  const notif = (userId: string, label: string, title: string, body: string, hoursAgo: number) => ({
    orgId: org.id, userId, moduleKey: "courriers", title: `${title} : ${realRef[label]}`, body, href: `/courriers?id=${ids[label]}`, createdAt: new Date(Date.now() - hoursAgo * 3600_000),
  });
  await db.insert(schema.notifications).values([
    notif(admin.id, "CE-2026-0003", "Vous êtes en copie", "Facture n° 2026-889 — Fournisseur Alpha", 30),
    notif(admin.id, "CE-2026-0004", "Vous êtes en copie", "Avis de contrôle — Inspection du travail", 50),
    notif(awa.id, "CE-2026-0004", "Courrier affecté", "Avis de contrôle — Inspection du travail", 49),
    notif(fatou.id, "CE-2026-0003", "Courrier affecté", "Facture n° 2026-889 — Fournisseur Alpha", 300),
  ]);

  // Pièce jointe d'exemple (petit PDF généré)
  const storageRoot = path.resolve(process.env.STORAGE_DIR ?? "./storage");
  await rm(storageRoot, { recursive: true, force: true });
  const key = `${org.id}/courriers/${ids["CE-2026-0001"]}/${crypto.randomUUID()}.pdf`;
  await mkdir(path.dirname(path.join(storageRoot, key)), { recursive: true });
  const pdf = samplePdf("Mairie de Dakar - Demande d'autorisation de travaux");
  await writeFile(path.join(storageRoot, key), pdf);
  await db.insert(schema.courrierAttachments).values({ courrierId: ids["CE-2026-0001"], fileName: "scan-mairie-dakar.pdf", mimeType: "application/pdf", size: pdf.length, storageKey: key, uploadedById: moussa.id });

  console.log("→ Actualités et événements");
  await db.insert(schema.announcements).values([
    { orgId: org.id, category: "Informations", title: "Maintenance du réseau samedi de 8 h à 12 h", imageUrl: "/images/news-1.jpg", createdAt: new Date(Date.now() - 2 * 3600_000) },
    { orgId: org.id, category: "Direction", title: "Fermeture des bureaux le 24 décembre à midi", imageUrl: "/images/news-2.jpg", createdAt: new Date(Date.now() - 26 * 3600_000) },
    { orgId: org.id, category: "Ressources humaines", title: "Trois nouveaux collaborateurs nous rejoignent", imageUrl: "/images/news-3.jpg", createdAt: new Date(Date.now() - 72 * 3600_000) },
  ]);
  await db.insert(schema.events).values([
    { orgId: org.id, title: "Maintenance du réseau", startsAt: new Date("2026-12-09T08:00:00Z"), endsAt: new Date("2026-12-09T12:00:00Z"), location: "Siège social", tag: "Important" },
    { orgId: org.id, title: "Formation interne", startsAt: new Date("2026-12-11T14:00:00Z"), endsAt: new Date("2026-12-11T16:00:00Z"), location: "Salle 204", tag: "Formation" },
  ]);

  console.log(`\n✓ Terminé. Connexion : ${admin.email} / ${DEMO_PASSWORD}`);
  console.log("  Autres comptes : awa@demo.sn, moussa@demo.sn, fatou@demo.sn, ibrahima@demo.sn (même mot de passe)");
}

/** Construit un PDF d'une page avec une ligne de texte (pour la démo). */
function samplePdf(text: string) {
  const content = `BT /F1 18 Tf 72 720 Td (${text.replace(/[()\\]/g, "")}) Tj ET`;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) out += `${String(off).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
