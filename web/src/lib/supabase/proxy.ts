import "server-only";

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { cspStricte } from "@/lib/csp";
import type { Database } from "@/lib/database.types";
import { SUPABASE_CLE, SUPABASE_URL } from "@/lib/env";
import { estPublique } from "@/lib/routes";

/** Rafraîchit la session, pose la CSP et renvoie vers /connexion sans compte. */
export async function mettreAJourSession(request: NextRequest) {
  const csp = cspStricte(
    Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64"),
  );

  // Next.js lit le nonce dans l'en-tête de la demande et le met sur ses scripts
  function continuer() {
    const entetes = new Headers(request.headers);
    entetes.set("Content-Security-Policy", csp);
    const suite = NextResponse.next({ request: { headers: entetes } });
    suite.headers.set("Content-Security-Policy", csp);
    return suite;
  }

  let reponse = continuer();

  const supabase = createServerClient<Database>(SUPABASE_URL, SUPABASE_CLE, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(aEcrire, entetes) {
        for (const { name, value } of aEcrire) request.cookies.set(name, value);
        reponse = continuer();
        for (const { name, value, options } of aEcrire)
          reponse.cookies.set(name, value, options);
        for (const [nom, valeur] of Object.entries(entetes))
          reponse.headers.set(nom, valeur);
      },
    },
  });

  // Ne rien ajouter entre la création du client et getClaims() : c'est cet appel
  // qui rafraîchit la session. Il vérifie aussi la signature du jeton.
  const { data } = await supabase.auth.getClaims();

  // Une adresse de données répond une erreur claire : renvoyer la page de connexion tromperait l'appli
  if (!data?.claims && request.nextUrl.pathname.startsWith("/api/")) {
    const refus = NextResponse.json({ erreur: "connexion" }, { status: 401 });
    for (const cookie of reponse.cookies.getAll()) refus.cookies.set(cookie);
    refus.headers.set("Cache-Control", "private, no-store");
    return refus;
  }

  if (!data?.claims && !estPublique(request.nextUrl.pathname)) {
    const redirection = NextResponse.redirect(new URL("/connexion", request.url));
    for (const cookie of reponse.cookies.getAll())
      redirection.cookies.set(cookie);
    redirection.headers.set("Cache-Control", "private, no-store");
    return redirection;
  }

  return reponse;
}
