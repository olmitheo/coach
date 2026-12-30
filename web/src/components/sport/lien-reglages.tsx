import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

type Props = { children: string; principal?: boolean; /** Hors ligne, quitter la page doit la recharger */ rechargement?: boolean };

/** Vers la page des réglages du sport */
export function LienReglages({ children, principal, rechargement }: Props) {
  const Lien = rechargement ? "a" : Link;
  return <Lien href="/sport/reglages" className={buttonVariants({ variant: principal ? "default" : "outline" })}>{children}</Lien>;
}
