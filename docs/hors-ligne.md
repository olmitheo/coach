# Le mode hors ligne

## Comment ça marche

1. Une pesée est écrite dans la file du téléphone (IndexedDB), puis envoyée. Elle ne quitte la file qu'une fois confirmée par le serveur.
2. Sans réseau, le service worker sert la page `/offline` à la place de la page demandée. Elle lit la copie du téléphone et affiche le bon écran.
3. Sur un réseau muet, il attend 6 secondes, puis fait pareil.
4. L'envoi reprend au retour du réseau, au retour dans l'appli, et toutes les 30 secondes quand elle est ouverte. Jamais en arrière-plan.

Deux appareils changent la même ligne : la modification la plus récente gagne, et l'autre appareil le dit.

## Les menus

La semaine est préparée par le téléphone, à l'ouverture de Repas. Deux actions évitent que deux appareils se gênent :
- **`creer`** : ajoute un jour seulement s'il n'existe pas. Deux appareils ne fabriquent donc pas deux semaines.
- **`ajuster`** (objectif, refus ou allergie changés) : daté juste après la version de départ du jour. Un plat choisi à la main ailleurs entre-temps reste le plus récent.

Si le compte garde une autre version, le téléphone relit le compte, sans message : personne n'avait rien demandé.
Une case des courses contient la quantité prise, pas un simple oui : si un plat changé en demande plus, l'article revient « à prendre ». Décocher enregistre 0 gramme.
Les avis et la dernière fois d'une recette, le placard et les quantités corrigées d'un aliment ont chacun leur heure.

## Le sport

- **Références** (charges, allures) et **séance en cours** ont leurs tables : le sport n'écrit jamais dans le profil, qui ne passe pas par la file.
- **Saisie d'une référence** (page Mon sport) : seuls les champs touchés partent. Un champ vidé oublie aussi la valeur apprise en séance. Le jour du changement se déduit de la table (`dateReferences()`), jamais du profil.
- **Les autres réglages** du sport sont dans le profil : ils demandent Internet, avec `useChangerProfil()`.
- **Une séance notée** (`lib/sport/noter.ts`) : la séance part dans `seances_sport`, ce qu'elle apprend dans la colonne `seance` de `references_sport`. `noteeLe` donne l'ordre pour rejouer les références quand une séance est annulée (`apprises.ts`). La semaine n'est jamais envoyée avec : elle se refait toute seule.
- **La séance en cours** (`lib/sport/seance-en-cours.ts`, `useBrouillon`) : une ligne par personne dans `seance_en_cours`, jamais dans le profil. Son identifiant est créé au début et devient celui de la séance notée : finie sur deux appareils, elle ne compte qu'une fois. Chaque série cochée est écrite tout de suite dans le téléphone et remplace la version qui attendait dans la file. L'envoi part après une courte pause, ou quand l'appli passe derrière. Finie ou abandonnée (`supprimer`), elle ne redevient jamais « en cours ».
- **La semaine** est préparée par le téléphone, avec `creer` et `ajuster` comme les menus. Jamais `poser`.
- Chaque semaine garde une **empreinte** (`lib/sport/empreinte.ts`) : un résumé des séances notées, tournois, réglages, pause et phase qui ont servi à la construire. Si elle ne correspond plus, `majSemaines()` refait la suite, même quand le changement vient d'un autre appareil. Un nouveau réglage qui change la semaine doit entrer dans l'empreinte.
- Une semaine sans empreinte (venue de l'ancienne appli) la reçoit sans être refaite.
- **Toutes les séances** sont dans la copie : les charges conseillées rejouent l'historique. Les semaines de plus de 9 semaines sont gardées sans leurs textes. Un an inventé pèse environ 260 Ko, soit 15 Ko une fois compressé.
- Une séance finie, abandonnée ou annulée ne redevient jamais « en cours » : la base refuse, même si une série arrive en retard.

## La protection de /offline

Les pages normales ont un nonce, un code neuf à chaque visite. `/offline` est gardée dans le téléphone : un nonce n'y changerait jamais.

### Ce qui est durci
- **Scripts** : le service worker calcule l'empreinte de chaque script écrit dans la page pendant le build et n'autorise que ceux-là, plus les fichiers de notre site. `unsafe-inline` a disparu là où des données s'affichent.
- **Styles** : plus de `unsafe-inline` non plus.
- **Envois** : seulement vers notre site. Formulaires classiques, cadres et adresse de base : interdits.
- **Adresse `/offline` ouverte directement** : la CSP y est moins stricte (les en-têtes de Vercel sont fixés avant le build), donc aucune donnée n'y est affichée.
- **Déconnexion** : la copie et la file du compte sont effacées.

### Ce qui reste plus faible que les autres pages
- **Aucun contrôle de connexion** : sans réseau, le serveur ne peut pas vérifier qui ouvre l'appli. Un téléphone déverrouillé montre la copie.
- **La copie n'est pas chiffrée par l'appli** : seul le chiffrement du téléphone la protège. Un script malveillant qui réussirait à s'exécuter sur notre site pourrait la lire.
- **Session coupée ailleurs** (mot de passe changé) : la copie reste sur ce téléphone jusqu'à la déconnexion ou la connexion d'un autre compte.
- **Tous les fichiers de script de notre site sont permis**, sans nonce. Il faudrait déjà pouvoir en publier un pour en profiter.

## Le bilan

- Il se calcule sur le téléphone, avec la copie. Une semaine qui commence avant `journalDepuis` (60 jours) est lue en entier dans le compte : il faut Internet.
- Ouvert un dimanche, il note `bilanVu` par la file, sans être compté ni signalé.
- Les rappels de l'accueil notent de même `coursesVues` (liste ouverte) et `derniereProposition` (réponse au nouvel objectif). Une réponse qui change le profil (pause, palier, phase, objectif) demande Internet.
- « Passer au niveau supérieur ? » change un réglage du profil : il faut Internet.
