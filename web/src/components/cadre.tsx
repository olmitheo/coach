import type { ReactNode } from "react";
import { BarreOnglets } from "@/components/barre-onglets";

type Props = {
  children: ReactNode;
  onglets?: boolean;
  /** Les onglets rechargent vraiment la page (utile hors ligne) */
  rechargement?: boolean;
};

export function Cadre({ children, onglets = false, rechargement }: Props) {
  return (
    <div className="mx-auto min-h-dvh max-w-[480px]">
      <main
        className={`flex flex-col gap-[22px] px-5 pt-[calc(env(safe-area-inset-top)+16px)] ${
          onglets
            ? "pb-[calc(env(safe-area-inset-bottom)+104px)]"
            : "pb-[calc(env(safe-area-inset-bottom)+24px)]"
        }`}
      >
        {children}
      </main>
      {onglets && <BarreOnglets rechargement={rechargement} />}
    </div>
  );
}
