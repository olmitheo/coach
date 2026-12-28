// Copie les comptes et les données d'une base Coach vers une autre, déjà migrée et vide.
//
//   SOURCE_URL=postgresql://… CIBLE_URL=postgresql://… npm run copier-donnees
//
// - Les deux bases doivent être sur cet ordinateur : ce verrou ne sera levé qu'en phase 8.
// - La source est ouverte en lecture seule.
// - Tout ou rien : la moindre différence annule toute la copie.
// - Aucune donnée affichée : seulement des noms de tables et des nombres de lignes.
import pg from "pg";

// L'ordre compte : les comptes d'abord, car tout le reste en dépend.
const A_COPIER = [
  "auth.users",
  "auth.identities",
  "public.profils",
  "public.lignes_repas",
  "public.pesees",
  "public.plats",
  "public.favoris",
  "public.aliments_perso",
  "public.seances_sport",
  "public.semaines_sport",
  "public.coach_messages",
  "public.whoop_donnees",
];

// Recréés par la nouvelle appli : abonnements, rappels, jetons Whoop, compteurs, clé du Cron.
const NON_COPIEES = [
  "public.notif_abonnements",
  "public.notif_prevues",
  "public.whoop_connexions",
  "public.whoop_etats",
  "public.photos_compteur",
  "public.coach_compteur",
  "public.notif_cle_cron",
];

const TAILLE_LOT = 500;
const LOCAUX = ["localhost", "127.0.0.1", "[::1]"];

/** Une erreur écrite par nous, donc sans donnée : on peut l'afficher en entier. */
class Refus extends Error {}

const nom = (texte) => pg.escapeIdentifier(texte);
const nomTable = (table) => table.split(".").map(nom).join(".");

function lireAdresse(variable) {
  const texte = process.env[variable];
  if (!texte) throw new Refus(`Il manque ${variable}.`);
  let url;
  try {
    url = new URL(texte);
  } catch {
    throw new Refus(`${variable} n'est pas une adresse valide.`);
  }
  if (!["postgres:", "postgresql:"].includes(url.protocol)) {
    throw new Refus(`${variable} doit commencer par postgresql://.`);
  }
  // « ?host=… » pourrait désigner un autre serveur que celui qu'on vient de contrôler
  if (url.search || url.hash) throw new Refus(`${variable} ne doit pas contenir d'options.`);
  if (!LOCAUX.includes(url.hostname)) {
    throw new Refus(`${variable} n'est pas sur cet ordinateur : copie refusée.`);
  }
  const base = decodeURIComponent(url.pathname.slice(1));
  if (!base) throw new Refus(`${variable} doit nommer une base.`);
  return {
    host: url.hostname.replace(/[[\]]/g, ""),
    port: Number(url.port || 5432),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: base,
    ssl: false,
  };
}

async function tablesPubliques(client) {
  const { rows } = await client.query(
    `select 'public.' || c.relname as t from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')`,
  );
  return rows.map((r) => r.t);
}

/** Les colonnes d'une table et leur type. Les colonnes calculées par la base sont à part. */
async function lireColonnes(client, table) {
  const { rows } = await client.query(
    `select attname as nom, format_type(atttypid, atttypmod) as type, attgenerated <> '' as calculee
     from pg_attribute where attrelid = to_regclass($1) and attnum > 0 and not attisdropped
     order by attnum`,
    [nomTable(table)],
  );
  if (rows.length === 0) throw new Refus(`La table ${table} n'existe pas partout.`);
  return new Map(rows.map((r) => [r.nom, r]));
}

async function compter(client, table) {
  const { rows } = await client.query(`select count(*)::int as n from ${nomTable(table)}`);
  return rows[0].n;
}

async function colonnesACopier(source, cible, table) {
  const [avant, apres] = [await lireColonnes(source, table), await lireColonnes(cible, table)];
  const communes = [];
  for (const colonne of avant.values()) {
    if (colonne.calculee) continue;
    const autre = apres.get(colonne.nom);
    if (autre && !autre.calculee && autre.type === colonne.type) {
      communes.push(colonne);
      continue;
    }
    // Une colonne absente de la cible n'est acceptée que si elle est vide
    const { rows } = await source.query(
      `select exists (select from ${nomTable(table)} where ${nom(colonne.nom)} is not null) as remplie`,
    );
    if (rows[0].remplie) {
      throw new Refus(`La colonne ${table}.${colonne.nom} est différente dans la cible.`);
    }
  }
  return communes;
}

async function copierTable(source, cible, table, colonnes) {
  // Tout passe en texte : ni les nombres ni les microsecondes ne sont arrondis par JavaScript
  await source.query(
    `declare lecture no scroll cursor for
     select ${colonnes.map((c) => `${nom(c.nom)}::text`).join(", ")} from ${nomTable(table)}`,
  );
  const insertion = `insert into ${nomTable(table)} (${colonnes.map((c) => nom(c.nom)).join(", ")})
    select ${colonnes.map((c, i) => `c${i}::${c.type}`).join(", ")}
    from unnest(${colonnes.map((_, i) => `$${i + 1}::text[]`).join(", ")})
      as lot (${colonnes.map((_, i) => `c${i}`).join(", ")})`;
  for (;;) {
    const { rows } = await source.query({ text: `fetch ${TAILLE_LOT} from lecture`, rowMode: "array" });
    if (rows.length === 0) break;
    await cible.query(insertion, colonnes.map((_, i) => rows.map((ligne) => ligne[i])));
  }
  await source.query("close lecture");
}

