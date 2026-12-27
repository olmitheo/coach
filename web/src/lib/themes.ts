export const CLE_THEME = "coach-theme";
export const THEME_PAR_DEFAUT = "blanc";

export const THEMES = {
  blanc: { nom: "Blanc", fond: "#FFFFFF", pastille: "bg-[#FFFFFF]" },
  nuit: { nom: "Nuit", fond: "#0E1113", pastille: "bg-[#0E1113]" },
  ciel: { nom: "Bleu clair", fond: "#EDF3F8", pastille: "bg-[#EDF3F8]" },
  sapin: { nom: "Vert sapin", fond: "#0F1F18", pastille: "bg-[#0F1F18]" },
  menthe: { nom: "Menthe", fond: "#EFF6F1", pastille: "bg-[#EFF6F1]" },
} as const;

export type NomTheme = keyof typeof THEMES;

export function estTheme(valeur: unknown): valeur is NomTheme {
  return typeof valeur === "string" && Object.hasOwn(THEMES, valeur);
}
