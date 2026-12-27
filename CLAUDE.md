# CLAUDE.md

Coach : appli de suivi repas, sport et poids, pour téléphone, en français.

## Où est quoi

- `main` (racine : `index.html`, `js/`, `css/`) : l'appli en service sur GitHub Pages, avec de vraies données. **Ne pas y toucher**, sauf correction de sécurité ou de bug demandée.
- `refonte`, dossier `web/` : la nouvelle appli. Chaque phase part de `refonte` et y revient par une PR.
- `supabase/migrations/`, `supabase/tests/` : la base de la nouvelle appli. Le reste de `supabase/` (scripts SQL, Edge Functions) : l'appli en service. L'ancien projet Supabase est en lecture seule.

## Stack (web/)

Next.js App Router, TypeScript strict, Tailwind, shadcn/ui, Serwist (PWA), Vercel (Paris, `cdg1`).
Supabase (`@supabase/ssr`) arrive en phase 3.

Avant de coder avec Next.js, lire @web/AGENTS.md : la doc de la version installée est dans `web/node_modules/next/dist/docs/`.

## Commandes (à lancer dans web/)

- dev : `npm run dev` · build : `npm run build` · lint : `npm run lint`
- types : `npm run typecheck` · cache du service worker, après un build : `npm run verifier-sw`
- base locale (Docker requis) : `npm run db:start`, `db:test` (RLS à deux comptes), `db:types` après chaque migration, `db:stop`

## Règles

- Toujours lancer `npm run build` avant de dire qu'une tâche est terminée.
- Jamais de clé secrète côté client, jamais de `NEXT_PUBLIC_` sur un secret.
- Dépôt public : aucun secret, aucune donnée de santé, aucune adresse e-mail.
- Toute nouvelle table Supabase : RLS activée + policies, via une migration.
- Aucune page privée ni réponse de serveur dans le cache du service worker. Ne pas utiliser `defaultCache` de Serwist.
- Composants dans `web/src/components`, un composant par fichier.
- Textes de l'interface en français, avec « tu ».
- Mobile d'abord : marges iPhone (safe-area), champs à 16 px, boutons d'au moins 44 px.
- Couleurs : les variables de `web/src/app/globals.css`, pour que les 5 thèmes marchent.

## Workflow

- Une branche par fonctionnalité, PR avec description, merge une fois la CI verte.
