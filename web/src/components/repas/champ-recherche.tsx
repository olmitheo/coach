type Props = { libelle: string; exemple: string; texte: string; chercher: (texte: string) => void };

export function ChampRecherche({ libelle, exemple, texte, chercher }: Props) {
  return (
    <input
      type="search"
      autoComplete="off"
      enterKeyHint="search"
      aria-label={libelle}
      placeholder={exemple}
      value={texte}
      onChange={(e) => chercher(e.target.value)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className="h-12 w-full rounded-lg border border-input bg-background px-3.5 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
    />
  );
}
