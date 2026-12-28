import { ChoixSegments } from "@/components/choix-segments";
import type { Brouillon } from "@/lib/calculs/questions";
import { NIVEAUX_PREF, TYPES_PREF } from "@/lib/sport/preferences";
import type { TypePref } from "@/lib/types";

export function EtapePreferences({ brouillon }: { brouillon: Brouillon }) {
  return Object.entries(TYPES_PREF).map(([type, nom]) => (
    <ChoixSegments key={type} nom={`pref-${type}`} legende={nom} options={NIVEAUX_PREF} valeur={brouillon.preferencesSport?.[type as TypePref] ?? "ok"} />
  ));
}
