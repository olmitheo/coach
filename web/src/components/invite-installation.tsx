import Link from "next/link";
import { Carte } from "@/components/carte";
import { buttonVariants } from "@/components/ui/button";

/** À la place d'un écran, tant que l'installation n'est pas faite */
export function InviteInstallation() {
  return (
    <Carte titre="Ton programme n’est pas encore prêt">
      <p className="text-base">Réponds à quelques questions pour calculer ton plan.</p>
      <Link href="/installation" className={buttonVariants()}>
        Commencer l’installation
      </Link>
    </Carte>
  );
}
