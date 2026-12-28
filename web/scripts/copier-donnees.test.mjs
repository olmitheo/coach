// Essaie la copie entre deux bases locales et jetables, avec des données inventées.
// Il faut la base locale : npm run db:start, puis npm run test:copie.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { after, before, beforeEach, test } from "node:test";
import pg from "pg";

const SERVEUR = "127.0.0.1:54322";
const SOURCE = "essai_copie_source";
const CIBLE = "essai_copie_cible";
const MODELE = "essai_copie_modele";
const adresse = (base, compte = "postgres") => `postgresql://${compte}:postgres@${SERVEUR}/${base}`;
const DONNEES = readFileSync(new URL("donnees-inventees.sql", import.meta.url), "utf8");
const PERSONNELLES = ["profils", "lignes_repas", "pesees", "plats", "favoris", "aliments_perso", "seances_sport", "semaines_sport", "coach_messages", "whoop_donnees"];
const NON_COPIEES = ["notif_abonnements", "notif_prevues", "whoop_connexions", "whoop_etats", "photos_compteur", "coach_compteur", "notif_cle_cron"];

/** Lance des requêtes dans une base, puis se déconnecte. */
async function dans(base, action, compte) {
  const client = new pg.Client(adresse(base, compte));
  await client.connect();
  try {
    return await action(client);
  } finally {
    await client.end();
  }
}
const valeur = (base, sql) => dans(base, async (c) => (await c.query({ text: sql, rowMode: "array" })).rows[0][0]);
const admin = (sql) => dans("template1", (c) => c.query(sql), "supabase_admin");
const supprimer = (base) => admin(`drop database if exists ${base} with (force)`);
async function creer(base) {
  await supprimer(base);
  await admin(`create database ${base} template ${MODELE} owner postgres`);
}
/** Une copie vide de la base locale. Le Cron et pg_net y restent connectés : on les coupe, ils reviennent seuls. */
async function creerModele() {
  await supprimer(MODELE);
  for (let essai = 1; ; essai++) {
    await admin("select pg_terminate_backend(pid) from pg_stat_activity where datname = 'postgres'");
    try {
      return await admin(`create database ${MODELE} template postgres owner postgres`);
    } catch (erreur) {
      if (erreur.code !== "55006" || essai === 5) throw erreur;
    }
  }
}

function lancer(source = adresse(SOURCE), cible = adresse(CIBLE)) {
  const r = spawnSync(process.execPath, [new URL("copier-donnees.mjs", import.meta.url).pathname], {
    env: { PATH: process.env.PATH, SOURCE_URL: source, CIBLE_URL: cible },
    encoding: "utf8",
    timeout: 30_000,
  });
  const sortie = r.stdout + r.stderr;
  assert.doesNotMatch(sortie, /TEMOIN|exemple\.test|aaaaaaaa|bbbbbbbb|postgres:postgres/, "une donnée est affichée");
  return { code: r.status, sortie };
}
async function verifierCibleVide() {
  for (const t of ["auth.users", "auth.identities", ...PERSONNELLES.map((n) => `public.${n}`)]) {
    assert.equal(await valeur(CIBLE, `select count(*)::int from ${t}`), 0, `${t} devrait être vide`);
  }
}

before(async () => {
  await creerModele();
  // La base locale peut contenir des comptes d'autres essais : on vide le modèle, pas elle
  await dans(MODELE, (c) => c.query("truncate auth.users, public.notif_cle_cron cascade"), "supabase_admin");
  await creer(SOURCE);
  // La source a la forme de l'ancien projet : sans les ajouts de la phase 5
  await dans(SOURCE, (c) => c.query(`
    drop table public.creatine_jours, public.suppressions;
    alter table public.profils drop column parties_le, drop column recommence_le;
    alter table public.favoris drop column modifie_le`));
  await dans(SOURCE, (c) => c.query(DONNEES));
});
beforeEach(() => creer(CIBLE));
after(async () => {
  await supprimer(SOURCE);
  await supprimer(CIBLE);
  await supprimer(MODELE);
});

