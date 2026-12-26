# Sauvegarder la base de Coach

> **État au 26 décembre 2026 : procédure écrite, pas encore essayée.**
> La vraie sauvegarde et le test de restauration se feront en **phase 3**, sur le nouveau projet Supabase.
> Tant que la restauration n'a pas été testée, il ne faut pas compter sur cette procédure.

## Pourquoi

L'offre gratuite de Supabase ne fait **aucune sauvegarde automatique**. Supabase conseille d'exporter la base soi-même avec `supabase db dump` et de garder le fichier ailleurs. Un projet gratuit est aussi mis en pause après une semaine sans activité.

## Les règles

- Le dépôt est public et le fichier contient des données de santé, le mot de passe chiffré du compte et les jetons Whoop. Il se range **hors du projet**, dans `~/Sauvegardes-Coach`.
- Ni iCloud, ni e-mail, ni GitHub. Le `.gitignore` bloque les fichiers `.sql`, `.dump` et `.backup`, mais c'est un filet, pas une autorisation.
- Le mot de passe de la base, s'il est demandé, se tape dans le Terminal. Il ne s'écrit jamais dans un fichier ni dans une commande.

## 1. Préparer (une seule fois, en phase 3)

La commande `db dump` a besoin de Docker Desktop, qui doit être ouvert :

```bash
brew install --cask docker-desktop
```

## 2. Sauvegarder

Remplacer `AAAA-MM-JJ` par la date du jour. Les options ont été vérifiées avec le CLI 3.7.0 (`~/Downloads/supabase db dump --help`).

```bash
mkdir -p ~/Sauvegardes-Coach/AAAA-MM-JJ && chmod -R 700 ~/Sauvegardes-Coach
```

```bash
~/Downloads/supabase db dump --remote=kxfzyexpoqpabbbsuilk --role-only -f ~/Sauvegardes-Coach/AAAA-MM-JJ/roles.sql
```

```bash
~/Downloads/supabase db dump --remote=kxfzyexpoqpabbbsuilk -f ~/Sauvegardes-Coach/AAAA-MM-JJ/schema.sql
```

```bash
~/Downloads/supabase db dump --remote=kxfzyexpoqpabbbsuilk --data-only --use-copy -x storage.buckets_vectors -x storage.vector_indexes -f ~/Sauvegardes-Coach/AAAA-MM-JJ/data.sql
```

## 3. Contrôler, sans afficher les données

Le premier résultat doit être 17 (le nombre de tables), le second `RESET ALL;` (le fichier est complet).

```bash
grep -c '^COPY "public"' ~/Sauvegardes-Coach/AAAA-MM-JJ/data.sql; tail -n 1 ~/Sauvegardes-Coach/AAAA-MM-JJ/data.sql
```

## 4. Tester la restauration (phase 3)

À faire sur le **nouveau** projet Supabase, jamais sur celui qui sert tous les jours, en suivant la page officielle ci-dessous (elle demande `psql`). À vérifier ce jour-là :

- le même nombre de lignes dans chaque table avant et après ;
- la connexion au compte fonctionne et chacun ne voit que ses données ;
- la tâche Cron copiée **n'appelle pas l'ancien projet** (son adresse est écrite dedans) ;
- les secrets, les Edge Functions et les réglages de connexion ne sont pas dans la sauvegarde : ils sont à refaire.

Noter ensuite ici la date du test et son résultat.

## Sources

- [Sauvegardes Supabase](https://supabase.com/docs/guides/platform/backups)
- [Sauvegarder et restaurer avec le CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
- [Offres et limites](https://supabase.com/pricing)
