import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/database.types";
import { SUPABASE_CLE, SUPABASE_URL } from "@/lib/env";

/** Un nouveau client à chaque demande : il porte la session de la personne connectée. */
export async function creerClient() {
  const boite = await cookies();

  return createServerClient<Database>(SUPABASE_URL, SUPABASE_CLE, {
    cookies: {
      getAll: () => boite.getAll(),
      setAll(aEcrire) {
        try {
          for (const { name, value, options } of aEcrire)
            boite.set(name, value, options);
        } catch {
          // Une page ne peut pas écrire de cookie : le proxy a déjà rafraîchi la session
        }
      },
    },
  });
}
