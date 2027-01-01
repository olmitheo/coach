# CLAUDE.md

Coach : appli de suivi repas, sport et poids, pour téléphone, en français.

## Où est quoi

- `main` (racine : `index.html`, `js/`, `css/`) : l'appli en service sur GitHub Pages, avec de vraies données. **Ne pas y toucher**, sauf correction de sécurité ou de bug demandée.
- `refonte`, dossier `web/` : la nouvelle appli. Chaque phase part de `refonte` et y revient par une PR.
- `supabase/migrations/`, `supabase/tests/` : la base de la nouvelle appli. `supabase/functions/whoop`, `notifications`, `supprimer-compte`, `_shared/serveur.ts` et `tests/` : la nouvelle appli, voir `docs/whoop-notifications.md`. Le reste de `supabase/` (scripts SQL, `coach`, `photo-repas`, `compte`) : l'appli en service, à déployer seulement depuis `main`. L'ancien projet Supabase est en lecture seule.

## Stack (web/)

Next.js App Router, TypeScript strict, Tailwind, shadcn/ui, Serwist (PWA), Vercel (Paris, `cdg1`).
Supabase avec `@supabase/ssr`, côté serveur seulement : le navigateur ne parle jamais à Supabase.

Avant de coder avec Next.js, lire @web/AGENTS.md : la doc de la version installée est dans `web/node_modules/next/dist/docs/`.

## Commandes (à lancer dans web/)

