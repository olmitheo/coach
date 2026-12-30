import type { MessageLecteur } from "./lecteur";

/** refus : la personne a dit non. camera : absente, prise ou en panne. lecteur : pas chargé (pas de réseau ?). */
export type PanneScan = "refus" | "camera" | "lecteur";

const LARGEUR_MAX = 1280;
const PAUSE = 80; // ms entre deux images, pour ne pas chauffer le téléphone

/** Ouvre la caméra arrière et lit un code-barres. surCode est appelé une seule fois. Renvoie de quoi tout arrêter. */
export function demarrerScan(video: HTMLVideoElement, evenements: { surPret: () => void; surCode: (code: string) => void; surPanne: (p: PanneScan) => void }): () => void {
  let arrete = false;
  let flux: MediaStream | null = null;
  let lecteur: Worker | null = null;
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  let dernier: string | null = null;
  const toile = document.createElement("canvas");
  const dessin = toile.getContext("2d", { willReadFrequently: true });

  function arreter() {
    arrete = true;
    clearTimeout(minuteur);
    lecteur?.terminate();
    flux?.getTracks().forEach((piste) => piste.stop());
    video.srcObject = null;
  }
  function panne(p: PanneScan) {
    if (arrete) return;
    arreter();
    evenements.surPanne(p);
  }

  /** Envoie au lecteur la partie visible à l'écran : le milieu de l'image, au format du cadre */
  function envoyerImage() {
    if (arrete || !dessin) return;
    const { videoWidth: l, videoHeight: h, clientWidth, clientHeight } = video;
    if (!l || !h || !clientWidth || !clientHeight) {
      minuteur = setTimeout(envoyerImage, PAUSE);
      return;
    }
    const echelle = Math.min(l / clientWidth, h / clientHeight);
    const [largeur, hauteur] = [clientWidth * echelle, clientHeight * echelle];
    const reduction = Math.min(1, LARGEUR_MAX / largeur);
    toile.width = Math.round(largeur * reduction);
    toile.height = Math.round(hauteur * reduction);
    dessin.drawImage(video, (l - largeur) / 2, (h - hauteur) / 2, largeur, hauteur, 0, 0, toile.width, toile.height);
    const image = dessin.getImageData(0, 0, toile.width, toile.height);
    lecteur?.postMessage(image, [image.data.buffer]);
  }

  async function demarrer() {
    if (!navigator.mediaDevices?.getUserMedia) return panne("camera");
    try {
      const ouvert = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false,
      });
      flux = ouvert;
      if (arrete) return ouvert.getTracks().forEach((piste) => piste.stop()); // fermé pendant la question
      ouvert.getVideoTracks()[0]?.addEventListener("ended", () => panne("camera"));
      video.srcObject = ouvert;
      await video.play();
    } catch (e) {
      return panne(e instanceof DOMException && e.name === "NotAllowedError" ? "refus" : "camera");
    }
    if (arrete) return;
    lecteur = new Worker("/scan/lecteur.js");
    lecteur.onerror = () => panne("lecteur");
    lecteur.onmessage = ({ data }: MessageEvent<MessageLecteur>) => {
      if (arrete) return;
      if (data.type === "erreur") return panne("lecteur");
      if (data.type === "pret") evenements.surPret();
      else if (data.code) {
        // Lu deux fois de suite pareil : une image floue ne donne pas un mauvais produit
        if (data.code === dernier) {
          arreter();
          return evenements.surCode(data.code);
        }
        dernier = data.code;
      }
      minuteur = setTimeout(envoyerImage, PAUSE);
    };
  }
  void demarrer();
  return arreter;
}