test("copie tout à l'identique, sauf les tables à recréer", async () => {
  const { code, sortie } = lancer();
  assert.equal(code, 0, sortie);
  // Comparaison écrite autrement que dans le script, pour ne pas partager ses erreurs
  for (const t of ["auth.users", "auth.identities", ...PERSONNELLES.map((n) => `public.${n}`)]) {
    // Les jours de créatine ont changé de place, et la cible a des colonnes en plus : vérifiés plus bas
    const nouvelles = { "public.profils": " - 'parties_le' - 'recommence_le' #- '{donnees,creatine,jours}'", "public.favoris": " - 'modifie_le'" }[t] ?? "";
    const lire = (base) => dans(base, async (c) => (await c.query(`select (to_jsonb(t)${nouvelles})::text as l from ${t} t order by 1`)).rows);
    const [avant, apres] = [await lire(SOURCE), await lire(CIBLE)];
    assert.ok(avant.length >= 2, `${t} : pas assez de données d'essai`);
    assert.deepEqual(apres, avant, t);
  }
  for (const t of NON_COPIEES) assert.equal(await valeur(CIBLE, `select count(*)::int from public.${t}`), 0, t);
  assert.equal(await valeur(CIBLE, "select count(*)::int from public.lignes_repas"), 2468);
  assert.equal(await valeur(CIBLE, "select encrypted_password = extensions.crypt('invente-A-123', encrypted_password) from auth.users where email = 'a@exemple.test'"), true);
  // La créatine : une ligne par jour et par compte, et plus rien dans le profil
  assert.match(sortie, /Créatine : 4 jour/);
  assert.equal(await valeur(CIBLE, "select string_agg(jour::text || prise, ',' order by user_id, jour) from public.creatine_jours"), "2026-02-28true,2026-03-01true,2026-02-28true,2026-03-01true");
  assert.equal(await valeur(CIBLE, "select string_agg(distinct (donnees -> 'creatine')::text, '|') from public.profils"), '{"suivie": true}');
  // La RLS s'applique aux données copiées : B ne voit que les siennes
  await dans(CIBLE, async (c) => {
    await c.query(`begin; set local role authenticated; set local request.jwt.claims to '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","role":"authenticated"}'`);
    const { rows } = await c.query("select count(*)::int as n, count(distinct user_id)::int as comptes from public.lignes_repas");
    assert.deepEqual(rows[0], { n: 1234, comptes: 1 });
  });
});

test("refuse une cible qui n'est pas vide", async () => {
  assert.equal(lancer().code, 0);
  const { code, sortie } = lancer();
  assert.equal(code, 1);
  assert.match(sortie, /n'est pas vide/);
  assert.equal(await valeur(CIBLE, "select count(*)::int from auth.users"), 2);
});

test("refuse toute base hors de cet ordinateur", () => {
  const distante = "postgresql://postgres:x@db.exemple.invalid:5432/postgres";
  for (const [s, c] of [[undefined, distante], [distante, undefined]]) {
    const { code, sortie } = lancer(s, c);
    assert.equal(code, 1);
    assert.match(sortie, /n'est pas sur cet ordinateur/);
  }
  assert.match(lancer(undefined, `${adresse(CIBLE)}?host=db.exemple.invalid`).sortie, /pas contenir d'options/);
});

test("refuse la même base des deux côtés", () => {
  assert.match(lancer(adresse(SOURCE), adresse(SOURCE).replace("127.0.0.1", "localhost")).sortie, /la même base/);
});

test("une erreur à la dernière table annule tout, sans afficher de donnée", async () => {
  await dans(CIBLE, (c) => c.query("alter table public.whoop_donnees add constraint panne check (whoop_id <> 'w1')"));
  const { code, sortie } = lancer();
  assert.equal(code, 1);
  assert.match(sortie, /code 23514, public\.whoop_donnees\.panne/);
  await verifierCibleVide();
});

test("une valeur changée pendant la copie est détectée et tout est annulé", async () => {
  await dans(CIBLE, (c) => c.query(`
    create function public.abimer() returns trigger language plpgsql as $$ begin new.kg := new.kg + 0.01; return new; end $$;
    create trigger abimer before insert on public.pesees for each row execute function public.abimer()`));
  const { code, sortie } = lancer();
  assert.equal(code, 1);
  assert.match(sortie, /public\.pesees est différente/);
  await verifierCibleVide();
});

test("refuse une table inconnue ou une colonne remplie absente de la cible", async () => {
  await dans(CIBLE, (c) => c.query("alter table public.plats drop column nom"));
  assert.match(lancer().sortie, /colonne public\.plats\.nom est différente/);
  await verifierCibleVide();
  await dans(SOURCE, (c) => c.query("create table public.nouvelle (id int)"));
  try {
    assert.match(lancer().sortie, /Table inconnue dans la source : public\.nouvelle/);
  } finally {
    await dans(SOURCE, (c) => c.query("drop table public.nouvelle"));
  }
});