- dev : `npm run dev` · build : `npm run build` · lint : `npm run lint`
- types : `npm run typecheck` · cache du service worker, après un build : `npm run verifier-sw` · pages privées et nonces, après un build : `npm run verifier-pages` · scan, après un build : `npm run verifier-scan`
- calculs : `npm test` (nouveau code comparé à l'ancien `js/`, dans trois fuseaux, sans Docker)
- base locale (Docker requis) : `npm run db:start`, `db:test` (RLS à deux comptes), `db:types` après chaque migration, `test:copie` (copie des données entre deux bases d'essai), `db:stop`
- fonctions Whoop et notifications (Deno requis) : `npm run db:start-complet`, puis `npm run test:fonctions`. Déployer : l'utilisateur, avec `--remote=oedpbydboxwkodmzzxwg` écrit en entier
- sauvegarde : `npm run sauvegarder`, `tester-sauvegarde`, `test:sauvegarde` (effacement des sauvegardes de plus de 90 jours), voir `docs/sauvegarde.md`. Bascule : `docs/bascule.md`. Jamais vers l'ancien projet sans le mot de passe tapé par l'utilisateur

- Vercel ne déploie que `refonte` (`web/vercel.json`) : pas d'aperçu des autres branches, ils liraient les vraies données

## Règles

- Toujours lancer `npm run build` avant de dire qu'une tâche est terminée.
- Jamais de clé secrète côté client, jamais de `NEXT_PUBLIC_` sur un secret.
- Dépôt public : aucun secret, aucune donnée de santé, aucune adresse e-mail.
- Toute nouvelle table Supabase : RLS activée + policies, via une migration.
- Toute page privée va dans `src/app/(prive)/` et commence par `await exigerAccord()` : connecté, et d’accord pour les données de santé. Même règle pour chaque action serveur privée ; une adresse `/api` vérifie `lireAccord("sante")`. Seules les pages de `PAGES_SANS_ACCORD` (`lib/accord.ts`), l’export et la suppression s’en passent, avec `exigerUtilisateur()`. Une page publique s’ajoute aussi dans `src/lib/routes.ts`.
- Droits (`docs/droits.md`) : `consentements` est un journal, jamais corrigé. Texte d’accord changé : changer sa version dans `lib/accord.ts`. Nouvelle table : l’ajouter à `TABLES_EXPORT`, sinon les types échouent, et la lier au compte avec `on delete cascade`. Jamais une clé ni un jeton dans l’export.
- Politique de confidentialité (`components/confidentialite/texte-politique.tsx`) : chaque phrase doit rester vraie. Nouvelle donnée, nouveau service contacté ou durée changée : la corriger dans la même PR, avec sa date. Une notification ne montre jamais un poids, une charge ni une allure.
- Données du compte : lecture dans `src/lib/donnees/` (illisible = erreur, jamais un compte vide), écriture par `/api/enregistrer` → fonction SQL `enregistrer_modifications` (la plus récente gagne, une seule partie de `profils.donnees` à la fois). Nouvelle table : l'ajouter à la fonction, à `formes/modifications.ts` et aux deux tests SQL.
- Sans réseau (`src/lib/horsligne/`, IndexedDB) : le téléphone a une copie du compte et une file d'attente. Un écran affiche `useCompte(serveur)` et écrit avec `useEnregistrer()`, qui met dans la file avant d'envoyer. Nouvelle donnée modifiable hors ligne : l'ajouter à `appliquer.ts` et à `tests/hors-ligne.test.ts`. Forme de la copie changée : augmenter `VERSION_COPIE`. `envoyer()` : seulement ce qui demande Internet (installation, réglages). Jamais `profil` dans la file : une vieille copie effacerait un réglage plus récent.
- Un panneau plein écran : `Panneau` + `useEtapes()`, pour que le geste retour du téléphone revienne en arrière puis ferme, sans changer d'écran.
- La table des aliments (`lib/aliments/catalogue`) est lourde : seulement dans Repas, Menus et Bilan, et sur l’accueil dans `CarteCalories`, chargée après le reste. Jamais dans la file, la copie ou les autres écrans : importer `calculs/repas` ou `calculs/bilan` suffit à l’amener.
- Menus : `useMenus()` prépare la semaine et l'affiche ; ce qu'il faut enregistrer vient de `lib/menus/demandes.ts`. L'appli seule : `creer` ou `ajuster`, jamais `poser` (réservé à l'utilisateur). Voir `docs/hors-ligne.md`. Une liste à cocher (`CaseAliment`) ne change jamais d'ordre quand on coche.
- Sport : `useSport()` prépare et refait les semaines (`lib/sport/demandes.ts`). Une donnée qui change la semaine doit entrer dans `empreinteSemaine()`. Les références viennent de `references_sport` (`donneesSport()`), jamais de `profil`. Un réglage du sport : `avecReglages()`, avec `useChangerProfil()` ; une référence : `demandesReferences()`, par la file. Noter, corriger ou annuler une séance : `lib/sport/noter.ts`, qui rejoue les références. Sport et l’accueil partagent `useSeance()` et `<PanneauxSeance>`. La séance en cours : `seance_en_cours` et `useBrouillon()`, jamais dans le profil ; la finir envoie toujours `demandeFermer()` avec la séance notée, sous le même identifiant.
- Whoop et notifications : les secrets restent dans Supabase, les fonctions ne répondent qu'au serveur Next.js (session vérifiée) et au Cron. Jamais de jeton Whoop dans une réponse, un journal ou une policy. Le retour de Whoop n'est accepté que pour la personne connectée qui a commencé. L'appli passe par `/api/whoop` et `synchroniserWhoop()` (15 min entre deux synchros automatiques), puis relit le compte : `whoopEtat` dit si Whoop est relié, `whoop` contient les 45 derniers jours. Les séances Whoop entrent par `demandesWhoop()` après chaque lecture, sous l'identifiant `whoop-…`, jamais autrement. Une ligne Whoop illisible est laissée de côté, elle ne bloque pas l'appli.
- Rappels : `lib/notifications/`. `rappelsAPrevoir()` décide, `useProgrammerRappels()` envoie la liste entière après chaque changement, `telephone.ts` abonne ou oublie ce téléphone. Un rappel de plus : l'ajouter à `RAPPELS`, à la forme du profil et à `programmer_rappels` (migration). Jamais de rappel pour ce qui est fait, ni de ton culpabilisant.
- « Ce qu’on remarque » : calculé sur le serveur (`actions/remarques.ts`), gardé dans le téléphone (`horsligne/remarques.ts`), jamais dans le profil. Un nouveau rangement IndexedDB : augmenter la version dans `base.ts` et garder la file.
- Rappels de l’accueil (`components/aujourdhui/rappels.tsx`) : un seul en grand, les autres en lignes. Chargés après le reste, avec `loading`, sinon l’écran attend. Une réponse part du profil relu et amené à aujourd’hui (`majParcours`).
- Un aliment perso supprimé est caché (`supprime: true`), jamais effacé : d'anciens repas l'utilisent. `recents` part sans être compté ni signalé (`discrete()`).
- Scan : le lecteur (`src/scan/lecteur.ts`, `zxing-wasm` figé) est un Worker servi dans `/scan/` avec sa propre CSP, la seule avec `'wasm-unsafe-eval'`. Jamais importé par l'appli, aucun CDN. Voir `docs/scan.md`.
- `/offline` ne montre des données que servie par le service worker, avec sa CSP à empreintes (`sw.ts`). Voir `docs/hors-ligne.md`.
- Un réglage du Profil : `useChangerProfil()`, qui relit le compte avant d'écrire, et ne change que le champ touché.
- Chaque `src/app/api/**/route.ts` vérifie l'origine et le compte. Dans les journaux : des noms de champs, jamais une valeur.
- « Aujourd'hui » vient du téléphone (`useAujourdhui()`), jamais du serveur, qui vit en heure UTC.
- CSP à nonces : page calculée à chaque visite, pas d’attribut `style` dans le HTML.
- Aucune page privée ni réponse de serveur dans le cache du service worker. Ne pas utiliser `defaultCache` de Serwist.
- Calculs dans `web/src/lib/` (`calculs`, `aliments`, `sport`, `menus`) : des fonctions qui reçoivent tout (données, date, hasard) et ne modifient rien. Même résultat que `js/`, défauts compris ; un défaut trouvé se note dans `docs/defauts-calculs.md`, il ne se corrige pas sans accord.
- Différences voulues, à garder : allergies et refus (`menus/`) : un mot pas reconnu avec certitude est toujours signalé, jamais de recherche par morceau de mot (nouvelle recette : compléter les deux listes) ; mesure Whoop reprise dès l'installation (`calculs/installation.ts`).
- Composants dans `web/src/components`, un composant par fichier.
- Textes de l'interface en français, avec « tu ».
- Mobile d'abord : marges iPhone (safe-area), champs à 16 px, boutons d'au moins 44 px.
- Couleurs : les variables de `web/src/app/globals.css`, pour que les 5 thèmes marchent.

## Design (toutes les PR)

- Peu de couleurs : celles des 5 thèmes existants (fond, texte, accent, gris), rien de plus.
- Une seule police (Archivo), avec une hiérarchie claire : un titre par écran, un sous-titre, une action principale évidente.
- De l'espace : marges généreuses, rien de serré.
- Cohérence : mêmes arrondis, ombres et espacements partout. Définis une fois dans `globals.css` (`rounded-carte`, `p-carte`, `gap-bloc`, `gap-ecran`, `shadow-carte`), puis réutilisés avec le composant `Carte` (ou `CartePli`, une carte qui s’ouvre).
- Mobile first : on conçoit pour l'iPhone d'abord.
- Accessibilité : contrastes suffisants dans les 5 thèmes, texte du corps à 16 px minimum, boutons de 44 px minimum, utilisables au clavier, texte alternatif sur les images.
- Pas de dégradés violets ni de style « template IA générique ».

## Workflow

- `TESTS-A-FAIRE.md` : ce que seul un vrai iPhone peut vérifier. À compléter à chaque PR.
- Une branche par fonctionnalité, PR avec description, merge une fois la CI verte.
