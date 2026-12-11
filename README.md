# Intranet — plateforme multi-entreprises

Intranet SaaS qui réunit toutes les applications d’une entreprise (courriers, documents, RH, finance…) derrière une seule connexion. Chaque organisation cliente a ses utilisateurs, ses rôles et ses modules activés.

## Stack

- **Next.js 15** (App Router, Server Components, Server Actions) + **TypeScript**
- **Tailwind CSS v4** : design system vert émeraude dans `src/app/globals.css`
- **PostgreSQL** + **Drizzle ORM** (migrations SQL dans `drizzle/`)
- **Auth.js v5** : connexion e-mail et mot de passe (bcrypt), sessions JWT
- **Zod** pour la validation, **lucide-react** pour les icônes

## Démarrage

```bash
cp .env.example .env            # puis renseignez AUTH_SECRET (npx auth secret)
docker compose up -d            # PostgreSQL 16 sur le port 5432
npm install
npm run db:migrate              # crée les tables
npm run db:seed                 # données de démonstration
npm run dev                     # http://localhost:3000
```

Comptes de démonstration (mot de passe `Demo2026!`) :

| Compte | Rôle | Accès |
|---|---|---|
| `admin@demo.sn` | Administrateur | Tous les modules, voit et gère tous les courriers |
| `awa@demo.sn` | Responsable | Courriers (affectation, statuts), Documents, Communication, Workflows, Pilotage |
| `moussa@demo.sn` | Collaborateur | Courriers (uniquement les siens), Communication, Support |
| `fatou@demo.sn` | Collaborateur | Finance, Courriers, Documents, Communication |

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` / `build` / `start` | Développement, build et production |
| `npm run db:generate` | Génère une migration après modification de `src/db/schema.ts` |
| `npm run db:migrate` | Applique les migrations |
| `npm run db:seed` | Réinitialise les données de démonstration (**efface la base**) |
| `npm run db:studio` | Explorateur de base Drizzle Studio |

## Architecture

```
src/
  auth.ts, auth.config.ts     Auth.js (config Edge pour le middleware + vérification bcrypt)
  middleware.ts               Toutes les pages exigent une session, sauf /connexion
  db/schema.ts                Schéma : organizations, users, modules, courriers, historique…
  db/seed.ts                  Données de démonstration
  lib/modules.ts              Catalogue des 12 modules (nom, couleur, route, prêt ou non)
  lib/session.ts              Utilisateur courant, modules accessibles, garde requireModule()
  app/connexion/              Page de connexion
  app/(app)/                  Pages connectées (bandeau + en-tête + barre d’onglets mobile)
    page.tsx                  Portail : bannière, accès rapides, événements, actualités
    courriers/                Module Courriers (liste, filtres, détail, création, actions)
    m/[slug]/                 Page « bientôt disponible » des modules non développés
    recherche/                Recherche globale (applications et courriers)
```

### Multi-entreprises et droits

- Chaque ligne métier porte un `org_id`. Toutes les requêtes filtrent par l’organisation de la session.
- Un module est visible si **l’organisation l’a activé** (`organization_modules`) **et** si l’utilisateur y a droit (`module_permissions`). Les `ADMIN` voient tous les modules activés.
- Un module interdit renvoie une 404 (on ne révèle pas son existence).

### Module Courriers

- Références automatiques `CE-AAAA-0001` (entrant) / `CS-AAAA-0001` (sortant), protégées contre les doublons par un verrou PostgreSQL.
- Statuts : À traiter → En cours → Traité → Archivé. L’affectation fait passer automatiquement un courrier « À traiter » en « En cours ».
- Les responsables et administrateurs voient tout et affectent. Les collaborateurs voient les courriers qu’ils ont enregistrés ou qui leur sont affectés, et peuvent changer le statut de ceux qui leur sont affectés.
- Chaque action est tracée dans l’historique, avec des commentaires libres.

## Ajouter un module

1. Passer `ready: true` et une vraie `href` dans `src/lib/modules.ts`.
2. Ajouter les tables dans `src/db/schema.ts`, puis `npm run db:generate && npm run db:migrate`.
3. Créer `src/app/(app)/<module>/page.tsx` en commençant par `await requireModule("<clé>")`, puis réutiliser `ModuleHero`, `StatCard` et les classes `card`, `btn-primary`, `input`.

## Prochaines étapes suggérées

- Pièces jointes (scans PDF) sur les courriers, stockées sur un stockage S3 compatible
- Administration : gestion des utilisateurs, des droits et des modules par organisation
- Notifications réelles (cloche) et e-mails d’affectation
- Modules suivants : Workflows, RH/congés, Gestion documentaire
