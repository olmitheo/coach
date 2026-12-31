import "server-only";

import { cache } from "react";
import { z } from "zod";
import { ajouterJours, cleDepuisDate } from "@/lib/calculs/dates";
import { rangerJournal } from "@/lib/calculs/journal";
import { rangerMenus } from "@/lib/calculs/ranger-menus";
import { migrerProfil, type AncienProfil } from "@/lib/calculs/migration";
import { grammes, id, instant, jour, kilos, lire, texte } from "@/lib/formes/commun";
import { formeAlimentPerso, formeLignesPlat, formeRecents } from "@/lib/formes/aliments";
import { facteur, formeJourMenu, formeStyleMenus } from "@/lib/formes/menus";
import { formeLignesRepas } from "@/lib/formes/repas";
import { formeProfil } from "@/lib/formes/profil";
import { formeDonneesWhoop, formeReferenceCourse, formeReferenceMuscu, formeSeance, formeSeanceEnCours, formeSemaineSport } from "@/lib/formes/sport";
import { formeFlamme } from "@/lib/formes/suivi";
import { exigerUtilisateur } from "@/lib/session";
import { ID_WHOOP } from "@/lib/sport/importer-whoop";
import { CLE_COURSE, rangerSeances, rangerSemaines, type SportCompte } from "@/lib/sport/ranger-sport";
import { creerClient } from "@/lib/supabase/server";
import type { Aliment, EtatWhoop, Flamme, JournalNote, LigneWhoop, Menus, Pesee, Plat, Profil, Recent } from "@/lib/types";

/** Tout ce dont les écrans Installation et Profil ont besoin. Aucune date du jour ici : c'est le téléphone qui la connaît. */
export type DonneesProfil = {
  compte: string;
  /** L'heure du serveur juste avant la lecture : tout ce qui a été enregistré avant est dedans */
  lueLe: string;
  profil: Profil | null;
  pesees: Pesee[];
  flamme: Flamme | null;
  /** Le dernier dimanche où le bilan a été ouvert */
  bilanVu: string | null;
  /** Le jour de la dernière réponse à « Nouvel objectif proposé » */
  derniereProposition: string | null;
  /** Ce que « Recommencer l'installation » a gardé (allergies, réglages) */
  garde: Partial<Profil>;
  /** Les données Whoop récentes : journées, récupérations, nuits et séances */
  whoop: LigneWhoop[];
  /** null : pas de Whoop relié */
  whoopEtat: EtatWhoop | null;
  /** « Repartir de zéro » : le jour choisi et l'heure exacte. null : jamais fait. */
  depart: { date: string; le: string | null } | null;
  /** Les aliments créés par l'utilisateur : leurs noms sont compris dans les refus */
  perso: Aliment[];
  /** Les repas depuis journalDepuis. Avant : avec Internet, voir actions/repas.ts */
  journal: JournalNote;
  journalDepuis: string;
  creatine: { suivie: boolean; jours: string[] };
  /** Les poids d'unités corrigés par l'utilisateur (« c22000|oeuf » → 60) */
  poidsUnites: Record<string, number>;
  /** Du plus récent au plus ancien */
  recents: Recent[];
  plats: Plat[];
  favoris: string[];
  /** La semaine d'avant et les jours prévus, les avis, le placard, les courses cochées */
  menus: Menus;
  /** L'heure de la dernière version de chaque jour de menu */
  menusLe: Record<string, string>;
  /** Les séances notées, les semaines prévues, les tournois et les références */
  sport: SportCompte;
};

