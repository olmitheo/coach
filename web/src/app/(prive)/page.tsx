import { EcranAVenir } from "@/components/ecran-a-venir";
import { exigerUtilisateur } from "@/lib/session";

export default async function PageAujourdhui() {
  await exigerUtilisateur();
  return <EcranAVenir titre="Aujourd’hui" />;
}
