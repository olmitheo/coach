import { describe, expect, it } from "vitest";
import { ALIMENTS_LISTE } from "@/lib/aliments/catalogue";
import { alimentDepuisProduit, erreurAliment, erreurProduit, produitDepuisAliment, remarquesValeurs, unitePortion, type Produit } from "@/lib/aliments/produit";
import { avecRecent, quantiteRapide } from "@/lib/aliments/recents";
import { SPORT_VIDE } from "@/lib/sport/ranger-sport";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { formeAlimentPerso } from "@/lib/formes/aliments";
import { formeModification, type Modification } from "@/lib/formes/modifications";
import { appliquer, estDedans, nombreAEnvoyer } from "@/lib/horsligne/appliquer";
import type { Entree } from "@/lib/horsligne/base";
import { completerMenus } from "@/lib/menus/base";
import { AncienMoteur, memeResultat } from "./ancien-moteur";
import { ALIMENTS_INVENTES } from "./profils-inventes";

const ancien = new AncienMoteur();
const MOMENT = { jour: "2026-12-28", heure: 9 };
const base: Produit = { nom: "Granola", marque: "", type: "aliment", kcal: 450, p: 10, g: 60, l: 18, portion: null, origine: "etiquette" };

describe("mêmes résultats que l'ancienne appli", () => {
  it("les contrôles des valeurs", () => {
    const nombres = [null, -1, 0, 4, 33.4, 60, 101];
    for (const kcal of [null, -5, 0, 40, 380, 900, 901])
      for (const p of nombres) for (const g of nombres) for (const l of nombres) {
        const v = { nom: "x", kcal, p, g, l, depuisKj: g === 4 };
        memeResultat(JSON.stringify(v), ancien.calculer({}, MOMENT, "[erreurAliment(args), remarquesValeurs(args, 'boisson'), remarquesValeurs(args)]", v),
          [erreurAliment(v), remarquesValeurs(v, "boisson"), remarquesValeurs(v)]);
      }
  });

  it("la portion écrite sur le paquet", () => {
    const textes = ["1 barre (40 g)", "1 portion (30 g)", "30 g", "", "2 biscuits", "1 petit pot de 100 g", "1 noix", "1 tranche = 25g", "1 g"];
    memeResultat("portions", ancien.calculer({}, MOMENT, "args.map((t) => unitePortion(40, t))", textes), textes.map((t) => unitePortion(40, t)));
  });

  it("l'ajout en un geste, avec ou sans quantité déjà utilisée", () => {
    const poidsUnites = { "c22000|oeuf": 60 };
    const aliments = [...ALIMENTS_LISTE, ...ALIMENTS_INVENTES];
    for (const dernier of [null, { unite: "g", nombre: 250 }, { unite: "verre", nombre: 2 }, { unite: "disparue", nombre: 3 }]) {
      const recents = dernier ? aliments.map((a) => ({ alimentId: a.id, ...dernier })) : [];
      const attendu = ancien.calculer({ aliments: ALIMENTS_INVENTES, poidsUnites, recents }, MOMENT, `args.map((id) => { const q = quantiteRapide(trouverAliment(id));
        return q && [q.g, q.texte, q.portion ? q.texte : null, q.unite, q.nombre]; })`, aliments.map((a) => a.id)) as unknown[];
      aliments.forEach((a, i) => {
        // Voulu : une unité disparue repart d'une unité, comme l'ancienne appli
        const q = quantiteRapide(a, recents, poidsUnites);
        memeResultat(`${a.nom} ${JSON.stringify(dernier)}`, attendu[i], q && [q.grammes, q.texte, q.portion, q.unite, q.nombre]);
      });
    }
  });
});

