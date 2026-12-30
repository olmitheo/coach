import { Carte } from "@/components/carte";
import { cn } from "cn";
import Link from "next/link";
import { BoutonDeconnexion } from "@/components/bouton-deconnexion";
import { buttonVariants } from "@/components/ui/button";

export function SectionCompte({ compte, email }: { compte: string; email: string }) {
  return (
    <Carte titre="Compte">
      <p className="text-base break-words">
        Connecté avec <strong className="font-semibold">{email}</strong>
      </p>
      <Link
        href="/nouveau-mot-de-passe"
        className={cn(buttonVariants({ variant: "outline" }))}
      >
        Changer le mot de passe
      </Link>
      <BoutonDeconnexion compte={compte} />
    </Carte>
  );
}
