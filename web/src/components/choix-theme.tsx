"use client";

import { useSyncExternalStore } from "react";
import {
  CLE_THEME,
  THEME_PAR_DEFAUT,
  THEMES,
  estTheme,
  type NomTheme,
} from "@/lib/themes";

function suivreTheme(prevenir: () => void) {
  const observateur = new MutationObserver(prevenir);
  observateur.observe(document.documentElement, {
    attributeFilter: ["data-theme"],
  });
  return () => observateur.disconnect();
}

function lireTheme(): NomTheme {
  const nom = document.documentElement.dataset.theme;
  return estTheme(nom) ? nom : THEME_PAR_DEFAUT;
}

function changerTheme(nom: NomTheme) {
  document.documentElement.dataset.theme = nom;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", THEMES[nom].fond);
  try {
    localStorage.setItem(CLE_THEME, nom);
  } catch {
    // Stockage bloqué : le thème change, mais ne sera pas gardé
  }
}

export function ChoixTheme() {
  const actuel = useSyncExternalStore(
    suivreTheme,
    lireTheme,
    () => THEME_PAR_DEFAUT,
  );

  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-2.5 text-[15px] font-semibold">Thème</legend>
      {Object.entries(THEMES).map(([nom, { nom: libelle, fond }]) => (
        <label
          key={nom}
          className="flex min-h-13 cursor-pointer items-center gap-3 rounded-lg border bg-card px-4 has-checked:border-ring has-focus-visible:outline-2"
        >
          <input
            type="radio"
            name="theme"
            value={nom}
            checked={actuel === nom}
            onChange={() => changerTheme(nom as NomTheme)}
            className="size-5 accent-primary"
          />
          <span className="flex-1">{libelle}</span>
          <span
            aria-hidden="true"
            className="size-6 rounded-full border border-input"
            style={{ backgroundColor: fond }}
          />
        </label>
      ))}
    </fieldset>
  );
}
