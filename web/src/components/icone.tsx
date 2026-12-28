import type { ReactNode } from "react";

// Mêmes dessins que l'appli actuelle
const DESSINS = {
  aujourdhui: (
    <>
      <rect x="3" y="4" width="16" height="15" rx="2" />
      <path d="M3 9h16M7.5 2v4M14.5 2v4" />
    </>
  ),
  repas: (
    <path d="M6 2v18M3 2v5a3 3 0 0 0 6 0V2M16 20v-7M16 13c-2 0-3-2-3-5s1.5-6 3-6v11z" />
  ),
  sport: <path d="M6 5v12M16 5v12M3 8v6M19 8v6M6 11h10" />,
  suivi: <path d="M3 3v16h16M6.5 14l4-4.5 3 2.5L19 6" />,
  flamme: <path d="M11 20c-3.6 0-6-2.4-6-5.6 0-3.4 2.6-5 3.4-8.4 2 1.2 2.8 3 2.8 4.6 1-.6 1.6-1.8 1.6-3.2 2.4 1.8 4.2 4.4 4.2 7 0 3.2-2.4 5.6-6 5.6z" />,
  profil: (
    <>
      <circle cx="11" cy="7.5" r="3.5" />
      <path d="M4 19c.7-3.8 3.5-5.5 7-5.5s6.3 1.7 7 5.5" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type NomIcone = keyof typeof DESSINS;

export function Icone({ nom }: { nom: NomIcone }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 22 22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {DESSINS[nom]}
    </svg>
  );
}
