# Passer de la V45 à la nouvelle appli

Tu pars de zéro : aucune donnée de la V45 n'est copiée. La V45 reste intacte pendant la semaine d'essai, et c'est elle qui sert de retour en arrière.

## Avant le jour J

Tout doit être coché, sinon pas de jour J.

- [ ] Les tests sur iPhone sont faits et bons : `TESTS-A-FAIRE.md`, les rappels, et le lien de « mot de passe oublié » ouvert dans Safari. Ce qui demande ton vrai Whoop se teste pendant la semaine d'essai.
- [ ] **Resend** : ton vrai compte Coach utilisera la même adresse e-mail que ton compte Resend. L'adresse d'envoi de test peut refuser les autres, et « mot de passe oublié » ne marcherait pas.
- [ ] **Whoop, tableau développeur** : l'adresse de la politique est `https://coach-olmitheo.vercel.app/confidentialite`. Les deux adresses de retour restent, l'ancienne et la nouvelle.
- [ ] **Vercel** : la branche de production est `refonte`, et les anciens aperçus sont protégés (Settings › Deployment Protection).
- [ ] **GitHub, Vercel, Supabase, Resend** : double authentification activée.
- [ ] **Mac** : si Time Machine est activé, `~/Sauvegardes-Coach` est exclu. Sinon, ses copies dureraient plus de 3 mois.

## Le jour J

Dans l'ordre. On s'arrête à la première chose qui ne va pas.

### 1. La V45
1. Ouvre-la et vérifie que le Profil indique « Synchronisé ».
2. Exporte tes données depuis le Profil. Range le fichier dans `~/Sauvegardes-Coach`, **à côté** des dossiers datés, jamais dedans.
3. Ouvre le fichier pour vérifier qu'il n'est pas vide.
4. Coupe les notifications et les messages automatiques du coach.
5. Garde son icône. Ne déconnecte pas Whoop.

### 2. Les comptes de test
1. Dans « Coach test » : Profil › « Supprimer mon compte », pour chaque compte de test. Ou dans Supabase, projet `coach-europe` : Authentication › Users.
2. Vérifie qu'il ne reste rien, en lecture seule, dans `web/` :

```bash
npx supabase db query --remote=oedpbydboxwkodmzzxwg --read-only "select (select count(*) from auth.users) as comptes, (select count(*) from public.profils) as profils, (select count(*) from public.whoop_connexions) as whoop"
```

Les trois nombres doivent être 0.

### 3. Ton compte
Supabase, projet `coach-europe` : Authentication › Users › Add user › Create new user, avec « Auto Confirm User ». Les inscriptions restent fermées.

### 4. L'iPhone
1. Supprime l'icône « Coach test ».
2. Ouvre `https://coach-olmitheo.vercel.app` dans Safari, puis Partager › Sur l'écran d'accueil. L'icône s'appelle « Coach », comme celle de la V45 : range l'ancienne dans un dossier « V45 ».
3. Connecte-toi, donne ton accord, fais l'installation.
4. Profil : relie Whoop, puis active les rappels et envoie la notification test.

### 5. La première sauvegarde
Voir la partie suivante.

## Chaque semaine

OrbStack ouvert, dans `web/`. Le mot de passe est celui de la base `coach-europe`.

```bash
npm run sauvegarder -- oedpbydboxwkodmzzxwg
```

La première fois, puis de temps en temps, teste-la :

```bash
npm run tester-sauvegarde -- ~/Sauvegardes-Coach/AAAA-MM-JJ
```

Chaque lancement efface aussi les sauvegardes de plus de 90 jours. **C'est ce qui tient la promesse de la politique de confidentialité : sans lancement, rien ne s'efface.**

## Revenir à la V45

**On revient si** une donnée manque ou est fausse, si une allergie est ignorée, ou si l'appli ne s'ouvre pas et que ce n'est pas corrigé dans la journée. Un défaut d'affichage se corrige sans revenir.

- **Pendant la semaine d'essai** : rouvre l'ancienne icône, réactive ses notifications, et relie Whoop si elle le demande. Exporte d'abord la nouvelle appli, pour retaper ce que tu as noté depuis le jour J.
- **Après « Coach a déménagé »** : la PR est annulée sur `main`, et la V45 revient.
- **Une mise en ligne ratée** : Vercel › Deployments, remettre la version précédente. La base ne change pas.

## Après

- **Fin de la semaine d'essai, si tout va bien** : la page « Coach a déménagé » remplace la V45. Ensuite, « Déconnecter mon Whoop » dans la V45, puis retirer l'ancienne adresse de retour chez Whoop (celle qui finit par `/whoop-callback`). La nouvelle appli peut alors demander de renouveler son accès : c'est normal, rien n'est effacé.
- **30 jours après le jour J** : ménage de l'ancien projet et des branches, chaque suppression avec un accord à part.
- **Attention à la date** : la sauvegarde de l'ancien projet, du 28 décembre 2026, sera effacée au premier lancement à partir du 29 mars 2027. Après, il reste l'export de la V45, que le script n'efface jamais.
