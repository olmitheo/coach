"use client";

import { useEffect, useState } from "react";
import { lireJoursAnciens } from "@/app/actions/repas";
import type { JournalNote } from "@/lib/types";

type Lecture = { cle: string; journal: JournalNote | null };

/** Des jours de plus de 60 jours : lus dans le compte, avec Internet. undefined : lecture en cours. null : échec. */
export function useJoursAnciens(debut: string | null, fin = debut): JournalNote | null | undefined {
  const [lu, setLu] = useState<Lecture | null>(null);
  const cle = `${debut}|${fin}`;
  useEffect(() => {
    if (!debut || !fin) return;
    let encoreLa = true;
    lireJoursAnciens(debut, fin).catch(() => null).then((journal) => encoreLa && setLu({ cle: `${debut}|${fin}`, journal }));
    return () => { encoreLa = false; };
  }, [debut, fin]);
  return lu && lu.cle === cle ? lu.journal : undefined;
}
