# Sauvegarder la base de Coach

> **État au 28 décembre 2026 : la vraie sauvegarde de l'ancien projet a été faite, restaurée et copiée avec succès sur une base locale jetable.**
> Dès le jour J (`docs/bascule.md`) : une sauvegarde de `coach-europe` par semaine, et une avant chaque migration.

## Pourquoi

L'offre gratuite de Supabase ne fait **aucune sauvegarde automatique**. Supabase conseille d'exporter la base soi-même avec `supabase db dump` et de garder le fichier ailleurs. Un projet gratuit peu utilisé peut aussi être mis en pause.

## Les règles

- Le dépôt est public et les fichiers contiennent des données de santé, le mot de passe chiffré du compte et les jetons Whoop. Ils se rangent **hors du projet**, dans `~/Sauvegardes-Coach`, lisibles par toi seul.
- Ni iCloud, ni e-mail, ni GitHub. Le `.gitignore` bloque les fichiers `.sql`, `.dump` et `.backup`, mais c'est un filet, pas une autorisation.
- **Le mot de passe de la base est toujours nécessaire.** Sans lui, le CLI crée un accès temporaire dans le projet : ce n'est plus de la lecture seule. Le script refuse donc un mot de passe vide et donne au CLI une adresse complète, jamais l'identifiant du projet seul.
- Il se tape dans le Terminal, sans s'afficher. Il ne s'écrit ni dans un fichier, ni dans une commande, ni dans le chat.

## 1. Préparer

- [OrbStack](https://orbstack.dev) doit être ouvert : le CLI lance l'export dans un conteneur.
- Mot de passe perdu : tableau de bord Supabase › **Database › Settings › Reset database password**. Cela ne coupe pas l'appli. Les Edge Functions de Coach ne se servent pas de ce mot de passe.

## 2. Sauvegarder

Dans `web/`, avec l'identifiant du projet :

```bash
npm run sauvegarder -- IDENTIFIANT_DU_PROJET
```

Pour la nouvelle appli, l'identifiant est `oedpbydboxwkodmzzxwg`.

Le script crée `~/Sauvegardes-Coach/AAAA-MM-JJ/` avec trois fichiers : `roles.sql`, `schema.sql` et `data.sql`. Il n'écrase rien et ne laisse jamais de sauvegarde à moitié faite. Une deuxième sauvegarde le même jour s'appelle `AAAA-MM-JJ-2`.

- **Les sauvegardes de plus de 90 jours sont effacées à chaque lancement**, même si la nouvelle échoue ensuite : la politique de confidentialité promet 3 mois au plus. C'est définitif. Seuls les dossiers nommés `AAAA-MM-JJ` (ou `-2` à `-9`) qui ne contiennent que les trois fichiers sont touchés. L'âge vient du nom, pas de la date du fichier. Un vieux dossier qui contient autre chose est gardé et signalé.
- **Ne renomme pas un dossier** : il ne serait plus jamais effacé.
- Le script vérifie que chaque table est dans les deux fichiers : 17 tables pour l'ancien projet, 26 ou plus pour `coach-europe`.

- **La tâche Cron et les appels en attente sont exclus.** Restaurés ailleurs, ils appelleraient encore le vrai projet.
- Si la connexion directe échoue (réseau sans IPv6), ajoute l'hôte du « Session pooler », affiché par le bouton **Connect** du tableau de bord : `npm run sauvegarder -- IDENTIFIANT_DU_PROJET HOTE.pooler.supabase.com`

## 3. Tester la sauvegarde

Une sauvegarde jamais restaurée ne vaut rien. Dans `web/` :

```bash
npm run tester-sauvegarde -- ~/Sauvegardes-Coach/AAAA-MM-JJ
```

Tout se passe sur ton Mac, dans une base jetable, effacée à la fin même en cas d'erreur. Seuls des noms de tables et des nombres de lignes s'affichent. Le script :

1. refuse un fichier qui contient la tâche Cron ;
2. restaure les trois fichiers, tout ou rien ;
3. compare le nombre de lignes de chaque table avec le fichier, et vérifie que la RLS est active partout.

## 4. Copier vers la nouvelle base

> Plus utilisé : la nouvelle appli part de zéro. L'outil reste, avec ses tests.

`npm run copier-donnees` copie les comptes (même identifiant, même mot de passe), les données personnelles et l'historique Whoop. Il ne copie pas les abonnements aux notifications, les rappels, les jetons Whoop, les compteurs ni la clé du Cron : la nouvelle appli les recrée.

Il lit la source en lecture seule, refuse une cible non vide, compare une empreinte de chaque table et annule tout à la moindre différence. **Il refuse toute base hors de ton Mac**.

## Ce que la sauvegarde ne contient pas

Les secrets, le code des Edge Functions, la tâche Cron et les réglages de connexion : ils sont à refaire à la main.

## Résultats des tests

| Date | Base | Résultat |
|---|---|---|
| 27 décembre 2026 | Fausse base, données inventées | Restauration et copie réussies |
| 1er janvier 2027 | Base locale au format de `coach-europe`, données inventées | Restauration réussie : 62 tables comparées, dont les 26 de Coach |
| 28 décembre 2026 | Ancien projet, vraie sauvegarde | Restauration réussie : les 17 tables de Coach et les tables de comptes ont le même nombre de lignes que le fichier, RLS active partout, aucune tâche Cron. Copie identique. Base d'essai effacée |

## Sources

- [Sauvegardes Supabase](https://supabase.com/docs/guides/platform/backups)
- [Sauvegarder et restaurer avec le CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
- [Mot de passe de la base](https://supabase.com/docs/guides/database/managing-passwords)
