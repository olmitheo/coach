import { useEffect, useRef, useState, type FormEvent } from "react";
import { Champ } from "@/components/champ";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Panneau } from "@/components/panneau";
import { CameraScan } from "@/components/scan/camera-scan";
import { Button } from "@/components/ui/button";
import { alimentParCode, lireCodeBarres } from "@/lib/aliments/code-barres";
import type { Produit } from "@/lib/aliments/produit";
import { chercherProduit } from "@/lib/donnees/chercher-produit";
import type { Aliment } from "@/lib/types";

type Props = {
  perso: Aliment[];
  /** Déjà dans mes aliments : reconnu même sans réseau */
  connu: (a: Aliment) => void;
  trouve: (p: Produit) => void;
  /** Inconnu d'Open Food Facts, ou pas de réseau : à recopier de l'étiquette. absent : on a cherché sans trouver. */
  recopier: (code: string, absent: boolean) => void;
  retour: () => void;
  fermer: () => void;
};

/** Trouver un produit emballé : avec la caméra, ou en tapant son code-barres */
export function ScanProduit({ perso, connu, trouve, recopier, retour, fermer }: Props) {
  const [saisie, setSaisie] = useState("");
  const [erreur, setErreur] = useState<string>();
  /** Le code en cours : la caméra s'arrête pendant la recherche */
  const [code, setCode] = useState<string | null>(null);
  const [cherche, setCherche] = useState(false);
  const ouvert = useRef(true);
  useEffect(() => {
    ouvert.current = true;
    return () => {
      ouvert.current = false;
    };
  }, []);

  async function chercher(nouveau: string) {
    if (cherche) return;
    setErreur(undefined);
    const aliment = alimentParCode(nouveau, perso);
    if (aliment) return connu(aliment);
    setCode(nouveau);
    setCherche(true);
    const reponse = await chercherProduit(nouveau);
    if (!ouvert.current) return; // panneau quitté pendant la recherche
    setCherche(false);
    if ("erreur" in reponse) setErreur(reponse.erreur);
    else if (reponse.produit) trouve(reponse.produit);
    else recopier(nouveau, true);
  }

  function valider(evenement: FormEvent) {
    evenement.preventDefault();
    const lu = lireCodeBarres(saisie);
    if (lu) void chercher(lu);
    else setErreur("Un code-barres a 8 à 14 chiffres.");
  }

  return (
    <Panneau titre="Scanner un produit" retour={retour} fermer={fermer}>
      {code === null ? (
        <CameraScan surCode={(lu) => void chercher(lu)} />
      ) : (
        <div className="flex flex-col gap-bloc">
          <p role="status" className="text-base">{cherche ? `Recherche du code ${code}…` : `Code ${code}`}</p>
          {!cherche && (
            <>
              <MessageFormulaire erreur={erreur} />
              <Button onClick={() => void chercher(code)}>Réessayer</Button>
              <Button variant="outline" onClick={() => recopier(code, false)}>Recopier l’étiquette</Button>
              <Button variant="outline" onClick={() => { setCode(null); setErreur(undefined); }}>Scanner un autre produit</Button>
            </>
          )}
        </div>
      )}
      {code === null && (
        <form noValidate onSubmit={valider} className="flex flex-col gap-bloc">
          <Champ
            nom="code-barres"
            libelle="Ou tape les chiffres du code-barres"
            inputMode="numeric"
            autoComplete="off"
            maxLength={20}
            placeholder="3017620422003"
            value={saisie}
            onChange={(e) => {
              setSaisie(e.target.value);
              setErreur(undefined);
            }}
          />
          <MessageFormulaire erreur={erreur} />
          <Button type="submit" variant="secondary">Chercher</Button>
        </form>
      )}
      <p className="text-base text-muted-foreground">
        Les images restent dans ton téléphone. Seul le code-barres part chez Open Food Facts, une base libre et gratuite.
      </p>
    </Panneau>
  );
}
