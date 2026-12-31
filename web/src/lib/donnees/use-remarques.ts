"use client";

import { useEffect, useState } from "react";
import { calculerRemarques } from "@/app/actions/remarques";
import { liensARefaire } from "@/lib/calculs/liens-a-refaire";
import type { Remarques } from "@/lib/horsligne/base";
import { garderRemarques, lireRemarques } from "@/lib/horsligne/remarques";
import type { EtatWhoop } from "@/lib/types";

/**
 * « Ce qu'on remarque », gardé dans le téléphone et refait une fois par semaine, ou quand Whoop est relié ou déconnecté.
 * undefined : lecture en cours. null : jamais calculé, et pas possible maintenant (sans Internet).
 */
export function useRemarques(compte: string, whoopEtat: EtatWhoop | null, aujourdhui: string): Remarques | null | undefined {
  const [lues, setLues] = useState<Remarques | null | undefined>(undefined);
  const historique = whoopEtat?.derniereSynchro ? whoopEtat.connecteLe : null;
  useEffect(() => {
    let encoreLa = true;
    void (async () => {
      const gardees = await lireRemarques(compte);
      const memeWhoop = !!gardees && gardees.historique === historique;
      if (encoreLa && memeWhoop) setLues(gardees);
      if (memeWhoop && !liensARefaire(gardees, null, aujourdhui)) return;
      const nouvelles = await calculerRemarques(compte, aujourdhui, Intl.DateTimeFormat().resolvedOptions().timeZone).catch(() => null);
      if (!encoreLa) return;
      if (nouvelles) setLues(await garderRemarques(nouvelles));
      else if (!memeWhoop) setLues(null);
    })();
    return () => { encoreLa = false; };
  }, [compte, historique, aujourdhui]);
  return lues;
}
