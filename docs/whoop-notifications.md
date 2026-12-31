# Whoop et les notifications

## Qui parle à qui

1. Le téléphone parle seulement à notre serveur (Next.js), jamais à Supabase ni à Whoop.
2. Le serveur appelle une fonction Supabase avec la session de la personne.
3. La fonction vérifie la session, puis lit ou écrit les lignes de cette personne.

Un appel venu directement d'un navigateur est refusé.

## Relier Whoop

- La fonction crée un code au hasard (`state`), relié au compte, valable 10 minutes et une seule fois.
- Whoop renvoie vers `/whoop/retour`. La connexion est acceptée seulement si **la personne connectée est celle qui a commencé**. Dans l'ancienne appli, le lien d'un autre compte aurait été accepté.
- Les jetons vivent dans `whoop_connexions`. Le compte peut y lire la date de connexion, la dernière synchro et « autorisation à redonner ». Les colonnes des jetons lui sont interdites, même pour sa propre ligne.
- La première synchro remonte 6 mois, les suivantes relisent les 3 derniers jours. Pas plus d'une par minute.
- « Déconnecter » retire l'accès chez Whoop et efface les données copiées. Si Whoop ne répond pas, tout est effacé ici et la réponse le dit (`retire: false`).

## Les séances Whoop

À chaque lecture du compte, `demandesWhoop()` (`web/src/lib/sport/importer-whoop.ts`) compare les séances Whoop des 45 derniers jours avec celles du compte.

- Une séance nouvelle porte l'identifiant `whoop-` suivi de celui de Whoop : deux appareils n'en créent qu'une. Elle est datée de la fin de l'effort, donc une annulation faite ici gagne toujours.
- Elle remplit la séance prévue si elle correspond, sinon « autre chose ». Une séance déjà notée à la main reçoit seulement les chiffres de Whoop. Une marche reste une simple ligne.
- Un changement est daté juste après la version lue : un ressenti noté sur un autre téléphone n'est pas perdu.
- Rien n'est importé tant que ce téléphone a des changements en attente, ni pour aujourd'hui si une séance est ouverte dans l'appli.
- « Déconnecter » efface aussi ces séances. Les séances notées à la main restent, sans les chiffres de Whoop. Si tu relies Whoop à nouveau, les séances des 45 derniers jours reviennent, même celles que tu avais annulées.

## « Ce qu'on remarque »

De simples comparaisons entre deux groupes de jours, sans IA (`calculs/liens.ts`). Il faut jusqu'à 400 jours de repas et 200 jours de Whoop : le calcul se fait donc sur notre serveur (`actions/remarques.ts`), jamais dans le téléphone.

- Refait le dimanche, après 7 jours, ou quand Whoop est relié ou déconnecté.
- Le résultat est gardé dans le téléphone, pas dans le compte. Il s'efface à la déconnexion, et quand Whoop est déconnecté, même depuis un autre appareil.
- Un passé incomplet donne une erreur, jamais une comparaison fausse.

**Attention tant que l'ancienne appli sert encore** : les deux utilisent la même application Whoop. Déconnecter dans l'une peut retirer l'accès à l'autre.

## Les rappels

- Le téléphone calcule les rappels des 7 prochains jours (`web/src/lib/notifications/rappels.ts`) et les envoie d'un coup à `programmer_rappels`, par `/api/notifications`. Ce qui est fait disparaît de la liste.
- La liste est refaite à l'ouverture et après chaque changement, si elle a changé. Jamais avant d'avoir relu le compte : une vieille copie rappellerait un repas déjà noté ailleurs. Si l'appli reste fermée plus de 7 jours, les rappels s'arrêtent.
- Les réglages (`profil.notifications`) suivent le compte. L'abonnement, lui, appartient à un téléphone : il faut toucher « Activer les rappels » sur chacun.
- Se déconnecter retire l'abonnement de ce téléphone, avant de fermer la session.
- Une félicitation (palier, objectif, record) a une clé fixe : elle part une seule fois, dans les 36 heures.
- Un message reçu n'ouvre qu'une page de l'appli (`sw.ts`), jamais une adresse complète.
- Toutes les 5 minutes, le Cron de la base regarde s'il y a un rappel à envoyer. Si oui, il appelle la fonction `notifications`, avec un mot de passe créé au hasard dans la base.
- Au plus 3 par jour, jamais entre 22 h et 8 h, à l'heure du téléphone.
- L'adresse appelée est vide au départ. La fonction l'écrit quand un premier téléphone s'abonne : une base d'essai n'appelle donc jamais personne.
- Seules les adresses d'Apple, Google et Mozilla sont acceptées pour l'envoi.

## Les secrets (coach-europe, Edge Functions › Secrets)

| Nom | Rôle |
|---|---|
| `WHOOP_CLIENT_SECRET` | L'application Whoop |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Signer les notifications. `npm run creer-cles-notifications`, une seule fois |
| `ADRESSE_APPLI` (facultatif) | Si l'appli change d'adresse. À changer aussi dans le tableau de bord Whoop |

Le coach IA et les photos auront besoin de `ANTHROPIC_API_KEY`. Sans elle, le reste de l'appli marche normalement.

## Installer

Dans `web/`, dans cet ordre :

```bash
npx supabase db push --remote=oedpbydboxwkodmzzxwg
npm run creer-cles-notifications
npx supabase functions deploy whoop notifications --remote=oedpbydboxwkodmzzxwg --use-api
```

Dans le tableau de bord développeur Whoop, **ajouter** `https://coach-olmitheo.vercel.app/whoop/retour` aux adresses de retour, sans enlever l'ancienne.

## Tester

`npm run db:start-complet`, puis `npm run test:fonctions` : deux comptes inventés, un faux Whoop et un faux Apple. Aucun appel ne sort de l'ordinateur.