/** Le nombre de lignes et une empreinte de tout le contenu, calculés par la base elle-même. */
async function empreinte(client, table, colonnes) {
  const { rows } = await client.query(
    `select count(*)::int as n, md5(coalesce(string_agg(h, '' order by h collate "C"), '')) as h
     from (select md5(jsonb_build_array(${colonnes.map((c) => `${nom(c.nom)}::text`).join(", ")})::text) as h
           from ${nomTable(table)}) as lignes`,
  );
  return rows[0];
}

/**
 * L'ancienne appli gardait les jours de créatine dans le profil ; la nouvelle a une ligne par jour.
 * Fait après la comparaison, et vérifié à part : aucun jour ne doit manquer.
 */
async function rangerCreatine(cible) {
  const { rows } = await cible.query(
    `select count(*)::int as n from (
       select distinct user_id, jour from public.profils,
         jsonb_array_elements_text(case when jsonb_typeof(donnees #> '{creatine,jours}') = 'array'
           then donnees #> '{creatine,jours}' else '[]' end) as jour) as jours`,
  );
  await cible.query(
    `insert into public.creatine_jours (user_id, jour, prise)
     select distinct user_id, jour::date, true from public.profils,
       jsonb_array_elements_text(case when jsonb_typeof(donnees #> '{creatine,jours}') = 'array'
         then donnees #> '{creatine,jours}' else '[]' end) as jour`,
  );
  const n = await compter(cible, "public.creatine_jours");
  if (n !== rows[0].n) throw new Refus("Des jours de créatine manquent après le rangement.");
  await cible.query("update public.profils set donnees = donnees #- '{creatine,jours}' where donnees #> '{creatine,jours}' is not null");
  return n;
}

async function copier(source, cible) {
  for (const client of [source, cible]) {
    await client.query("set datestyle to 'ISO, YMD'; set timezone to 'UTC'; set intervalstyle to 'postgres'");
  }
  await source.query("begin transaction isolation level repeatable read, read only");
  await cible.query("begin");

  // Une table inconnue serait oubliée en silence : on préfère s'arrêter
  const connues = new Set([...A_COPIER, ...NON_COPIEES]);
  const inconnue = (await tablesPubliques(source)).find((t) => !connues.has(t));
  if (inconnue) throw new Refus(`Table inconnue dans la source : ${inconnue}.`);

  for (const table of new Set(["auth.users", "auth.identities", ...(await tablesPubliques(cible))])) {
    if ((await compter(cible, table)) > 0) {
      throw new Refus(`La cible n'est pas vide (${table}) : copie refusée.`);
    }
  }

  const bilan = [];
  for (const table of A_COPIER) {
    const colonnes = await colonnesACopier(source, cible, table);
    await copierTable(source, cible, table, colonnes);
    bilan.push({ table, colonnes });
  }
  // On compare à la fin, quand plus rien ne peut changer
  for (const ligne of bilan) {
    const avant = await empreinte(source, ligne.table, ligne.colonnes);
    const apres = await empreinte(cible, ligne.table, ligne.colonnes);
    if (avant.n !== apres.n || avant.h !== apres.h) {
      throw new Refus(`${ligne.table} est différente après la copie.`);
    }
    ligne.n = avant.n;
  }
  const creatine = await rangerCreatine(cible);

  const laissees = [];
  for (const table of NON_COPIEES) laissees.push({ table, n: await compter(source, table) });

  await cible.query("commit");
  await source.query("rollback");
  return { bilan, laissees, creatine };
}

/** Le message de Postgres peut citer une ligne : on ne garde que le code et les noms. */
function decrire(erreur) {
  if (erreur instanceof Refus) return erreur.message;
  const lieu = [erreur.schema, erreur.table, erreur.constraint].filter(Boolean).join(".");
  return `Erreur de la base ou du réseau (code ${erreur.code ?? "inconnu"}${lieu ? `, ${lieu}` : ""}).`;
}

const ouverts = [];
try {
  const [adresseSource, adresseCible] = [lireAdresse("SOURCE_URL"), lireAdresse("CIBLE_URL")];
  if (adresseSource.port === adresseCible.port && adresseSource.database === adresseCible.database) {
    throw new Refus("La source et la cible sont la même base.");
  }
  for (const adresse of [adresseSource, adresseCible]) {
    const client = new pg.Client(adresse);
    client.on("error", () => {}); // coupure : la requête en cours échoue déjà
    ouverts.push(client);
    await client.connect();
  }
  const { bilan, laissees, creatine } = await copier(...ouverts);
  for (const { table, n } of bilan) console.log(`${table} : ${n} ligne(s), identique`);
  for (const { table, n } of laissees) console.log(`${table} : ${n} ligne(s), non copiée exprès`);
  console.log(`Créatine : ${creatine} jour(s) rangé(s) dans public.creatine_jours`);
  console.log("Copie terminée et vérifiée.");
} catch (erreur) {
  console.error(decrire(erreur));
  console.error("Rien n'a été copié.");
  process.exitCode = 1;
} finally {
  // Fermer sans « commit » annule tout ce qui était en cours
  await Promise.allSettled(ouverts.map((client) => client.end()));
}
