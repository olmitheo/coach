// ============================================================
// liens.js : « Ce qu'on remarque » (sans IA : de simples calculs statistiques)
// ============================================================
// On compare deux groupes de jours (ex. couché avant minuit / après minuit) sur une mesure
// (ex. la récupération du lendemain). Un lien ne s'affiche que si :
// - chaque groupe a au moins 20 jours (8 semaines pour le poids) ;
// - l'écart est net : assez grand (ex. 8 points de récup, 20 min de sommeil)
//   ET peu probable par hasard (test de Welch : |t| ≥ 2) ;
// Les liens sont classés du plus net au moins net (taille de l'effet), 5 au maximum.
// Ce sont des observations, jamais des causes certaines, et pas des conseils médicaux.
// Recalculé une fois par semaine, le dimanche (avec le bilan). Rangé dans le profil (compte Supabase).

const LIENS_MIN_JOURS = 20;
const LIENS_MIN_SEMAINES = 8;
const LIENS_MAX = 5;
const LIENS_JOURS_WHOOP = 200;
const EFFORT_INTENSE = 14; // effort Whoop (« strain ») à partir duquel une séance compte comme intense

// ----- Statistiques -----
const moyenneDe = (a) => a.reduce((s, x) => s + x, 0) / a.length;
function varianceDe(a) {
  const m = moyenneDe(a);
  return a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1);
}
// Compare deux groupes ; null si pas assez de données ou écart pas net
function comparerGroupes(a, b, ecartMin, min = LIENS_MIN_JOURS) {
  if (a.length < min || b.length < min) return null;
  const ma = moyenneDe(a);
  const mb = moyenneDe(b);
  const va = varianceDe(a);
  const vb = varianceDe(b);
  const ecart = ma - mb;
  if (Math.abs(ecart) < ecartMin) return null;
  const erreur = Math.sqrt(va / a.length + vb / b.length);
  if (!erreur || Math.abs(ecart / erreur) < 2) return null;
  const force = Math.abs(ecart) / Math.sqrt((va + vb) / 2 || 1);
  return { ma, mb, n: a.length + b.length, force };
}

// ----- Mise en forme -----
const pourcent = (x) => `${Math.round(x)}\u00a0%`; // espace insécable : « 56 % » jamais coupé
function duree(minutes) {
  const m = Math.round(minutes);
  return `${Math.floor(m / 60)}\u00a0h\u00a0${String(m % 60).padStart(2, '0')}`;
}

