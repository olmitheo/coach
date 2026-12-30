/// <reference lib="webworker" />
// Le lecteur de code-barres. Il tourne à part (Worker), avec sa propre CSP : lui seul peut utiliser WebAssembly.
// Fabriqué par scripts/preparer-scan.mjs. Il ne connaît que des images : aucune donnée du compte.
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";

declare const self: DedicatedWorkerGlobalScope;

/** Ce que l'écran reçoit. pret : on peut envoyer une image. code : null si rien n'est lu. */
export type MessageLecteur = { type: "pret" } | { type: "lu"; code: string | null } | { type: "erreur" };
const dire = (m: MessageLecteur) => self.postMessage(m);

async function demarrer() {
  // Donné directement : la bibliothèque ne cherche jamais le fichier elle-même
  const reponse = await fetch("/scan/zxing_reader.wasm");
  if (!reponse.ok) throw new Error("wasm");
  const wasmBinary = await reponse.arrayBuffer();
  await prepareZXingModule({ overrides: { wasmBinary }, fireImmediately: true });

  self.onmessage = async ({ data }: MessageEvent<ImageData>) => {
    try {
      const [trouve] = await readBarcodes(data, { formats: ["EAN13", "EAN8", "UPCA"], maxNumberOfSymbols: 1 });
      dire({ type: "lu", code: trouve?.isValid ? trouve.text : null });
    } catch {
      dire({ type: "lu", code: null });
    }
  };
  dire({ type: "pret" });
}
demarrer().catch(() => dire({ type: "erreur" }));
