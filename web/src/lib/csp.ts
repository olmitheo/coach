import "server-only";

import { createHash } from "node:crypto";
import { CODE_THEME } from "@/lib/code-theme";

const enDev = process.env.NODE_ENV === "development";

// Le script du thème est toujours le même : son empreinte l'autorise, lui seul
const empreinteTheme = createHash("sha256").update(CODE_THEME).digest("base64");

/** CSP stricte : seuls les scripts qui portent le nonce de cette visite s'exécutent. */
export function cspStricte(nonce: string) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'sha256-${empreinteTheme}' 'strict-dynamic'${enDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' ${enDev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
