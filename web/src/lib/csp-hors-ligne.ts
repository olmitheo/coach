/**
 * La CSP de /offline, gardée dans le téléphone : un nonce n'y changerait jamais.
 * scripts : ce qui est permis en plus de nos fichiers. styles : pareil.
 */
export const cspHorsLigne = (scripts: string, styles = "") =>
  [
    "default-src 'none'",
    `script-src 'self' ${scripts}`,
    `style-src 'self' ${styles}`.trim(),
    "img-src 'self'",
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