const formePesees = z.array(z.object({ date: jour, kg: kilos }));
const formeLigneWhoop = z.object({ type: z.enum(["cycle", "recuperation", "sommeil", "seance"]), whoop_id: z.string(), jour, donnees: formeDonneesWhoop });
const formeEtatWhoop = z.object({ connecteLe: instant, derniereSynchro: instant.nullable(), aRenouveler: z.boolean() });
const formeJoursMenus = z.array(z.object({ jour, donnees: formeJourMenu, modifie_le: instant }));
const formeRecettesMenus = z.array(z.object({ recette: id, avis: z.number().nullable(), mange_le: jour.nullable() }));
const formeAlimentsMenus = z.array(z.object({ aliment_id: id, maison: z.boolean().nullable(), facteur: facteur.nullable(), facteur_jour: jour.nullable() }));
const formeCourses = z.array(z.object({ lundi: jour, aliment_id: id, grammes: z.number() }));
const formeSemaines = z.array(z.object({ lundi: jour, donnees: formeSemaineSport, modifie_le: instant }));
const reference = <C extends z.ZodType<string>, V extends z.ZodType>(cle: C, valeur: V) =>
  z.object({ cle, saisie: valeur.nullable(), saisie_le: instant.nullable(), seance: valeur.nullable(), seance_le: instant.nullable() });
const formeReferences = z.array(z.union([reference(z.literal(CLE_COURSE), formeReferenceCourse), reference(id.refine((x) => x !== CLE_COURSE), formeReferenceMuscu)]));
const formeEnCours = z.object({ id, le: instant, donnees: formeSeanceEnCours });
const JOURS_DE_REPAS = 60;
const JOURS_WHOOP = 45;
const JOURS_DE_MENUS = 15; // la semaine d'avant, plus de la marge pour le fuseau
const PAR_PAGE = 1000;
const PESEES_MAX = PAR_PAGE; // la limite d'une réponse de Supabase : les plus récentes d'abord

/** Une donnée illisible arrête la page : la prendre pour un compte vide ferait refaire l'installation par-dessus. */
function exiger<T>(quoi: string, forme: z.ZodType<T>, donnees: unknown): T {
  const lecture = lire(forme, donnees);
  if (lecture.ok) return lecture.donnees;
  throw new Error(`${quoi} illisible : ${lecture.erreurs.slice(0, 10).join(", ")}`);
}

/** Des chiffres venus de Whoop, pas saisis ici : une ligne illisible est laissée de côté, elle ne bloque pas l'appli */
export function lignesWhoop(lignes: unknown[]): LigneWhoop[] {
  const lues = lignes.map((l) => lire(formeLigneWhoop, l));
  const erreurs = lues.flatMap((l) => (l.ok ? [] : l.erreurs));
  if (erreurs.length) console.error("Lignes Whoop illisibles :", erreurs.slice(0, 10).join(", "));
  return lues.flatMap((l) => (l.ok ? [l.donnees] : []));
}

type Client = Awaited<ReturnType<typeof creerClient>>;

/** Les repas récents et ceux déjà prévus, du plus récent au plus ancien */
async function lireRepas(supabase: Client, depuis: string) {
  const page = (n: number) =>
    supabase.from("lignes_repas").select("id, jour, repas, ordre, aliment_id, mange, prevu, portion").gte("jour", depuis)
      .order("jour", { ascending: false }).order("id").range(n * PAR_PAGE, (n + 1) * PAR_PAGE - 1);
  const pages = await Promise.all([page(0), page(1)]);
  const erreur = pages.find((p) => p.error)?.error ?? null;
  const lignes = pages.flatMap((p) => p.data ?? []);
  if (lignes.length < 2 * PAR_PAGE) return { erreur, lignes, depuis };
  // Énormément de lignes : le dernier jour lu est peut-être coupé, on s'arrête juste avant
  const coupe = lignes[lignes.length - 1].jour;
  return { erreur, lignes: lignes.filter((l) => l.jour > coupe), depuis: ajouterJours(coupe, 1) };
}

/** Toutes les séances notées : une seule oubliée changerait les charges conseillées */
async function lireSeances(supabase: Client) {
  const lignes: { donnees: unknown; modifie_le: string }[] = [];
  for (;;) {
    const page = await supabase.from("seances_sport").select("donnees, modifie_le").order("jour").order("id").range(lignes.length, lignes.length + PAR_PAGE - 1);
    if (page.error) return { erreur: page.error, lignes };
    lignes.push(...page.data);
    if (page.data.length < PAR_PAGE) return { erreur: null, lignes };
  }
}

