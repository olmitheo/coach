import { exercicePourAffichage } from "@/lib/sport/exercices";
import type { DonneesSport, SeancePrevue } from "@/lib/types";

/** Comment faire la séance test, qui mesure les allures et les charges */
export function ExplicationTest({ d, seance: s }: { d: DonneesSport; seance: SeancePrevue }) {
  const exercices = s.exercices ?? [];
  const avecCharges = exercices.some((e) => exercicePourAffichage(d.profil, e.id)?.lieu === "salle");
  const mesure = [s.footing ? "tes allures de course" : null, exercices.length ? "tes charges de muscu" : null].filter(Boolean).join(" et ");
  return (
    <div className="flex flex-col gap-bloc text-base">
      <p>Cette séance mesure {mesure}, qui manquent dans tes références.</p>
      {s.footing && (
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold">Footing de 20 minutes</h3>
          <p>
            Après 5 à 10 min d’échauffement en trottinant, cours 20 minutes à une allure <strong>soutenue mais tenable</strong> : tu peux dire quelques mots, pas tenir une conversation.{" "}
            {d.profil.sportReglages?.niveauCourse === "debutant" && "Si tu dois marcher, marche, puis reprends : c’est ton point de départ, il n’y a pas de bon ou de mauvais résultat. "}
            Note la distance parcourue : elle fixera tes allures.
          </p>
        </div>
      )}
      {exercices.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold">Muscu</h3>
          {s.variante === "apprentissage" ? (
            <p>
              Cette première fois sert à <strong>apprendre les mouvements</strong>. Prends une charge légère, avec laquelle tu pourrais faire au moins 15 répétitions, et fais 2 séries de 10 en soignant la technique. On cherchera tes vraies charges dans 2 ou 3 semaines, quand les gestes seront naturels.
            </p>
          ) : avecCharges ? (
            <>
              <p>Pour chaque exercice, cherche la charge que tu soulèves <strong>8 fois en gardant 2 répétitions en réserve</strong> (tu aurais pu en faire 10, pas plus).</p>
              <ol className="flex list-decimal flex-col gap-2 pl-5">
                <li>Échauffe-toi progressivement : 10 répétitions avec la barre à vide (ou la machine au plus léger).</li>
                <li>Monte par paliers : 6 répétitions un peu plus lourd, puis 4 répétitions encore plus lourd, avec 1 à 2 min de repos entre chaque.</li>
                <li>Fais une série de 8. S’il t’en restait plus de 2, ajoute 2,5 à 5 kg et recommence après 2 à 3 min de repos. S’il t’en restait moins de 2, enlève un peu de charge.</li>
                <li>Ne va jamais jusqu’à l’échec : la technique passe avant la charge.</li>
              </ol>
            </>
          ) : (
            <p>Sans matériel, on mesure des répétitions : pour chaque exercice, fais-en le maximum en 1 minute, proprement, avec 2 min de repos entre chaque. Pour la planche, tiens le plus longtemps possible.</p>
          )}
        </div>
      )}
    </div>
  );
}
