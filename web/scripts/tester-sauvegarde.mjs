// Restaure une sauvegarde dans une base locale et jetable, la contrôle, puis essaie la copie.
//
//   npm run tester-sauvegarde -- ~/Sauvegardes-Coach/AAAA-MM-JJ
//
// La base jetable est toujours effacée à la fin, même après une erreur.
// Aucune donnée affichée : seulement des noms de tables et des nombres de lignes.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const PROJET = "coach-restauration"; // à part de la base locale de travail
const CONTENEUR = `supabase_db_${PROJET}`;
const PORT = 55322;
const FICHIERS = ["roles.sql", "schema.sql", "data.sql"];
const web = new URL("..", import.meta.url).pathname;
const migrations = new URL("../../supabase/migrations/", import.meta.url).pathname;

function lancer(commande, options, reglages = {}) {
  return spawnSync(commande, options, { cwd: web, encoding: "utf8", maxBuffer: 64e6, ...reglages });
}

/** Un message de Postgres peut citer une ligne : on ne garde que l'erreur, sans ses valeurs. */
function erreurSansDonnee(texte) {
  const ligne = texte.split("\n").find((l) => /ERROR|FATAL/.test(l)) ?? "erreur inconnue";
  return ligne.replace(/:\s*"[^"]*"\s*$/, ' : "…"').slice(0, 200);
}

function psql(base, sql, options = []) {
  const r = lancer(
    "docker",
    ["exec", "-i", CONTENEUR, "psql", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-U", "supabase_admin", "-d", base, ...options],
    { input: sql },
  );
  if (r.status !== 0) throw new Error(erreurSansDonnee(r.stderr));
  return r.stdout.trim();
}

/** Compte les lignes de chaque table directement dans le fichier. */
function compterDansLeFichier(chemin) {
  const tables = new Map();
  let table = null;
  for (const ligne of readFileSync(chemin, "utf8").split("\n")) {
    if (table) {
      if (ligne === "\\.") table = null;
      else tables.set(table, tables.get(table) + 1);
      continue;
    }
    const debut = ligne.match(/^COPY ("[^"]+"\."[^"]+") .*FROM stdin;$/);
    if (debut) {
      table = debut[1];
      tables.set(table, 0);
    }
  }
  return tables;
}

const dossier = resolve(process.argv[2] ?? "");
if (!process.argv[2] || !FICHIERS.every((f) => existsSync(join(dossier, f)))) {
  console.error(`Indique le dossier de la sauvegarde. Il doit contenir ${FICHIERS.join(", ")}.`);
  process.exit(1);
}

const travail = mkdtempSync(join(tmpdir(), "coach-restauration-"));
const supabase = (...options) => lancer("node_modules/.bin/supabase", [...options, "--workdir", travail]);
const nettoyer = () => {
  const arret = supabase("stop", "--no-backup");
  rmSync(travail, { recursive: true, force: true });
  const reste = ["ps", "volume"].flatMap((type) => {
    const options = type === "ps" ? ["ps", "-a", "--format", "{{.Names}}"] : ["volume", "ls", "--format", "{{.Name}}"];
    return lancer("docker", options).stdout.split("\n").filter((n) => n.endsWith(PROJET));
  });
  if (arret.status !== 0 || reste.length > 0) {
    console.error(`ATTENTION : la base jetable n'est pas effacée (${reste.join(", ")}).`);
    process.exitCode = 1;
  } else console.log("Base jetable effacée.");
};
// Ctrl+C arrête la commande en cours, puis le nettoyage se fait dans « finally »
process.on("SIGINT", () => {});

try {
  const attendu = compterDansLeFichier(join(dossier, "data.sql"));
  // « net » : la file des appels réseau en attente, qui repartiraient après la restauration
  if ([...attendu.keys()].some((t) => /^"(cron|net)"/.test(t))) {
    throw new Error("La sauvegarde contient le Cron ou des appels réseau vers l'ancien projet. Rien n'est restauré.");
  }
  const publiques = [...attendu.keys()].filter((t) => t.startsWith('"public"'));
  if (publiques.length !== 17) throw new Error(`17 tables attendues, ${publiques.length} trouvées.`);

  console.log("Création de la base jetable…");
  mkdirSync(join(travail, "supabase"));
  writeFileSync(
    join(travail, "supabase", "config.jsonc"),
    JSON.stringify({ project_id: PROJET, db: { port: PORT, major_version: 17, seed: { enabled: false } } }),
  );
  if (supabase("db", "start").status !== 0) throw new Error("La base jetable ne démarre pas. OrbStack est-il ouvert ?");

  // La cible de la copie : la même base encore vide, avec nos migrations
  for (let essai = 1; ; essai++) {
    try {
      psql("template1", "select pg_terminate_backend(pid) from pg_stat_activity where datname = 'postgres'");
      psql("template1", "create database cible template postgres owner postgres");
      break;
    } catch (erreur) {
      if (essai === 5) throw erreur;
    }
  }
  for (const fichier of readdirSync(migrations).sort()) {
    psql("cible", `set role postgres;\n${readFileSync(join(migrations, fichier), "utf8")}`, ["-1"]);
  }

  console.log("Restauration…");
  const [roles, schema, donnees] = FICHIERS.map((f) => readFileSync(join(dossier, f), "utf8"));
  psql("postgres", `${roles}\n${schema}\nset session_replication_role = replica;\n${donnees}`, ["-1"]);

  const taches = psql("postgres", "select case when to_regclass('cron.job') is null then 0 else (xpath('/row/n/text()', query_to_xml('select count(*) n from cron.job', false, true, '')))[1]::text::int end");
  if (taches !== "0") throw new Error("Une tâche Cron a été restaurée.");

  let differentes = 0;
  for (const [table, lignes] of attendu) {
    const restaurees = Number(psql("postgres", `select count(*) from ${table}`));
    if (restaurees !== lignes) differentes++;
    if (restaurees !== lignes || table.startsWith('"public"') || table === '"auth"."users"') {
      console.log(`${table.replaceAll('"', "")} : ${lignes} dans le fichier, ${restaurees} restaurée(s)`);
    }
  }
  if (differentes > 0) throw new Error(`${differentes} table(s) différente(s).`);
  const sansRls = psql("postgres", "select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
  if (sansRls !== "0") throw new Error("Une table restaurée n'a plus de RLS.");
  console.log(`Restauration réussie : ${attendu.size} tables comparées, aucune tâche Cron, RLS active partout.\n`);

  console.log("Essai de la copie…");
  const adresse = (base) => `postgresql://postgres:postgres@127.0.0.1:${PORT}/${base}`;
  const copie = lancer(process.execPath, ["scripts/copier-donnees.mjs"], {
    env: { PATH: process.env.PATH, SOURCE_URL: adresse("postgres"), CIBLE_URL: adresse("cible") },
  });
  process.stdout.write(copie.stdout + copie.stderr);
  if (copie.status !== 0) throw new Error("La copie a échoué.");
} catch (erreur) {
  console.error(`ÉCHEC : ${erreur.message}`);
  process.exitCode = 1;
} finally {
  nettoyer();
}