export const lireProfil = cache(async (): Promise<DonneesProfil> => {
  const { id: compte } = await exigerUtilisateur();
  const supabase = await creerClient();
  const lueLe = new Date().toISOString();
  const debutWhoop = ajouterJours(cleDepuisDate(new Date()), -JOURS_WHOOP);
  const debutRepas = ajouterJours(cleDepuisDate(new Date()), -JOURS_DE_REPAS);
  const debutMenus = ajouterJours(cleDepuisDate(new Date()), -JOURS_DE_MENUS);
  const [bloc, pesees, whoop, perso, repas, creatine, plats, favoris, joursMenus, recettes, aliments, courses, seances, semaines, references, enCours, etatWhoop, annulees] = await Promise.all([
    supabase.from("profils").select("donnees, recommence_le").maybeSingle(),
    supabase.from("pesees").select("date:jour, kg").order("jour", { ascending: false }).limit(PESEES_MAX),
    supabase.from("whoop_donnees").select("type, whoop_id, jour, donnees").gte("jour", debutWhoop).order("jour", { ascending: false }).order("whoop_id").limit(PAR_PAGE),
    supabase.from("aliments_perso").select("donnees").order("modifie_le", { ascending: false }).limit(PAR_PAGE),
    lireRepas(supabase, debutRepas),
    supabase.from("creatine_jours").select("jour").eq("prise", true).gte("jour", debutRepas).order("jour").limit(PAR_PAGE),
    // Un nouveau a toujours l'ordre 0 : le dernier ajouté passe devant, sans renuméroter les autres
    supabase.from("plats").select("id, nom, lignes").order("ordre").order("modifie_le", { ascending: false }).limit(PAR_PAGE),
    supabase.from("favoris").select("aliment_id").order("ordre").order("modifie_le", { ascending: false }).limit(PAR_PAGE),
    supabase.from("menus_jours").select("jour, donnees, modifie_le").gte("jour", debutMenus).order("jour").limit(PAR_PAGE),
    supabase.from("menus_recettes").select("recette, avis, mange_le").order("recette").limit(PAR_PAGE),
    supabase.from("menus_aliments").select("aliment_id, maison, facteur, facteur_jour").order("aliment_id").limit(PAR_PAGE),
    supabase.from("courses").select("lundi, aliment_id, grammes").gte("lundi", debutMenus).order("lundi").order("aliment_id").limit(PAR_PAGE),
    lireSeances(supabase),
    supabase.from("semaines_sport").select("lundi, donnees, modifie_le").order("lundi", { ascending: false }).limit(PAR_PAGE),
    supabase.from("references_sport").select("cle, saisie, saisie_le, seance, seance_le").order("cle").limit(PAR_PAGE),
    supabase.from("seance_en_cours").select("id:seance_id, le:modifie_le, donnees").maybeSingle(),
    supabase.from("whoop_connexions").select("connecteLe:connecte_le, derniereSynchro:derniere_synchro, aRenouveler:a_renouveler").maybeSingle(),
    supabase.from("suppressions").select("cle, quand").eq("nom_table", "seances_sport").like("cle", `${ID_WHOOP}%`).order("quand", { ascending: false }).limit(PAR_PAGE),
  ]);
  const panne = bloc.error ?? pesees.error ?? whoop.error ?? perso.error ?? repas.erreur ?? creatine.error ?? plats.error ?? favoris.error
    ?? joursMenus.error ?? recettes.error ?? aliments.error ?? courses.error
    ?? seances.erreur ?? semaines.error ?? references.error ?? enCours.error ?? etatWhoop.error ?? annulees.error;
  if (panne) throw new Error(`Lecture du compte impossible (${panne.code})`);

  const donnees = exiger("Bloc du profil", z.record(z.string(), z.unknown()), bloc.data?.donnees ?? {});
  const depart = exiger("Départ", z.looseObject({ date: jour.optional(), garde: z.record(z.string(), z.unknown()).optional() }).nullish(), donnees.depart);
  const connexion = exiger("Connexion Whoop", formeEtatWhoop.nullable(), etatWhoop.data);
  const jours = exiger("Menus", formeJoursMenus, joursMenus.data);
  return {
    compte,
    lueLe,
    profil: donnees.profil ? exiger("Profil", formeProfil, migrerProfil(donnees.profil as AncienProfil)) : null,
    pesees: exiger("Pesées", formePesees, pesees.data).reverse(),
    flamme: exiger("Flamme", formeFlamme.nullish(), donnees.flamme) ?? null,
    bilanVu: exiger("Bilan vu", jour.nullish(), donnees.bilanVu) ?? null,
    derniereProposition: exiger("Dernière proposition", jour.nullish(), donnees.derniereProposition) ?? null,
    garde: exiger("Réglages gardés", formeProfil.partial(), depart?.garde ?? {}),
    whoop: lignesWhoop(whoop.data ?? []),
    // Celles effacées par une déconnexion peuvent revenir si Whoop est relié à nouveau
    whoopEtat: connexion && {
      ...connexion,
      annulees: (annulees.data ?? []).filter((a) => Date.parse(a.quand) > Date.parse(connexion.connecteLe)).map((a) => a.cle.slice(ID_WHOOP.length)),
    },
    depart: depart?.date ? { date: depart.date, le: bloc.data?.recommence_le ?? null } : null,
    perso: exiger("Aliments perso", z.array(z.object({ donnees: formeAlimentPerso })), perso.data).map((l) => l.donnees),
    journal: rangerJournal(exiger("Repas", formeLignesRepas, repas.lignes)),
    journalDepuis: repas.depuis,
    creatine: {
      suivie: exiger("Créatine", z.looseObject({ suivie: z.boolean().optional() }).nullish(), donnees.creatine)?.suivie ?? false,
      jours: exiger("Jours de créatine", z.array(z.object({ jour })), creatine.data).map((l) => l.jour),
    },
    poidsUnites: exiger("Poids des unités", z.record(texte(160), grammes).nullish(), donnees.poidsUnites) ?? {},
    recents: exiger("Aliments récents", formeRecents.nullish(), donnees.recents) ?? [],
    plats: exiger("Plats", z.array(z.object({ id, nom: texte(200), lignes: formeLignesPlat })), plats.data),
    favoris: exiger("Favoris", z.array(z.object({ aliment_id: id })), favoris.data).map((f) => f.aliment_id),
    menus: rangerMenus({
      mode: exiger("Style des menus", formeStyleMenus.nullish(), donnees.styleMenus),
      coursesVues: exiger("Courses vues", jour.nullish(), donnees.coursesVues),
      jours,
      recettes: exiger("Avis sur les recettes", formeRecettesMenus, recettes.data),
      aliments: exiger("Aliments des menus", formeAlimentsMenus, aliments.data),
      courses: exiger("Courses", formeCourses, courses.data),
    }),
    menusLe: Object.fromEntries(jours.map((j) => [j.jour, j.modifie_le])),
    sport: {
      seances: rangerSeances(exiger("Séances", z.array(z.object({ donnees: formeSeance })), seances.lignes).map((l) => l.donnees)),
      tournois: exiger("Tournois", z.array(jour).nullish(), donnees.tournois) ?? [],
      ...rangerSemaines(exiger("Semaines de sport", formeSemaines, semaines.data), cleDepuisDate(new Date())),
      seancesLe: Object.fromEntries(exiger("Dates des séances", z.array(z.object({ donnees: z.looseObject({ id, date: jour }), modifie_le: instant })), seances.lignes)
        .filter((l) => l.donnees.date >= debutRepas).map((l) => [l.donnees.id, l.modifie_le])),
      references: exiger("Références", formeReferences, references.data),
      enCours: exiger("Séance en cours", formeEnCours.nullable(), enCours.data),
    },
  };
});
