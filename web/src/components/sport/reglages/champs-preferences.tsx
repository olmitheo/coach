import { ChoixSegments } from "@/components/choix-segments";
import { NIVEAUX_PREF, preferencesSport, TYPES_PREF } from "@/lib/sport/preferences";
import type { Profil, TypePref } from "@/lib/types";

export function ChampsPreferences({ profil }: { profil: Profil }) {
  const pref = preferencesSport(profil);
  return (
    <>
      <p className="text-base text-muted-foreground">Plus de séances de ce que tu aimes. Ce que tu n’aimes pas trop reste au minimum utile, en version courte.</p>
      {Object.entries(TYPES_PREF).map(([id, nom]) => <ChoixSegments key={id} nom={id} legende={nom} options={NIVEAUX_PREF} valeur={pref[id as TypePref]} />)}
    </>
  );
}
