# Défauts trouvés dans les anciens calculs

Liste faite pendant la phase 4, en comparant l'ancien code (`js/`) et le nouveau (`web/src/lib/`).
**Le nouveau code reproduit ces défauts**, sauf mention contraire : aucun ne se corrige sans accord.
Ce fichier est public : aucun chiffre personnel ici.

## 1. La dépense estimée à l'installation vient de la formule, pas de Whoop

| Ordre | Valeur | Calcul | Condition |
|---|---|---|---|
| 1 | Ajustement accepté | Repas notés et évolution du poids sur 14 jours | Accepté le jour de la première mesure Whoop ou après |
| 2 | Whoop | Moyenne des journées complètes des 14 derniers jours | Au moins 7 journées, et une mesure depuis moins de 14 jours |
| 3 | Bracelet | Nombre tapé à la main | Rempli |
| 4 | Formule | Mifflin-St Jeor × (travail + sport), 1,9 au plus | Sinon |

La valeur retenue donne l'objectif de calories, donc les macros, les menus, le bilan et les propositions d'ajustement.

- « Recommencer l'installation » efface la mesure Whoop du profil, alors que l'historique Whoop reste.
- L'installation affiche donc toujours la formule. La mesure ne revient qu'à la synchronisation Whoop suivante.
- L'historique de 6 mois ne sert qu'à « Ce qu'on remarque », jamais à l'objectif.

## 2. Des mots d'allergie mal compris : corrigé dans la nouvelle appli

Différence **voulue** avec l'ancien code, décidée le 28 décembre 2026. L'ancienne appli n'est pas modifiée.

| Mot écrit | Ancienne appli, sans alerte | Nouvelle appli |
|---|---|---|
| fruits secs | Ne retire rien | Retire amandes, muesli et beurre de cacahuète |
| froment | Ne retire rien | Comme « gluten » |
| farine | Retire seulement le pain | Comme « gluten » |
| fruits rouges | Retire haricots rouges et poivron rouge | Retire framboises, myrtilles et muesli |

Règle de `web/src/lib/menus/allergies.ts` : un mot est reconnu seulement s'il est dans la liste, en entier. Tout autre mot déclenche l'alerte « non reconnue », même à côté d'un mot connu. On ne cherche jamais un mot dans le nom des aliments.
Conséquence : quelques mots compris avant sans rien retirer (« maïs », « chocolat ») déclenchent maintenant l'alerte, et quelques fruits ou légumes retirent aussi le muesli ou la sauce tomate, qui peuvent en contenir.

## 3. La charge conseillée peut rester ancienne après une correction

Corriger une charge par un nombre de même longueur (60 en 65 kg) ne relance pas le calcul : l'ancienne charge conseillée reste jusqu'à la réouverture de l'appli. Le nouveau code recalcule à chaque fois.

## 4. Les refus (« je n'aime pas ») gardent l'ancienne compréhension

« fruits rouges » écrit dans les refus retire encore haricots rouges et poivron rouge. C'est une question de goût, pas de sécurité : même calcul que l'ancienne appli pour l'instant.

## 5. Sans effet

Un commentaire de l'ancien code annonce 49 exercices : il y en a 60.
