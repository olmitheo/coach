import { cn } from "cn";
import Link from "next/link";
import { seDeconnecter } from "@/app/actions/compte";
import { BoutonEnvoi } from "@/components/bouton-envoi";
import { buttonVariants } from "@/components/ui/button";

export function SectionCompte({ email }: { email: string }) {
  return (
    <section aria-labelledby="titre-compte" className="flex flex-col gap-2.5">
      <h2 id="titre-compte" className="text-[15px] font-semibold">
        Compte
      </h2>
      <p className="rounded-lg bg-card p-4 text-[15px]">
        Connecté avec <strong className="font-semibold">{email}</strong>
      </p>
      <Link
        href="/nouveau-mot-de-passe"
        className={cn(buttonVariants({ variant: "outline" }))}
      >
        Changer le mot de passe
      </Link>
      <form action={seDeconnecter} className="flex flex-col">
        <BoutonEnvoi variant="outline" attente="Déconnexion…">
          Se déconnecter de cet appareil
        </BoutonEnvoi>
      </form>
    </section>
  );
}
