// L'effacement des vieilles sauvegardes, dans un faux dossier personnel : jamais dans le vrai.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";

const web = new URL("..", import.meta.url).pathname;
const FICHIERS = ["roles.sql", "schema.sql", "data.sql"];
let maison, racine;

beforeEach(() => {
  maison = mkdtempSync(join(tmpdir(), "coach-sauvegardes-"));
  racine = join(maison, "Sauvegardes-Coach");
  mkdirSync(racine);
});
afterEach(() => rmSync(maison, { recursive: true, force: true }));

function ilYA(jours) {
  const d = new Date();
  d.setDate(d.getDate() - jours);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}
function creer(nom, fichiers = FICHIERS) {
  mkdirSync(join(racine, nom));
  for (const f of fichiers) writeFileSync(join(racine, nom, f), "inventé");
}
const reste = () => readdirSync(racine).sort();
const lancer = (commande, options, env = {}) =>
  spawnSync(commande, options, { cwd: web, encoding: "utf8", input: "", env: { PATH: process.env.PATH, HOME: maison, ...env } });
const effacer = () => lancer(process.execPath, ["scripts/effacer-anciennes-sauvegardes.mjs"]);

test("plus de 90 jours : effacée ; 90 jours ou moins : gardée", () => {
  for (const jours of [0, 1, 89, 90, 91, 400]) creer(ilYA(jours));
  creer(`${ilYA(91)}-2`);
  creer(`${ilYA(5)}-2`);
  const r = effacer();
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(reste(), [ilYA(0), ilYA(1), ilYA(5) + "-2", ilYA(89), ilYA(90)].sort());
  assert.equal(r.stdout.match(/effacée/g).length, 3);
});

test("jamais autre chose qu'un dossier de sauvegarde daté", () => {
  const vieux = ilYA(200);
  const noms = ["Photos", "2020", "2020-01", `${vieux}-export`, `avant-${vieux}`, `${vieux}-10`, "2020-02-30", "2020-13-01", ".en-cours.abc123"];
  for (const nom of noms) creer(nom);
  writeFileSync(join(racine, "coach-export-2020-01-01.json"), "inventé");
  writeFileSync(join(racine, "2020-01-02"), "un fichier, pas un dossier");
  const avant = reste();
  const r = effacer();
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(reste(), avant);
  for (const nom of noms) assert.equal(readdirSync(join(racine, nom)).length, 3, nom);
});

test("un vieux dossier daté qui contient autre chose : gardé entier, et signalé", () => {
  const [a, b, c] = [ilYA(100), ilYA(101), ilYA(102)];
  creer(a, [...FICHIERS, "coach-export.json"]);
  creer(b);
  mkdirSync(join(racine, b, "dossier"));
  creer(c, []);
  const r = effacer();
  assert.deepEqual(reste(), [a, b, c].sort());
  assert.equal(readdirSync(join(racine, a)).length, 4);
  for (const nom of [a, b, c]) assert.match(r.stderr, new RegExp(`${nom} a plus de 90 jours`));
});

test("un raccourci n'est jamais suivi", () => {
  const ailleurs = join(maison, "ailleurs");
  mkdirSync(ailleurs);
  for (const f of FICHIERS) writeFileSync(join(ailleurs, f), "important");
  symlinkSync(ailleurs, join(racine, ilYA(100)));
  creer(ilYA(101), ["roles.sql", "schema.sql"]);
  symlinkSync(join(ailleurs, "data.sql"), join(racine, ilYA(101), "data.sql"));
  effacer();
  assert.equal(readdirSync(ailleurs).length, 3);
  assert.equal(reste().length, 2);
});

test("le fichier .DS_Store du Finder ne bloque pas, et sans dossier rien ne casse", () => {
  creer(ilYA(100), [...FICHIERS, ".DS_Store"]);
  assert.equal(effacer().status, 0);
  assert.deepEqual(reste(), []);
  rmSync(racine, { recursive: true });
  assert.equal(effacer().status, 0);
  assert.equal(existsSync(racine), false);
});

test("sauvegarder.sh le fait à chaque lancement, même si la sauvegarde ne peut pas se faire", () => {
  // Un faux Docker, fermé : le script s'arrête avant de demander le mot de passe
  const outils = join(maison, "outils");
  mkdirSync(outils);
  writeFileSync(join(outils, "docker"), "#!/bin/sh\nexit 1\n");
  chmodSync(join(outils, "docker"), 0o755);
  creer(ilYA(91));
  creer(ilYA(90));
  const PATH = `${outils}:${process.env.PATH}`;
  const r = lancer("bash", ["scripts/sauvegarder.sh", "abcdefghijklmnopqrst"], { PATH });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /OrbStack n'est pas ouvert/);
  assert.deepEqual(reste(), [ilYA(90)]);
});