// ============================================================
// Les données, jour par jour
// ============================================================
// L'heure locale du coucher (avec le décalage horaire enregistré par Whoop)
function heureLocale(iso, decalage) {
  const m = /^([+-])(\d{2}):?(\d{2})$/.exec(decalage || '');
  if (!m) return new Date(iso).getHours();
  const minutes = (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
  return new Date(Date.parse(iso) + minutes * 60000).getUTCHours();
}

function donneesParJour(lignesWhoop) {
  const recup = {};    // jour -> score de récupération du matin
  const sommeil = {};  // jour (réveil) -> { minutes, apresMinuit }
  const padel = new Set();
  const intense = new Set();
  lignesWhoop.forEach(({ type, jour, donnees: d }) => {
    if (type === 'recuperation' && d.etat === 'SCORED' && !d.calibrage && typeof d.score === 'number') recup[jour] = d.score;
    if (type === 'sommeil' && d.etat === 'SCORED' && !d.sieste && d.minutes > 120 && (!sommeil[jour] || d.minutes > sommeil[jour].minutes)) {
      const h = heureLocale(d.debut, d.decalage);
      sommeil[jour] = { minutes: d.minutes, apresMinuit: h < 12 };
    }
    if (type === 'seance' && (d.minutes || 0) >= 10) {
      if (typeDepuisWhoop(d.sport) === 'padel') padel.add(jour);
      else if ((d.effort || 0) >= EFFORT_INTENSE) intense.add(jour);
    }
  });
  // Les séances notées dans l'appli (padel, ou ressenti « dur »)
  (etat.seances || []).filter(seanceRealisee).forEach((s) => {
    if (s.type === 'padel') padel.add(s.date);
    else if (s.ressenti === 'dur') intense.add(s.date);
  });
  return { recup, sommeil, padel, intense };
}

// ============================================================
// Les liens cherchés
// ============================================================
function calculerLiens(lignesWhoop) {
  const { recup, sommeil, padel, intense } = donneesParJour(lignesWhoop);
  const liens = [];
  const ajouter = (r, texte) => { if (r) liens.push({ texte: texte(r), n: r.n, force: Math.round(r.force * 100) / 100 }); };

  // 1. Heure de coucher -> récup du lendemain
  const avant = []; const apres = [];
  Object.entries(sommeil).forEach(([j, s]) => { if (recup[j] !== undefined) (s.apresMinuit ? apres : avant).push(recup[j]); });
  ajouter(comparerGroupes(avant, apres, 8), (r) =>
    `On remarque que ta récup est en moyenne de ${pourcent(r.ma)} quand tu te couches avant minuit, contre ${pourcent(r.mb)} après (sur ${r.n} nuits).`);

  // 2. Durée de sommeil -> récup du lendemain
  const longues = []; const courtes = [];
  Object.entries(sommeil).forEach(([j, s]) => { if (recup[j] !== undefined) (s.minutes >= 420 ? longues : courtes).push(recup[j]); });
  ajouter(comparerGroupes(longues, courtes, 8), (r) =>
    `On remarque que ta récup est en moyenne de ${pourcent(r.ma)} après une nuit de 7 h ou plus, contre ${pourcent(r.mb)} après une nuit plus courte (sur ${r.n} nuits).`);

  // 3. Padel ou séance intense la veille -> récup et sommeil du lendemain
  const lendemain = (ensemble, mesure) => {
    const oui = []; const non = [];
    Object.entries(mesure).forEach(([j, v]) => {
      const veille = ajouterJours(j, -1);
      const valeur = typeof v === 'number' ? v : v.minutes;
      if (ensemble.has(veille)) oui.push(valeur);
      else if (!padel.has(veille) && !intense.has(veille)) non.push(valeur); // « les autres jours » : ni padel ni séance intense
    });
    return [oui, non];
  };
  ajouter(comparerGroupes(...lendemain(padel, recup), 8), (r) =>
    `On remarque que ta récup est en moyenne de ${pourcent(r.ma)} le lendemain d’un padel, contre ${pourcent(r.mb)} les jours sans séance intense la veille (sur ${r.n} jours).`);
  ajouter(comparerGroupes(...lendemain(padel, sommeil), 20), (r) =>
    `On remarque que tu dors en moyenne ${duree(r.ma)} la nuit après un padel, contre ${duree(r.mb)} les nuits sans séance intense la veille (sur ${r.n} nuits).`);
  ajouter(comparerGroupes(...lendemain(intense, recup), 8), (r) =>
    `On remarque que ta récup est en moyenne de ${pourcent(r.ma)} le lendemain d’une séance intense, contre ${pourcent(r.mb)} les jours sans séance intense la veille (sur ${r.n} jours).`);
  ajouter(comparerGroupes(...lendemain(intense, sommeil), 20), (r) =>
    `On remarque que tu dors en moyenne ${duree(r.ma)} la nuit après une séance intense, contre ${duree(r.mb)} les autres nuits (sur ${r.n} nuits).`);

  // 4. Récup du matin -> ressenti de la séance du jour (part des séances jugées « dures »)
  const verte = []; const basse = [];
  (etat.seances || []).filter((s) => seanceRealisee(s) && RESSENTIS[s.ressenti] && recup[s.date] !== undefined)
    .forEach((s) => (recup[s.date] >= 67 ? verte : basse).push(s.ressenti === 'dur' ? 100 : 0));
  ajouter(comparerGroupes(basse, verte, 15), (r) =>
    `On remarque que tu trouves ta séance « dure » ${pourcent(r.ma)} du temps quand ta récup du matin est sous 67 %, contre ${pourcent(r.mb)} quand elle est à 67 % ou plus (sur ${r.n} séances).`);

  // 5. Calories du dîner -> sommeil de la nuit (quand il y a assez de dîners notés)
  const diners = Object.keys(etat.journal || {}).map((j) => {
    const liste = (etat.journal[j] || {}).diner || [];
    const s = sommeil[ajouterJours(j, 1)];
    return liste.length && s ? { kcal: totalAliments(liste, 'mange').kcal, minutes: s.minutes } : null;
  }).filter(Boolean);
  if (diners.length >= 2 * LIENS_MIN_JOURS) {
    const tries = diners.map((x) => x.kcal).sort((a, b) => a - b);
    const seuil = Math.round(tries[Math.floor(tries.length / 2)] / 100) * 100; // la médiane, arrondie
    const gros = diners.filter((x) => x.kcal > seuil).map((x) => x.minutes);
    const legers = diners.filter((x) => x.kcal <= seuil).map((x) => x.minutes);
    ajouter(comparerGroupes(gros, legers, 20), (r) =>
      `On remarque que tu dors en moyenne ${duree(r.ma)} après un dîner de plus de ${fmt(seuil)} kcal, contre ${duree(r.mb)} après un dîner plus léger (sur ${r.n} nuits).`);
  }

  // 6. Kcal moyennes de la semaine -> évolution du poids moyen (quand il y a assez de semaines)
  const semaines = [];
  const auj = cleDuJour();
  for (let lundi = lundiDe(ajouterJours(auj, -7)); lundi >= ajouterJours(auj, -400); lundi = ajouterJours(lundi, -7)) {
    const jours = Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i));
    const notes = jours.filter((j) => REPAS.filter((r) => ((etat.journal[j] || {})[r.id] || []).length).length >= 2);
    const debut = poidsMoyen7j(ajouterJours(lundi, -1));
    const fin = poidsMoyen7j(ajouterJours(lundi, 6));
    if (notes.length >= 5 && debut !== null && fin !== null) {
      semaines.push({ kcal: moyenneDe(notes.map((j) => totalJour(j, 'mange').kcal)), variation: fin - debut });
    }
  }
  if (semaines.length >= 2 * LIENS_MIN_SEMAINES) {
    const tries = semaines.map((x) => x.kcal).sort((a, b) => a - b);
    const seuil = Math.round(tries[Math.floor(tries.length / 2)] / 100) * 100;
    const peu = semaines.filter((x) => x.kcal <= seuil).map((x) => x.variation);
    const plus = semaines.filter((x) => x.kcal > seuil).map((x) => x.variation);
    const signe = (x) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${fmt(Math.abs(x), 1)} kg`;
    ajouter(comparerGroupes(peu, plus, 0.2, LIENS_MIN_SEMAINES), (r) =>
      `On remarque que ton poids moyen évolue de ${signe(r.ma)} par semaine quand tu manges en moyenne ${fmt(seuil)} kcal par jour ou moins, contre ${signe(r.mb)} au-dessus (sur ${r.n} semaines).`);
  }

  return liens.sort((a, b) => b.force - a.force).slice(0, LIENS_MAX);
}

// ============================================================
// Le calcul de la semaine (le dimanche) et l'affichage dans Suivi
// ============================================================
async function lireWhoopPourLiens() {
  if (typeof client === 'undefined' || !client || !synchro.compte || !cacheWhoop.connecte) return cacheWhoop.lignes || [];
  const depuis = ajouterJours(cleDuJour(), -LIENS_JOURS_WHOOP);
  const lignes = [];
  for (let page = 0; page < 10; page += 1) {
    const { data, error } = await client.from('whoop_donnees').select('type, jour, donnees')
      .gte('jour', depuis).order('jour').range(page * 1000, page * 1000 + 999);
    if (error) throw error;
    lignes.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return lignes;
}

let liensEnCours = false;
// Une fois par semaine : le dimanche (ou si le dernier calcul a plus de 7 jours)
async function majLiens(forcer = false) {
  if (!etat.profil || liensEnCours) return;
  const auj = cleDuJour();
  const dernier = etat.profil.liens && etat.profil.liens.date;
  const aFaire = forcer || !dernier || (jourSemaine(auj) === 6 && dernier !== auj) || dernier <= ajouterJours(auj, -7);
  if (!aFaire) return;
  liensEnCours = true;
  try {
    const liste = calculerLiens(await lireWhoopPourLiens());
    etat.profil.liens = { date: auj, liste };
    sauver();
    if (location.hash === '#suivi') afficher();
  } catch (e) { /* hors ligne : on réessaiera */ } finally {
    liensEnCours = false;
  }
}

function htmlLiensPersonnels() {
  const l = etat.profil && etat.profil.liens;
  const liste = (l && l.liste) || [];
  return `
    <section>
      <h2>Ce qu’on remarque</h2>
      ${liste.length
        ? `<ul class="liens-perso">${liste.map((x) => `<li>${echapper(x.texte)}</li>`).join('')}</ul>`
        : '<p class="discret">Pas encore assez de données pour remarquer un lien : il faut au moins 20 jours dans chaque groupe comparé, et un écart net.</p>'}
      <p class="discret">Mis à jour chaque dimanche, avec le bilan${l ? ` (dernier calcul : ${dateCourte(l.date)})` : ''}. Ce sont des observations sur tes données, pas des causes certaines ni des conseils médicaux.</p>
    </section>`;
}
