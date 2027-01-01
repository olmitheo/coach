import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export function LienPolitique() {
  return (
    <Link href="/confidentialite" className={buttonVariants({ variant: "link" })}>
      Politique de confidentialité
    </Link>
  );
}
