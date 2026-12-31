// ============================================================
// Web Push : envoyer une notification chiffrée à un téléphone
// ============================================================
// Normes suivies : RFC 8291 (chiffrement du message, « aes128gcm ») et RFC 8292 (VAPID : la
// signature qui prouve que la notification vient bien de notre serveur).
// Tout se fait avec WebCrypto (intégré à Deno) : aucune bibliothèque externe.
// La clé privée VAPID vient SEULEMENT des secrets Supabase (VAPID_PRIVATE_KEY) et n'est jamais affichée.

const enc = new TextEncoder();
type Octets = Uint8Array<ArrayBuffer>; // seulement pour le contrôle des types

export function b64uDecode(s: string): Octets {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
export function b64uEncode(octets: Octets): string {
  let s = '';
  octets.forEach((o) => { s += String.fromCharCode(o); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function concat(...parts: Octets[]): Octets {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) { out.set(p, i); i += p.length; }
  return out;
}
async function hkdf(sel: Octets, ikm: Octets, info: Octets, longueur: number): Promise<Octets> {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sel, info }, k, longueur * 8));
}

// ----- La clé VAPID du serveur (lue une fois) -----
let cleSignature: CryptoKey | null = null;
export function clePubliqueVapid(): string {
  const k = Deno.env.get('VAPID_PUBLIC_KEY');
  if (!k) throw new Error('secret VAPID_PUBLIC_KEY absent');
  return k;
}
async function signeur(): Promise<CryptoKey> {
  if (cleSignature) return cleSignature;
  const d = Deno.env.get('VAPID_PRIVATE_KEY');
  if (!d) throw new Error('secret VAPID_PRIVATE_KEY absent');
  const pub = b64uDecode(clePubliqueVapid()); // 0x04 || x (32) || y (32)
  cleSignature = await crypto.subtle.importKey('jwk', {
    kty: 'EC', crv: 'P-256', d, x: b64uEncode(pub.slice(1, 33)), y: b64uEncode(pub.slice(33, 65)), ext: false
  }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return cleSignature;
}

// ----- VAPID : un petit jeton signé, valable moins d'une heure -----
async function jetonVapid(endpoint: string): Promise<string> {
  const entete = b64uEncode(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const corps = b64uEncode(enc.encode(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 50 * 60,
    sub: Deno.env.get('ADRESSE_APPLI') || 'https://coach-olmitheo.vercel.app'
  })));
  const signature = new Uint8Array(await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' }, await signeur(), enc.encode(`${entete}.${corps}`)));
  return `${entete}.${corps}.${b64uEncode(signature)}`;
}

// ----- Le chiffrement du message pour UN téléphone (RFC 8291) -----
async function chiffrer(message: Octets, p256dh: string, auth: string): Promise<Octets> {
  const clePublicTel = b64uDecode(p256dh);
  const secretAuth = b64uDecode(auth);
  const nosCles = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const notrePublique = new Uint8Array(await crypto.subtle.exportKey('raw', nosCles.publicKey));
  const tel = await crypto.subtle.importKey('raw', clePublicTel, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const partage = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: tel }, nosCles.privateKey, 256));
  const ikm = await hkdf(secretAuth, partage, concat(enc.encode('WebPush: info\0'), clePublicTel, notrePublique), 32);
  const sel = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(sel, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(sel, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const cle = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const chiffre = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, cle, concat(message, new Uint8Array([2]))));
  const entete = new Uint8Array(16 + 4 + 1 + notrePublique.length);
  entete.set(sel, 0);
  new DataView(entete.buffer).setUint32(16, 4096);
  entete[20] = notrePublique.length;
  entete.set(notrePublique, 21);
  return concat(entete, chiffre);
}

export type Abonnement = { endpoint: string; p256dh: string; auth: string };

// Envoie le message ; renvoie le code HTTP (201 = reçu ; 404 ou 410 = abonnement à oublier)
// Les seuls services de notifications acceptés : Apple, Google et Mozilla.
// L'adresse vient du téléphone : sans cette liste, un compte pourrait nous faire appeler n'importe quel site.
export function adressePermise(adresse: string): boolean {
  let u: URL;
  try { u = new URL(adresse); } catch (_e) { return false; }
  if (u.protocol !== 'https:' || u.port || u.username || u.password) return false;
  return u.hostname === 'fcm.googleapis.com' || u.hostname.endsWith('.push.apple.com') || u.hostname.endsWith('.push.services.mozilla.com');
}

export async function envoyerPush(ab: Abonnement, contenu: unknown, ttlSecondes = 3600): Promise<number> {
  if (!adressePermise(ab.endpoint)) throw new Error('adresse refusée');
  const corps = await chiffrer(enc.encode(JSON.stringify(contenu)), ab.p256dh, ab.auth);
  const r = await fetch(ab.endpoint, {
    method: 'POST',
    redirect: 'manual',
    headers: {
      Authorization: `vapid t=${await jetonVapid(ab.endpoint)}, k=${clePubliqueVapid()}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(Math.max(60, Math.round(ttlSecondes))),
      Urgency: 'normal'
    },
    body: corps
  });
  await r.body?.cancel();
  return r.status;
}
