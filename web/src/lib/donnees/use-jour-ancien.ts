"use client";

import { useEffect, useState } from "react";
import { lireJourAncien } from "@/app/actions/repas";
import type { JournalNote } from "@/lib/types";

type Lecture = { jour: string; journal: JournalNote | null };

/** Un jour de plus de 60 jours : lu dans le compte, avec Internet. undefined : lecture en cours. null : échec. */
export function useJourAncien(jour: string | null): JournalNote | null | undefined {
  const [lu, setLu] = useState<Lecture | null>(null);
  useEffect(() => {
    if (!jour) return;
    let encoreLa = true;
    lireJourAncien(jour).catch(() => null).then((journal) => encoreLa && setLu({ jour, journal }));
    return () => { encoreLa = false; };
  }, [jour]);
  return lu && lu.jour === jour ? lu.journal : undefined;
}
