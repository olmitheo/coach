// ============================================================
// Ce qui sert aux deux fonctions Whoop (whoop et whoop-callback)
// ============================================================
// Règles de sécurité :
// - le Client Secret vient seulement des secrets Supabase (WHOOP_CLIENT_SECRET) ;
// - les jetons Whoop ne sont JAMAIS écrits dans les logs, ni renvoyés à l'appli ;
// - en cas d'erreur, on note seulement un message court et le code HTTP.
import { createClient } from 'npm:@supabase/supabase-js@2';

// Le Client ID n'est pas secret (il apparaît dans l'adresse de connexion Whoop)
export const WHOOP_CLIENT_ID = Deno.env.get('WHOOP_CLIENT_ID') || 'd5cc466b-bb68-4c77-96f5-593b75d711b8';
export const WHOOP_AUTH = 'https://api.prod.whoop.com/oauth/oauth2/auth';
export const WHOOP_TOKEN = 'https://api.prod.whoop.com/oauth/oauth2/token';
export const WHOOP_API = 'https://api.prod.whoop.com/developer';
// « offline » : pour recevoir un jeton de renouvellement (pas de case pour lui dans le Dashboard)
export const WHOOP_SCOPES = 'offline read:recovery read:cycles read:sleep read:workout';
export const REDIRECT_URI = `${Deno.env.get('SUPABASE_URL')}/functions/v1/whoop-callback`;

// Les seules adresses où l'on renvoie après la connexion
export const RETOURS_PERMIS = ['https://olmitheo.github.io/coach/', 'http://localhost:8125/'];

// Accès « serveur » à la base : il ignore la RLS, il ne sort jamais de la fonction
export function admin() {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export function secretClient(): string {
  const s = Deno.env.get('WHOOP_CLIENT_SECRET');
  if (!s) throw new Error('secret WHOOP_CLIENT_SECRET absent');
  return s;
}

export type Jetons = { access_token: string; refresh_token?: string; expires_in: number };

// Refus de Whoop : on garde le code HTTP (400 ou 401 = autorisation retirée ou périmée)
export class RefusJetons extends Error {
  constructor(public code: number) { super(`jetons refusés par Whoop (code ${code})`); }
}

// Demande de jetons à Whoop (premier échange ou renouvellement). Jamais de log du contenu.
export async function demanderJetons(params: Record<string, string>): Promise<Jetons> {
  const corps = new URLSearchParams({ ...params, client_id: WHOOP_CLIENT_ID, client_secret: secretClient() });
  const r = await fetch(WHOOP_TOKEN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: corps
  });
  if (!r.ok) {
    await r.body?.cancel();
    throw new RefusJetons(r.status);
  }
  const j = await r.json();
  if (!j || typeof j.access_token !== 'string') throw new Error('réponse de jetons inattendue');
  return { access_token: j.access_token, refresh_token: j.refresh_token, expires_in: Number(j.expires_in) || 3600 };
}

// Un code « state » au hasard, impossible à deviner
export function nouvelEtat(): string {
  const octets = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...octets)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
