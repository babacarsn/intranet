// Catalogue des modules de l'intranet.
// `ready` = module développé ; les autres affichent une page « bientôt disponible ».

export type ModuleKey =
  | "courriers"
  | "documents"
  | "rh"
  | "finance"
  | "commercial"
  | "stocks"
  | "projets"
  | "communication"
  | "support"
  | "logistique"
  | "pilotage"
  | "workflows";

export type ModuleDef = {
  key: ModuleKey;
  name: string;
  shortName: string;
  description: string;
  /** Couleur du trait de l'icône (les fonds restent neutres). */
  color: string;
  href: string;
  ready: boolean;
};

export const MODULES: ModuleDef[] = [
  { key: "courriers", name: "Gestion des courriers", shortName: "Courriers", description: "Enregistrez, affectez et suivez chaque courrier entrant et sortant.", color: "#3359C9", href: "/courriers", ready: true },
  { key: "documents", name: "Gestion documentaire", shortName: "Documents", description: "Centralisez, partagez et retrouvez tous les documents de l’entreprise.", color: "#C46A1A", href: "/m/documents", ready: false },
  { key: "rh", name: "Ressources humaines", shortName: "RH", description: "Gérez le personnel, les congés, les absences et les recrutements.", color: "#6B46C1", href: "/m/rh", ready: false },
  { key: "finance", name: "Finance & comptabilité", shortName: "Finance", description: "Suivez les budgets, les dépenses, les factures et les paiements.", color: "#178A57", href: "/m/finance", ready: false },
  { key: "commercial", name: "Gestion commerciale", shortName: "Commercial", description: "Suivez vos clients, vos opportunités et vos ventes.", color: "#C0396B", href: "/m/commercial", ready: false },
  { key: "stocks", name: "Stocks & achats", shortName: "Stocks", description: "Gérez les articles, les fournisseurs et les bons de commande.", color: "#C2571A", href: "/m/stocks", ready: false },
  { key: "projets", name: "Projets & tâches", shortName: "Projets", description: "Planifiez les projets, répartissez les tâches et suivez l’avancement.", color: "#4A4FC8", href: "/m/projets", ready: false },
  { key: "communication", name: "Communication", shortName: "Messagerie", description: "Publiez les annonces internes et échangez avec vos collègues.", color: "#1C7F97", href: "/m/communication", ready: false },
  { key: "support", name: "Support technique", shortName: "Support", description: "Déclarez un incident et suivez le traitement de vos demandes.", color: "#C13B3B", href: "/m/support", ready: false },
  { key: "logistique", name: "Logistique", shortName: "Logistique", description: "Gérez les véhicules, les équipements et leurs réservations.", color: "#3F5A8A", href: "/m/logistique", ready: false },
  { key: "pilotage", name: "Pilotage", shortName: "Pilotage", description: "Consultez les rapports et les indicateurs clés de l’entreprise.", color: "#2B6CB0", href: "/m/pilotage", ready: false },
  { key: "workflows", name: "Workflows", shortName: "Workflows", description: "Créez les circuits de validation et suivez chaque demande.", color: "#1F8A5B", href: "/m/workflows", ready: false },
];

export const MODULE_KEYS = MODULES.map((m) => m.key);

export function getModule(key: string): ModuleDef | undefined {
  return MODULES.find((m) => m.key === key);
}
