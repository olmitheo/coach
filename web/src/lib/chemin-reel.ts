"use client";

import { useSyncExternalStore } from "react";

const jamais = () => () => {};

/** L'adresse affichée par le téléphone. null tant que la page n'est pas prête : le HTML de /offline sert à plusieurs adresses. */
export const useCheminReel = (): string | null => useSyncExternalStore(jamais, () => location.pathname, () => null);
