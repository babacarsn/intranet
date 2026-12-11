// Données de démonstration : une organisation, quelques utilisateurs et des courriers.
// Lancer avec : npm run db:seed
import "dotenv/config";
import bcrypt from "bcryptjs";
import { db, schema } from "./index";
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

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const people = [
    { name: "Sophie Martin", email: "admin@demo.sn", role: "ADMIN" as const, jobTitle: "Directrice administrative" },
    { name: "Awa Diop", email: "awa@demo.sn", role: "MANAGER" as const, jobTitle: "Responsable du courrier" },
    { name: "Moussa Ndiaye", email: "moussa@demo.sn", role: "MEMBER" as const, jobTitle: "Agent d’accueil" },
    { name: "Fatou Sow", email: "fatou@demo.sn", role: "MEMBER" as const, jobTitle: "Comptable" },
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
  ]);

  console.log("→ Courriers");
  const d = (s: string) => new Date(s + "T09:00:00Z");
  const samples = [
    { reference: "CE-2026-0001", direction: "ENTRANT" as const, correspondent: "Mairie de Dakar", subject: "Demande d’autorisation de travaux", receivedAt: d("2026-12-05"), status: "A_TRAITER" as const, priority: "URGENTE" as const, assigneeId: null },
    { reference: "CE-2026-0002", direction: "ENTRANT" as const, correspondent: "Banque partenaire", subject: "Relevé de compte novembre", receivedAt: d("2026-12-04"), status: "EN_COURS" as const, priority: "NORMALE" as const, assigneeId: fatou.id },
    { reference: "CE-2026-0003", direction: "ENTRANT" as const, correspondent: "Fournisseur Alpha", subject: "Facture n° 2026-889", receivedAt: d("2026-12-04"), status: "A_TRAITER" as const, priority: "NORMALE" as const, assigneeId: fatou.id },
    { reference: "CE-2026-0004", direction: "ENTRANT" as const, correspondent: "Inspection du travail", subject: "Avis de contrôle", receivedAt: d("2026-12-03"), status: "EN_COURS" as const, priority: "URGENTE" as const, assigneeId: awa.id },
    { reference: "CS-2026-0001", direction: "SORTANT" as const, correspondent: "Ministère de l’Énergie", subject: "Dossier de subvention", receivedAt: d("2026-12-03"), status: "TRAITE" as const, priority: "NORMALE" as const, assigneeId: awa.id },
    { reference: "CE-2026-0005", direction: "ENTRANT" as const, correspondent: "Client Delta", subject: "Réclamation livraison", receivedAt: d("2026-12-01"), status: "TRAITE" as const, priority: "NORMALE" as const, assigneeId: moussa.id },
  ];
  for (const s of samples) {
    const [c] = await db
      .insert(schema.courriers)
      .values({ ...s, orgId: org.id, createdById: moussa.id, summary: null })
      .returning();
    await db.insert(schema.courrierEvents).values({
      courrierId: c.id,
      type: "CREATED",
      message: "Courrier enregistré",
      authorId: moussa.id,
      createdAt: s.receivedAt,
    });
    if (s.assigneeId) {
      const who = created.find((u) => u.id === s.assigneeId)!;
      await db.insert(schema.courrierEvents).values({
        courrierId: c.id,
        type: "ASSIGNED",
        message: `Affecté à ${who.name}`,
        authorId: awa.id,
        createdAt: new Date(s.receivedAt.getTime() + 3600_000),
      });
    }
  }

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
  console.log("  Autres comptes : awa@demo.sn, moussa@demo.sn, fatou@demo.sn (même mot de passe)");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
