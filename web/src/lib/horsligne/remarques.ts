import { avecBase, VERSION_COPIE, type Remarques } from "./base";
import { effacements } from "./magasin";

/** null : rien de gardé, ou le téléphone ne peut pas être lu */
export async function lireRemarques(compte: string): Promise<Remarques | null> {
  const r = await avecBase((base) => base.get("remarques", compte)).catch(() => undefined);
  return r?.version === VERSION_COPIE ? r : null;
}

export async function garderRemarques(nouvelles: Omit<Remarques, "version">): Promise<Remarques> {
  const remarques = { ...nouvelles, version: VERSION_COPIE };
  const debut = effacements();
  // Déconnecté entre-temps : plus rien de ce compte dans le téléphone
  await avecBase(async (base) => { if (debut === effacements()) await base.put("remarques", remarques); }).catch(() => {});
  return remarques;
}