describe("un aliment créé", () => {
  it("accepté par le contrôle d'enregistrement, et relu pareil dans le formulaire", () => {
    for (const p of [base, { ...base, marque: "Bio", portion: 40 }, { ...base, type: "boisson" as const, portion: 330 }, { ...base, type: "complement" as const, portion: 30 }]) {
      const a = alimentDepuisProduit(p, "u1");
      expect(formeAlimentPerso.safeParse(a).success).toBe(true);
      expect(produitDepuisAliment(a)).toMatchObject({ type: p.type, portion: p.portion, kcal: 450 });
    }
  });
  it("nom avec la marque, sans la répéter", () => {
    expect(alimentDepuisProduit({ ...base, marque: "Bio" }, "u1").nom).toBe("Granola (Bio)");
    expect(alimentDepuisProduit({ ...base, nom: "Granola BIO", marque: "Bio" }, "u1").nom).toBe("Granola BIO");
  });
  it("boisson : la canette d'abord, sans doublon ; alcool fort : le shot", () => {
    const cola = alimentDepuisProduit({ ...base, type: "boisson", kcal: 42, p: 0, g: 10.6, l: 0, portion: 330 }, "u1");
    expect([cola.boisson, cola.unites?.map((u) => u.un)]).toEqual([1, ["canette", "verre", "demi", "pinte", "verre de vin", "tasse", "shot"].filter((u) => cola.unites?.some((x) => x.un === u))]);
    expect(cola.unites?.filter((u) => u.g === 330)).toHaveLength(1);
    expect(alimentDepuisProduit({ ...base, type: "boisson", kcal: 230, p: 0, g: 0, l: 0 }, "u1").unites?.[0].cle).toBe("shot");
  });
  it("complément : une dose, ou une barre ; la dose est obligatoire", () => {
    const c: Produit = { ...base, type: "complement", nom: "Whey", portion: 30 };
    expect(alimentDepuisProduit(c, "u1").unites).toEqual([{ cle: "portion", un: "dose", plusieurs: "doses", g: 30 }]);
    expect(alimentDepuisProduit({ ...c, sorte: "barre", nom: "Grany" }, "u1").unites?.[0].un).toBe("barre");
    expect(erreurProduit({ ...c, portion: null })).toMatch(/dose/);
    expect(erreurProduit({ ...base, portion: 0 })).toMatch(/entre 1 et 2000/);
  });
  it("corriger garde le numéro et le nom de la portion, et change le type proprement", () => {
    const avant = alimentDepuisProduit({ ...base, portion: 40, portionTexte: "1 biscuit (40 g)" }, "u1");
    const apres = alimentDepuisProduit({ ...produitDepuisAliment(avant), portion: 50 }, "u1", avant);
    expect(apres.unites).toEqual([{ cle: "portion", un: "biscuit", plusieurs: "biscuits", g: 50 }]);
    expect(alimentDepuisProduit({ ...produitDepuisAliment(avant), type: "aliment", portion: null }, "u1", { ...avant, boisson: 1, type: "complement" }))
      .toMatchObject({ boisson: undefined, type: undefined, unites: undefined });
  });
  it("récents : douze au plus, sans doublon", () => {
    const liste = Array.from({ length: 12 }, (_, i) => ({ alimentId: `a${i}` }));
    expect(avecRecent(liste, { alimentId: "a5", unite: "g", nombre: 3 }).map((r) => r.alimentId)).toEqual(["a5", "a0", "a1", "a2", "a3", "a4", "a6", "a7", "a8", "a9", "a10", "a11"]);
    expect(avecRecent(liste, { alimentId: "z" })).toHaveLength(12);
  });
});

