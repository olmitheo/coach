# Défauts trouvés dans les anciens calculs

Liste faite pendant la phase 4, en comparant l'ancien code (`js/`) et le nouveau (`web/src/lib/`).
Le nouveau code reproduit les anciens calculs, sauf les différences **voulues** notées ici : aucun défaut ne se corrige sans accord. L'ancienne appli n'est pas modifiée.
Ce fichier est public : aucun chiffre personnel ici.

## 1. La dépense à l'installation venait de la formule, pas de Whoop : corrigé dans la nouvelle appli

| Ordre | Valeur | Calcul | Condition |
|---|---|---|---|
| 1 | Ajustement accepté | Repas notés et évolution du poids sur 14 jours | Accepté le jour de la première mesure Whoop ou après |
| 2 | Whoop | Moyenne des journées complètes des 14 derniers jours | Au moins 7 journées, et une mesure depuis moins de 14 jours |
| 3 | Bracelet | Nombre tapé à la main | Rempli |
| 4 | Formule | Mifflin-St Jeor × (travail + sport), 1,9 au plus | Sinon |

La valeur retenue donne l'objectif de calories, donc les macros, les menus, le bilan et les propositions d'ajustement.

Dans l'ancienne appli :

- « Recommencer l'installation » efface la mesure Whoop du profil, alors que l'historique Whoop reste.
- L'installation affiche donc toujours la formule. La mesure ne revient qu'à la synchronisation Whoop suivante.
- L'historique de 6 mois ne sert qu'à « Ce qu'on remarque », jamais à l'objectif.

Dans la nouvelle appli (différence voulue, décidée le 28 décembre 2026) :

- `avecMesureWhoop` reprend la mesure Whoop dès l'installation, avec les mêmes règles : 14 derniers jours, au moins 7 journées complètes. L'ordre du tableau ne change pas.
- `origineDepense` donne la source du chiffre, le nombre de journées et la date, pour les afficher en phase 5.

## 2. Des mots d'allergie mal compris : corrigé dans la nouvelle appli

Différence **voulue** avec l'ancien code, décidée le 28 décembre 2026. L'ancienne appli n'est pas modifiée.

| Mot écrit | Ancienne appli, sans alerte | Nouvelle appli |
|---|---|---|
| fruits secs | Ne retire rien | Retire amandes, muesli et beurre de cacahuète |
| froment | Ne retire rien | Comme « gluten » |
| farine | Retire seulement le pain | Comme « gluten » |
| fruits rouges | Retire haricots rouges et poivron rouge | Retire framboises, myrtilles et muesli |

Règle de `creerLecteur` (`web/src/lib/menus/mots.ts`) : un mot est reconnu seulement s'il est dans la liste, en entier. Tout autre mot déclenche l'alerte « non reconnue », même à côté d'un mot connu. On ne cherche jamais un mot dans le nom des aliments.
Conséquence : quelques mots compris avant sans rien retirer (« maïs », « chocolat ») déclenchent maintenant l'alerte, et quelques fruits ou légumes retirent aussi le muesli ou la sauce tomate, qui peuvent en contenir.

## 3. La charge conseillée peut rester ancienne après une correction

Corriger une charge par un nombre de même longueur (60 en 65 kg) ne relance pas le calcul : l'ancienne charge conseillée reste jusqu'à la réouverture de l'appli. Le nouveau code recalcule à chaque fois.

## 4. Des aliments refusés mal compris : corrigé dans la nouvelle appli

Différence **voulue**, décidée le 28 décembre 2026. Les refus (« je n'aime pas ») suivent maintenant la même reconnaissance prudente que les allergies.

- « fruits rouges » retire framboises et myrtilles, plus jamais les haricots rouges ni le poivron rouge.
- « vegan » ne retire plus le lait de coco ni le beurre de cacahuète.
- « pâtes » ne retire plus le beurre de cacahuète (« pâte d'arachide » dans la table Ciqual).
- « jambon » ne retire plus le blanc de poulet (son nom Ciqual contient « jambon »).
- Une phrase comme « je n'aime pas les courgettes ni le brocoli » est comprise.
- Un mot pas reconnu avec certitude est affiché dans le Profil.
- Un refus retire l'aliment lui-même : ne pas aimer le pain ne retire pas les pâtes. Une allergie retire plus large.

## 5. Le placard réactivait les menus : corrigé dans la nouvelle appli

Différence **voulue**, décidée le 30 décembre 2026. L'ancienne appli n'est pas modifiée.

- Ancienne appli : avec « Pas de menus », choisir un plat dans « Avec ce que j'ai » remet le style « Mixte », et les autres jours restent vides.
- Nouvelle appli : le réglage reste « Pas de menus ». Le plat est prévu pour ce jour-là seulement (`seul: true` dans `menus_jours`), et les plats d'avant l'arrêt restent cachés.
- Une allergie ou un refus ajouté ensuite retire ce plat, sans en proposer un autre.

## 6. Annuler une séance ne rendait pas l'ancienne charge de référence : corrigé dans la nouvelle appli

- **Le défaut** : noter une séance remplace la charge de référence de l'exercice (et ajuste l'allure facile). Annuler la séance l'efface de l'historique, mais la référence reste. Une charge tapée par erreur continue donc d'influencer les séances suivantes.
- **Nouvelle appli** (différence voulue, décidée le 30 décembre 2026) : annuler une séance rejoue celles qui restent (`lib/sport/apprises.ts`). La charge et l'allure facile d'avant reviennent. S'il ne reste aucune séance, c'est la valeur saisie dans les réglages. Corriger ou effacer une charge déjà notée suit la même règle.
- **Preuve** : `tests/sport-noter.test.ts` compare 2 000 sportifs inventés à ceux qui n'ont jamais noté la séance. L'ancienne appli n'est pas modifiée.
- **Limite** : l'allure copiée de l'ancienne appli est un point de départ. Annuler une course notée avant la copie ne la change pas.
- La table `references_sport` le permet : la valeur saisie et celle apprise en séance y sont gardées séparément.

## 7. Sans effet

Un commentaire de l'ancien code annonce 49 exercices : il y en a 60.
