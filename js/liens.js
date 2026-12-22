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
// Compare deux groupes. Renvoie toujours le détail (nombre de jours, moyennes, écart) ;
// ok = true seulement si le lien est assez sûr pour être affiché, sinon « raison » dit pourquoi.
function comparerGroupes(a, b, ecartMin, min = LIENS_MIN_JOURS) {
  const r = { na: a.length, nb: b.length, n: a.length + b.length, ma: a.length ? moyenneDe(a) : null, mb: b.length ? moyenneDe(b) : null, ok: false };
  if (r.ma !== null && r.mb !== null) r.ecart = r.ma - r.mb;
  if (a.length < min || b.length < min) { r.raison = `pas assez de jours (il en faut ${min} dans chaque groupe)`; return r; }
  const va = varianceDe(a);
  const vb = varianceDe(b);
  const erreur = Math.sqrt(va / a.length + vb / b.length);
  r.t = erreur ? r.ecart / erreur : 0;
  if (Math.abs(r.ecart) < ecartMin) { r.raison = `écart trop petit (il faut au moins ${String(ecartMin).replace('.', ',')})`; return r; }
  if (Math.abs(r.t) < 2) { r.raison = 'écart pas assez sûr : il peut venir du hasard'; return r; }
  r.force = Math.abs(r.ecart) / Math.sqrt((va + vb) / 2 || 1);
  r.ok = true;
  return r;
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
  if (decalage === 'Z') return new Date(iso).getUTCHours(); // « Z » = heure universelle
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
    else if (s.ressenti === 'difficile') intense.add(s.date);
  });
  return { recup, sommeil, padel, intense };
}

