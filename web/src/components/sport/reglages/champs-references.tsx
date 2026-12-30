import { Champ } from "@/components/champ";
import { EXERCICES_REFERENCE } from "@/lib/sport/references";
import { nomReference, type TextesReferences } from "@/lib/sport/reglages";

/** Les allures et les charges connues. Tout est facultatif. */
export function ChampsReferences({ textes }: { textes: TextesReferences }) {
  return (
    <>
      <p className="text-base text-muted-foreground">
        Remplis seulement ce que tu connais. S’il manque quelque chose, l’appli prévoit une séance test. Ensuite, tes séances notées mettent tout à jour.
      </p>
      <fieldset className="flex flex-col gap-bloc">
        <legend className="mb-3 text-lg font-semibold">Course</legend>
        <Champ nom="facile" libelle="Allure en footing facile" unite="/ km" defaultValue={textes.facile} placeholder="5:45" autoComplete="off" />
        <div className="grid grid-cols-2 gap-3">
          <Champ nom="temps5" libelle="Temps sur 5 km" defaultValue={textes.temps5} placeholder="25:30" autoComplete="off" />
          <Champ nom="temps10" libelle="Temps sur 10 km" defaultValue={textes.temps10} placeholder="52:40" autoComplete="off" />
        </div>
      </fieldset>
      <div className="flex flex-col gap-ecran">
        <div>
          <h3 className="text-lg font-semibold">Muscu</h3>
          <p className="text-base text-muted-foreground">La charge et les répétitions que tu fais, par exemple 70 kg et 8 répétitions.</p>
        </div>
        {EXERCICES_REFERENCE.map((id) => (
          <fieldset key={id}>
            <legend className="mb-2 text-base font-semibold">{nomReference(id)}</legend>
            <div className="grid grid-cols-2 gap-3">
              <Champ nom={`kg-${id}`} libelle="Charge" unite="kg" inputMode="decimal" defaultValue={textes[`kg-${id}`]} autoComplete="off" />
              <Champ nom={`reps-${id}`} libelle="Répétitions" inputMode="numeric" defaultValue={textes[`reps-${id}`]} autoComplete="off" />
            </div>
          </fieldset>
        ))}
      </div>
    </>
  );
}
