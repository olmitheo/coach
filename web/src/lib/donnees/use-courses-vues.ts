"use client";

import { useEffect } from "react";
import { lundiDe } from "@/lib/calculs/dates";
import { garder } from "./garder";

/** La liste de courses vient d'être ouverte : l'accueil n'a plus à la rappeler cette semaine */
export function useCoursesVues(compte: string, ouverte: boolean, vues: string | undefined, aujourdhui: string) {
  const lundi = lundiDe(aujourdhui);
  const aNoter = ouverte && vues !== lundi;
  useEffect(() => {
    if (aNoter) void garder(compte, [{ table: "profils", action: "poser", cle: "coursesVues", valeur: lundi }]);
  }, [aNoter, compte, lundi]);
}