// ============================================================
// Les liens cherchés
// ============================================================
// Renvoie { liste : les liens affichés, details : TOUS les calculs, même ceux qui ne passent pas }
function calculerLiens(lignesWhoop) {
  const { recup, sommeil, padel, intense } = donneesParJour(lignesWhoop);
  const liste = [];
  const details = [];
  // nom du lien, noms des deux groupes, unité de l'écart, résultat, phrase si le lien est retenu
  const ajouter = (nom, groupes, unite, r, texte) => {
    details.push({
      nom, groupes, unite, na: r.na, nb: r.nb,
      ma: r.ma === null ? null : Math.round(r.ma * 10) / 10, mb: r.mb === null ? null : Math.round(r.mb * 10) / 10,
      ecart: r.ecart === undefined ? null : Math.round(r.ecart * 10) / 10, t: r.t === undefined ? null : Math.round(r.t * 10) / 10,
      retenu: r.ok, raison: r.ok ? null : r.raison
    });
    if (r.ok) liste.push({ texte: texte(r), n: r.n, force: Math.round(r.force * 100) / 100 });
  };

  // 1. Heure de coucher -> récup du lendemain
  const avant = []; const apres = [];
  Object.entries(sommeil).forEach(([j, s]) => { if (recup[j] !== undefined) (s.apresMinuit ? apres : avant).push(recup[j]); });
  ajouter('Coucher → récup du lendemain', ['avant minuit', 'après minuit'], 'points de récup', comparerGroupes(avant, apres, 8), (r) =>
    `On remarque que ta récup est en moyenne de ${pourcent(r.ma)} quand tu te couches avant minuit, contre ${pourcent(r.mb)} après (sur ${r.n} nuits).`);

  // 2. Durée de sommeil -> récup du lendemain
  const longues = []; const courtes = [];
  Object.entries(sommeil).forEach(([j, s]) => { if (recup[j] !== undefined) (s.minutes >= 420 ? longues : courtes).push(recup[j]); });
  ajouter('Durée de sommeil → récup', ['7 h ou plus', 'moins de 7 h'], 'points de récup', comparerGroupes(longues, courtes, 8), (r) =>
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
  const sansIntense = 'veille sans padel ni séance intense';
  ajouter('Padel → récup du lendemain', ['lendemain de padel', sansIntense], 'points de récup', comparerGroupes(...lendemain(padel, recup), 8), (r) =>
    `On remarque que ta récup est en moyenne de ${pourcent(r.ma)} le lendemain d’un padel, contre ${pourcent(r.mb)} les jours sans séance intense la veille (sur ${r.n} jours).`);
  ajouter('Padel → sommeil', ['nuit après un padel', sansIntense], 'minutes de sommeil', comparerGroupes(...lendemain(padel, sommeil), 20), (r) =>
    `On remarque que tu dors en moyenne ${duree(r.ma)} la nuit après un padel, contre ${duree(r.mb)} les nuits sans séance intense la veille (sur ${r.n} nuits).`);
  ajouter('Séance intense → récup du lendemain', ['lendemain de séance intense', sansIntense], 'points de récup', comparerGroupes(...lendemain(intense, recup), 8), (r) =>
    `On remarque que ta récup est en moyenne de ${pourcent(r.ma)} le lendemain d’une séance intense, contre ${pourcent(r.mb)} les jours sans séance intense la veille (sur ${r.n} jours).`);
  ajouter('Séance intense → sommeil', ['nuit après une séance intense', sansIntense], 'minutes de sommeil', comparerGroupes(...lendemain(intense, sommeil), 20), (r) =>
    `On remarque que tu dors en moyenne ${duree(r.ma)} la nuit après une séance intense, contre ${duree(r.mb)} les autres nuits (sur ${r.n} nuits).`);

  // 4. Récup du matin -> ressenti de la séance du jour (part des séances jugées « dures »)
  const verte = []; const basse = [];
  (etat.seances || []).filter((s) => seanceRealisee(s) && RESSENTIS[s.ressenti] && recup[s.date] !== undefined)
    .forEach((s) => (recup[s.date] >= 67 ? verte : basse).push(s.ressenti === 'difficile' ? 100 : 0));
  ajouter('Récup du matin → ressenti « dur »', ['récup sous 67 %', 'récup 67 % ou plus'], 'points de % « dur »', comparerGroupes(basse, verte, 15), (r) =>
    `On remarque que tu trouves ta séance « dure » ${pourcent(r.ma)} du temps quand ta récup du matin est sous 67 %, contre ${pourcent(r.mb)} quand elle est à 67 % ou plus (sur ${r.n} séances).`);

  // 5. Calories du dîner -> sommeil de la nuit (coupure à la médiane des dîners notés)
  const diners = Object.keys(etat.journal || {}).map((j) => {
    const repas = (etat.journal[j] || {}).diner || [];
    const s = sommeil[ajouterJours(j, 1)];
    return repas.length && s ? { kcal: totalAliments(repas, 'mange').kcal, minutes: s.minutes } : null;
  }).filter(Boolean);
  const triesD = diners.map((x) => x.kcal).sort((a, b) => a - b);
  const seuilD = triesD.length ? Math.round(triesD[Math.floor(triesD.length / 2)] / 100) * 100 : 0;
  ajouter('Calories du dîner → sommeil', [`dîner de plus de ${fmt(seuilD)} kcal`, 'dîner plus léger'], 'minutes de sommeil',
    comparerGroupes(diners.filter((x) => x.kcal > seuilD).map((x) => x.minutes), diners.filter((x) => x.kcal <= seuilD).map((x) => x.minutes), 20), (r) =>
      `On remarque que tu dors en moyenne ${duree(r.ma)} après un dîner de plus de ${fmt(seuilD)} kcal, contre ${duree(r.mb)} après un dîner plus léger (sur ${r.n} nuits).`);

  // 6. Kcal moyennes de la semaine -> évolution du poids moyen (coupure à la médiane des semaines)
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
  const triesS = semaines.map((x) => x.kcal).sort((a, b) => a - b);
  const seuilS = triesS.length ? Math.round(triesS[Math.floor(triesS.length / 2)] / 100) * 100 : 0;
  const signe = (x) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${fmt(Math.abs(x), 1)} kg`;
  ajouter('Kcal de la semaine → poids', [`${fmt(seuilS)} kcal/jour ou moins`, 'au-dessus'], 'kg par semaine',
    comparerGroupes(semaines.filter((x) => x.kcal <= seuilS).map((x) => x.variation), semaines.filter((x) => x.kcal > seuilS).map((x) => x.variation), 0.2, LIENS_MIN_SEMAINES), (r) =>
      `On remarque que ton poids moyen évolue de ${signe(r.ma)} par semaine quand tu manges en moyenne ${fmt(seuilS)} kcal par jour ou moins, contre ${signe(r.mb)} au-dessus (sur ${r.n} semaines).`);

  return { liste: liste.sort((a, b) => b.force - a.force).slice(0, LIENS_MAX), details };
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
  const l = etat.profil.liens;
  const dernier = l && l.date;
  // Aussi dès que l'historique Whoop vient d'arriver (le dernier calcul a été fait sans lui)
  const historiqueNouveau = !!etat.profil.whoopHistorique && (!l || l.historique !== etat.profil.whoopHistorique);
  const aFaire = forcer || !dernier || historiqueNouveau || (jourSemaine(auj) === 6 && dernier !== auj) || dernier <= ajouterJours(auj, -7);
  if (!aFaire) return;
  liensEnCours = true;
  try {
    const lignes = await lireWhoopPourLiens();
    const { liste, details } = calculerLiens(lignes);
    const jours = (type) => new Set(lignes.filter((x) => x.type === type).map((x) => x.jour));
    const nuits = jours('sommeil');
    etat.profil.liens = {
      date: auj, liste, details, historique: etat.profil.whoopHistorique || null,
      donnees: { nuits: nuits.size, recups: jours('recuperation').size, depuis: [...nuits].sort()[0] || null }
    };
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
    <section class="carte">
      <div class="auj-ligne"><h2>Ce qu’on remarque</h2>${boutonInfo('Ce qu’on remarque', `Mis à jour chaque dimanche, avec le bilan${l ? ` (dernier calcul : ${dateCourte(l.date)}${l.donnees ? `, sur ${l.donnees.nuits} nuits et ${l.donnees.recups} récups Whoop${l.donnees.depuis ? ` depuis le ${dateCourte(l.donnees.depuis)}` : ''}` : ''})` : ''}. Il faut au moins 20 jours dans chaque groupe comparé, et un écart net.\n\nCe sont des observations sur tes données, pas des causes certaines ni des conseils médicaux.`)}</div>
      ${liste.length
        ? `<p class="texte">${echapper(liste[0].texte)}</p>${liste.length > 1 ? htmlPli('liens-suite', `Voir les autres · ${liste.length - 1}`, liste.slice(1).map((x) => x.texte).join(' '), `<ul class="liens-perso">${liste.slice(1).map((x) => `<li>${echapper(x.texte)}</li>`).join('')}</ul>`) : ''}`
        : '<p class="discret">Pas encore assez de données</p>'}
      ${l && l.details ? `<div class="detail-liens">${htmlPli('liens', 'Détail des calculs', l.details.map((d) => d.nom).join(', '), `
        <ul>${l.details.map((d) => `<li><b>${echapper(d.nom)}</b><br>
          ${echapper(d.groupes[0])} : ${d.na} j${d.ma !== null ? ` (moy. ${fmt(d.ma, 1)})` : ''} · ${echapper(d.groupes[1])} : ${d.nb} j${d.mb !== null ? ` (moy. ${fmt(d.mb, 1)})` : ''}<br>
          ${d.ecart !== null ? `Écart : ${d.ecart > 0 ? '+' : ''}${fmt(d.ecart, 1)} ${echapper(d.unite)}. ` : ''}${d.retenu ? 'Affiché.' : `Pas affiché : ${echapper(d.raison)}.`}</li>`).join('')}</ul>`)}</div>` : ''}
    </section>`;
}
