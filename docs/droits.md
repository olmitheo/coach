# Tes droits : accord, export, suppression

## L'accord

- Avant la première utilisation, `/accord` dit quelles données de santé sont utilisées et pourquoi. La case n'est jamais cochée d'avance.
- Whoop a son propre accord, une case dans le Profil.
- La table `consentements` est un journal : une ligne par décision (type, version du texte, oui ou non, date de la base). On ajoute, on ne corrige jamais. La dernière ligne compte.
- Le contrôle est sur le serveur : `exigerAccord()` dans les pages et les actions, `lireAccord("sante")` dans les adresses `/api`. `npm run verifier-pages` le vérifie.
- Le texte change : changer la version dans `web/src/lib/accord.ts`. L'accord est alors redemandé.
- **Retirer son accord** arrête l'appli sur tous les appareils, efface les rappels et la copie de ce téléphone. Les données restent dans le compte jusqu'à sa suppression.
- « Déconnecter mon Whoop » retire l'accord de Whoop et efface ses données.

## L'export

- `/api/export` lit une table à la fois, par pages de 500 lignes. Le téléphone assemble le fichier JSON.
- Une seule table illisible : aucun fichier, car un export incomplet serait trompeur.
- Jamais dedans : les jetons Whoop, l'adresse et les clés des téléphones, les tables réservées au serveur.
- Il marche aussi sans accord : récupérer ses données reste possible après l'avoir retiré.

## La suppression du compte

1. L'appli demande le mot de passe et le mot SUPPRIMER.
2. La fonction `supprimer-compte` vérifie elle-même la session et le mot de passe.
3. Elle retire l'accès chez Whoop. S'il ne répond pas, rien n'est effacé et la personne choisit.
4. Elle supprime le compte. Toutes les tables suivent (`on delete cascade`, vérifié table par table dans `rls_test.sql`).
5. Le téléphone efface sa copie, ses rappels et sa session.

**Limite** : la copie d'un autre appareil reste jusqu'à ce qu'on s'y déconnecte. La page le dit.

## Installer

Dans `web/`, avant de mettre l'appli en ligne :

```bash
npx supabase db push --remote=oedpbydboxwkodmzzxwg
npx supabase functions deploy supprimer-compte --remote=oedpbydboxwkodmzzxwg --use-api
```
