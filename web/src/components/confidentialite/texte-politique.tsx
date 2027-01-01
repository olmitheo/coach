import type { ReactNode } from "react";
import { Carte } from "@/components/carte";
import { LienExterne } from "@/components/confidentialite/lien-externe";

// Chaque phrase décrit ce que fait vraiment l'appli. Une donnée, un service ou une durée change : corriger ici,
// changer MISE_A_JOUR, et si l'usage des données de santé change, la version de l'accord (lib/accord.ts).

export const MISE_A_JOUR = "1er janvier 2027";

type Rubrique = { titre: string; intro?: string; points?: [nom: string, texte: ReactNode][]; fin?: ReactNode };

const RUBRIQUES: Rubrique[] = [
  {
    titre: "En bref",
    intro:
      "Coach utilise tes données pour une seule chose : te proposer tes repas et tes séances, et suivre tes progrès. Elles ne sont ni vendues, ni utilisées pour la publicité, ni envoyées à une intelligence artificielle. Aucun outil ne mesure ton utilisation de l’appli.",
  },
  {
    titre: "Qui est responsable",
    intro:
      "Le responsable est olmitheo, son nom sur GitHub. Coach est une application personnelle et les inscriptions sont fermées. Pour le contacter, voir la fin de cette page.",
  },
  {
    titre: "Les données utilisées",
    points: [
      ["Ton compte", "ton adresse e-mail et ton mot de passe, gardé sous une forme chiffrée que personne ne peut relire."],
      ["Ce que tu notes", "âge, sexe, taille, poids, objectif, travail, repas, allergies, aliments refusés, créatine, menus, courses, séances, charges, ressentis et douleurs."],
      ["Ce qui vient de Whoop, si tu le relies", "séances, fréquence cardiaque, sommeil, récupération et calories dépensées. Coach reprend les 6 derniers mois, puis les nouvelles données. Il n’écrit rien chez Whoop."],
      ["Les rappels, si tu les actives", "l’adresse technique de ton téléphone pour lui envoyer une notification, et ton fuseau horaire."],
      ["Tes accords", "ce que tu as accepté ou retiré, et la date."],
    ],
    fin: "L’adresse e-mail et les réponses de l’installation sont nécessaires pour que Coach marche. Le reste est facultatif : sans lui, les conseils sont seulement moins précis.",
  },
  {
    titre: "À quoi elles servent",
    points: [
      ["Repas", "calculer tes calories, préparer tes menus et écarter ce que tu ne peux pas manger."],
      ["Sport", "préparer tes séances et les adapter à ta forme, à tes douleurs et à ta récupération."],
      ["Suivi", "montrer tes progrès et ce que l’on remarque d’une semaine à l’autre."],
      ["Rappels", "te prévenir de ce qui n’est pas encore noté."],
    ],
    fin: "Ce sont des calculs automatiques, et tu restes libre de ne pas les suivre. Coach ne remplace pas un médecin.",
  },
  {
    titre: "Ton accord",
    intro:
      "Ton poids, tes allergies, tes douleurs, ton sommeil et ta récupération sont des données de santé. Coach les utilise seulement avec ton accord exprès, demandé avant la première utilisation. Whoop a son propre accord.",
    fin: "Tu peux retirer ton accord quand tu veux, dans ton Profil. L’appli et les rappels s’arrêtent alors, mais tes données restent dans ton compte jusqu’à ce que tu le supprimes.",
  },
  {
    titre: "Qui peut les voir",
    points: [
      ["Toi", "chaque compte lit et modifie seulement ses propres données."],
      ["Le responsable", "il gère la base de données, il peut donc techniquement y accéder."],
      ["Supabase", "garde les comptes et la base de données, à Paris."],
      ["Vercel", "fait marcher le site depuis Paris. Tes données passent par lui, et il voit ton adresse IP."],
      ["Resend", "envoie l’e-mail de « mot de passe oublié ». Il reçoit seulement ton adresse e-mail et cet e-mail."],
      ["Whoop, si tu le relies", "sait que tu as relié Coach. Il ne reçoit ni tes repas, ni tes pesées, ni tes séances notées dans Coach."],
      ["Apple, Google ou Mozilla, si tu actives les rappels", "transmettent les notifications. Leur texte est chiffré pendant l’envoi."],
      ["Open Food Facts", "reçoit le code-barres d’un produit que tu cherches, sans ton nom ni ton adresse IP. L’image de la caméra reste sur ton téléphone."],
    ],
  },
  {
    titre: "En dehors de l’Europe",
    intro:
      "La base de données est à Paris, mais Supabase, Vercel et Resend sont des sociétés américaines. Certaines données peuvent donc être traitées aux États-Unis. Leurs contrats prévoient pour cela les clauses types de la Commission européenne.",
  },
  {
    titre: "Combien de temps",
    points: [
      ["Ton compte et tes données", "jusqu’à ce que tu les supprimes."],
      ["Tes menus et tes courses", "effacés environ 60 jours après leur date."],
      ["La trace d’un élément supprimé", "environ un an, pour qu’il ne revienne pas depuis un autre appareil. Elle contient son identifiant et la date."],
      ["Les rappels", "effacés environ 14 jours après leur date limite."],
      ["Les copies de sauvegarde", "gardées 3 mois au plus sur l’ordinateur du responsable, hors d’Internet. Après la suppression de ton compte, tes données peuvent donc y rester jusqu’à 3 mois."],
      ["Les journaux techniques", "1 jour chez Supabase, 1 heure chez Vercel. Coach n’y écrit ni tes repas, ni ton poids, ni tes séances."],
      ["Les e-mails envoyés", "30 jours chez Resend."],
    ],
  },
  {
    titre: "Sur ton téléphone",
    intro: "Coach garde une copie de tes données sur chaque appareil, pour marcher sans réseau. Elle s’efface quand tu te déconnectes.",
    points: [
      ["Sans réseau", "personne ne peut vérifier qui ouvre l’appli. Un téléphone déverrouillé montre la copie."],
      ["Protection", "Coach ne chiffre pas cette copie. C’est le code de ton téléphone qui la protège."],
      ["Attaque", "un programme malveillant qui réussirait à s’introduire sur le site pourrait la lire. Coach limite ce risque, sans pouvoir le supprimer."],
      ["Autres appareils", "changer ton mot de passe ou supprimer ton compte n’efface pas leur copie. Déconnecte-toi sur chacun."],
      ["Téléphone perdu", "change ton mot de passe, puis efface le téléphone à distance. Sur iPhone, c’est dans l’app Localiser."],
      ["Écran verrouillé", "un rappel peut y montrer un repas à noter ou le nom de ta séance, mais jamais ton poids ni un autre chiffre de santé."],
    ],
    fin: "Coach utilise seulement les cookies nécessaires à la connexion, et retient ton thème sur l’appareil. Aucun cookie ne sert à te suivre.",
  },
  {
    titre: "Tes droits",
    points: [
      ["Voir et récupérer tes données", "Profil, puis « Exporter mes données »."],
      ["Les corriger", "directement dans l’appli."],
      ["Retirer ton accord", "Profil, puis « Voir ou retirer mon accord »."],
      ["Retirer Whoop", "Profil, puis « Déconnecter mon Whoop ». Les données copiées depuis Whoop sont effacées."],
      ["Tout effacer", "Profil, puis « Supprimer mon compte ». Ton compte et tes données en ligne sont effacés tout de suite, sauf les copies de sauvegarde citées plus haut."],
      ["Limiter leur utilisation, ou une autre demande", "contacte le responsable."],
    ],
    fin: (
      <>
        Si tu penses que tes droits ne sont pas respectés, tu peux te plaindre à la CNIL :{" "}
        <LienExterne href="https://www.cnil.fr/fr/plaintes">cnil.fr/fr/plaintes</LienExterne>.
      </>
    ),
  },
  {
    titre: "Contact",
    fin: (
      <>
        Écris au responsable sur <LienExterne href="https://github.com/olmitheo/coach/issues">GitHub</LienExterne>. Cette page est
        publique : n’y mets aucune information personnelle.
      </>
    ),
  },
];

export function TextePolitique() {
  return RUBRIQUES.map(({ titre, intro, points, fin }) => (
    <Carte key={titre} titre={titre}>
      {intro && <p className="text-base">{intro}</p>}
      {points && (
        <ul className="flex list-disc flex-col gap-2.5 pl-5 text-base">
          {points.map(([nom, texte]) => (
            <li key={nom}>
              <strong className="font-semibold">{nom}</strong> : {texte}
            </li>
          ))}
        </ul>
      )}
      {fin && <p className="text-base">{fin}</p>}
    </Carte>
  ));
}
