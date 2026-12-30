import { Carte } from "@/components/carte";
import { Pli } from "@/components/pli";
import { LigneRecord } from "@/components/suivi/ligne-record";
import { fmt } from "@/lib/calculs/nombres";
import { texteAllure } from "@/lib/sport/bases";
import { nomExercice } from "@/lib/sport/exercices";
import { DISTANCES_RECORD, recordsDe } from "@/lib/sport/records";
import type { Seance } from "@/lib/types";

export function MesRecords({ seances }: { seances: Seance[] }) {
  const { muscu, course } = recordsDe(seances);
  const charges = Object.entries(muscu).map(([id, m]) => ({ id, nom: nomExercice(id), ...m })).sort((a, b) => a.nom.localeCompare(b.nom));
  const courses = DISTANCES_RECORD.flatMap(({ nom }) => (course[nom] ? [{ nom, ...course[nom] }] : []));
  return (
    <Carte titre="Mes records">
      {!charges.length && !courses.length && <p className="text-base text-muted-foreground">Note tes charges ou la distance de tes courses pour les voir ici.</p>}
      {courses.length > 0 && (
        <dl>{courses.map((c) => <LigneRecord key={c.nom} nom={c.nom} date={c.date} valeur={texteAllure(c.allure)} />)}</dl>
      )}
      {charges.length > 0 && (
        <Pli titre={`Muscu, charge la plus lourde · ${charges.length}`} apercu={charges.map((c) => c.nom).join(", ")}>
          <dl>{charges.map((c) => <LigneRecord key={c.id} nom={c.nom} date={c.date} valeur={`${fmt(c.kg, c.kg % 1 ? 1 : 0)} kg × ${c.reps}`} />)}</dl>
        </Pli>
      )}
    </Carte>
  );
}