describe("sans réseau : affiché avant l'envoi, reconnu ensuite", () => {
  const vide: DonneesProfil = {
    compte: "c", lueLe: "2026-12-28T10:00:00.000Z", profil: null, pesees: [], flamme: null, bilanVu: null, derniereProposition: null, garde: {}, whoop: [], whoopEtat: null, depart: null, perso: [], journal: {}, journalDepuis: "2026-10-29",
    creatine: { suivie: false, jours: [] }, poidsUnites: {}, recents: [], plats: [], favoris: ["vieux"], menus: completerMenus(), menusLe: {}, sport: SPORT_VIDE,
  };
  const commun = { id: "11111111-1111-4111-8111-111111111111", quand: "2026-12-28T11:00:00.000Z" };
  const file = (...m: Modification[]): Entree[] => m.map((modification, i) => ({ numero: i + 1, compte: "c", modification, etat: "attente" }));
  const aliment = JSON.parse(JSON.stringify(alimentDepuisProduit({ ...base, portion: 40 }, "u1")));
  const plat: Modification = { ...commun, table: "plats", action: "poser", cle: "p1", valeur: { ordre: 0, nom: "Midi", lignes: [{ alimentId: "u1", mange: 40 }] } };
  const modifs: Modification[] = [
    plat,
    { ...commun, table: "favoris", action: "poser", cle: "u1", valeur: { ordre: 0 } },
    { ...commun, table: "aliments_perso", action: "poser", cle: "u1", valeur: aliment },
    { ...commun, table: "profils", action: "poser", cle: "recents", valeur: [{ alimentId: "u1", unite: "g", nombre: 40 }] },
    { ...commun, table: "profils", action: "poser", cle: "poidsUnites", valeur: { "u1|portion": 45 } },
    { ...commun, table: "creatine_jours", action: "poser", cle: "2026-12-28", valeur: { prise: true } },
  ];

  it("chaque changement se voit ; les récents ne sont pas comptés", () => {
    modifs.forEach((m) => expect(formeModification.safeParse(m).success).toBe(true));
    const d = appliquer(vide, file(...modifs));
    expect(d).toMatchObject({ favoris: ["u1", "vieux"], perso: [aliment], poidsUnites: { "u1|portion": 45 }, creatine: { jours: ["2026-12-28"] } });
    expect(d.plats).toEqual([{ id: "p1", nom: "Midi", lignes: [{ alimentId: "u1", mange: 40 }] }]);
    expect(nombreAEnvoyer(file(...modifs), "c")).toBe(5);
    for (const m of modifs) expect([estDedans(vide, m), estDedans(d, m)]).toEqual([false, true]);
  });

  it("reconnu même si le compte range autrement ; un autre contenu n'est pas pris pour le nôtre", () => {
    const compte = { ...vide, favoris: ["vieux", "u1"], plats: [{ id: "p0", nom: "Autre", lignes: [] }, { lignes: [{ mange: 40, alimentId: "u1" }], nom: "Midi", id: "p1" }] };
    expect(estDedans(compte, modifs[1])).toBe(true);
    expect(estDedans(compte, plat)).toBe(true);
    expect(estDedans({ ...compte, plats: [{ id: "p1", nom: "Changé ailleurs", lignes: [] }] }, plat)).toBe(false);
  });

  it("bilan ouvert, objectif remis à plus tard : notés tout de suite", () => {
    const vu: Modification = { ...commun, table: "profils", action: "poser", cle: "bilanVu", valeur: "2026-12-27" };
    expect(formeModification.safeParse(vu).success).toBe(true);
    const d = appliquer(vide, file(vu));
    expect([d.bilanVu, nombreAEnvoyer(file(vu), "c"), estDedans(vide, vu), estDedans(d, vu)]).toEqual(["2026-12-27", 0, false, true]);
    const plusTard: Modification = { ...commun, table: "profils", action: "poser", cle: "derniereProposition", valeur: "2026-12-28" };
    expect(formeModification.safeParse(plusTard).success).toBe(true);
    expect([appliquer(vide, file(plusTard)).derniereProposition, estDedans(vide, plusTard)]).toEqual(["2026-12-28", false]);
  });

  it("supprimer", () => {
    const d = appliquer(vide, file(...modifs, { ...commun, table: "plats", action: "supprimer", cle: "p1" }, { ...commun, table: "favoris", action: "supprimer", cle: "vieux" }));
    expect([d.plats, d.favoris]).toEqual([[], ["u1"]]);
  });
});
