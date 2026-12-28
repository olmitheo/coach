import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

// Fait tourner l'ancienne appli (dossier js/ à la racine, jamais modifié) sans navigateur,
// avec une date et un hasard fixés, pour comparer ses résultats à ceux du nouveau code.

const RACINE = path.resolve(import.meta.dirname, "../..");
const SANS = /supabase\.js|config\.js|app\.js/; // la connexion et le démarrage : inutiles ici

/** Un faux élément de page : tout ce qu'on lui demande renvoie un autre faux élément */
function fauxElement(): unknown {
  return new Proxy(function () {}, {
    get: (_, cle) => (cle === Symbol.toPrimitive ? () => "" : fauxElement()),
    set: () => true,
    apply: () => fauxElement(),
  });
}

export type Moment = { jour: string; heure: number };

export class AncienMoteur {
  private contexte: vm.Context;
  private scripts = new Map<string, vm.Script>();

  constructor() {
    const rien = () => 0;
    const bac: Record<string, unknown> = {
      console, setTimeout: rien, clearTimeout: rien, setInterval: rien, addEventListener: rien,
      localStorage: { getItem: () => null, setItem: rien, removeItem: rien },
      document: fauxElement(), navigator: { onLine: false }, location: { hash: "" },
      matchMedia: () => ({ matches: false, addEventListener: rien }),
      CONFIG_SUPABASE: { url: "", cle: "" },
    };
    bac.window = bac;
    bac.self = bac;
    this.contexte = vm.createContext(bac);
    this.lancer(`
      let __instant = 0, __graine = 1;
      { const Vraie = Date;
        globalThis.Date = class extends Vraie {
          constructor(...a) { if (a.length) super(...a); else super(__instant); }
          static now() { return __instant; }
        }; }
      Math.random = () => { __graine = (__graine * 48271) % 2147483647; return __graine / 2147483647; };
    `);
    const html = readFileSync(path.join(RACINE, "index.html"), "utf8");
    const fichiers = [...html.matchAll(/<script src="(js\/[^?"]+)/g)].map((m) => m[1]).filter((f) => !SANS.test(f));
    for (const f of fichiers) vm.runInContext(readFileSync(path.join(RACINE, f), "utf8"), this.contexte, { filename: f });
    // Rien n'est enregistré, rien n'est envoyé ; les rappels demandés sont notés
    this.lancer(`
      var __evenements = [];
      sauver = () => {};
      afficher = () => {};
      notifierEvenement = (cle, titre, texte, lien) => { __evenements.push({ cle, titre, texte, lien }); };
    `);
  }

  private lancer(code: string): unknown {
    let script = this.scripts.get(code);
    if (!script) this.scripts.set(code, (script = new vm.Script(code)));
    return script.runInContext(this.contexte);
  }

  /** Calcule une expression de l'ancien code sur une copie de ces données. args est lisible sous le nom « args ». */
  calculer(etat: unknown, moment: Moment, expression: string, args: unknown = null, graine = 1): unknown {
    const [a, m, j] = moment.jour.split("-").map(Number);
    Object.assign(this.contexte, {
      __etat: JSON.stringify(etat ?? {}), __args: JSON.stringify(args),
      __quand: new Date(a, m - 1, j, moment.heure, 30).getTime(), __depart: graine,
    });
    this.lancer(`
      __instant = __quand; __graine = __depart; __evenements = [];
      etat = Object.assign(etatVide(), JSON.parse(__etat));
      var args = JSON.parse(__args);
      memoAdaptation = { cle: null, valeur: null };
      cacheExclusions = { cle: null, valeur: null };
    `);
    return this.lancer(`(${expression})`);
  }
}

/** Le même hasard que celui donné à l'ancien moteur */
export function hasardFixe(graine: number): () => number {
  let g = graine;
  return () => {
    g = (g * 48271) % 2147483647;
    return g / 2147483647;
  };
}

/** Un texte identique pour deux résultats identiques. Les champs « undefined » sont ignorés. */
export function enTexte(x: unknown): string {
  if (typeof x === "number") return Object.is(x, -0) ? "-0" : String(x);
  if (x === null || typeof x !== "object") return typeof x === "string" ? JSON.stringify(x) : String(x);
  const genre = Object.prototype.toString.call(x);
  if (genre === "[object Set]") return `Set[${[...(x as Set<unknown>)].map(enTexte).join(",")}]`;
  if (genre === "[object Map]") return `Map[${[...(x as Map<unknown, unknown>)].map(enTexte).join(",")}]`;
  if (Array.isArray(x)) return `[${x.map(enTexte).join(",")}]`;
  return `{${Object.entries(x).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([c, v]) => `${c}:${enTexte(v)}`).join(",")}}`;
}

/** Échoue en montrant le premier endroit où les deux résultats diffèrent */
export function memeResultat(quoi: string, ancien: unknown, nouveau: unknown): void {
  const a = enTexte(ancien);
  const b = enTexte(nouveau);
  if (a === b) return;
  let i = 0;
  while (a[i] === b[i]) i += 1;
  const extrait = (t: string) => t.slice(Math.max(0, i - 120), i + 120);
  throw new Error(`${quoi} : résultats différents\n  ancien  : …${extrait(a)}\n  nouveau : …${extrait(b)}`);
}
