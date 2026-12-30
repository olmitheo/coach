import type { NextRequest } from "next/server";
import { mettreAJourSession } from "@/lib/supabase/proxy";

export function proxy(request: NextRequest) {
  return mettreAJourSession(request);
}

export const config = {
  // Tout, sauf les fichiers communs et la page hors ligne : ils n'ont aucune donnée
  matcher: [
    "/((?!_next/static/|_next/image|serwist/|scan/|icons/|offline$|apple-touch-icon\\.png$|manifest\\.webmanifest$|favicon\\.ico$).*)",
  ],
};
