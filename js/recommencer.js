// ============================================================
// recommencer.js : « Recommencer l'installation » (Profil › Données)
// ============================================================
// Efface le programme et le suivi, garde ce qui sert encore après un nouveau départ.
// « depart » reste dans les données : il porte les réglages gardés jusqu'à la fin de l'installation,
// il empêche Whoop de remettre les anciennes séances, et il dit aux autres appareils d'effacer aussi.

const MOT_RECOMMENCER = 'RECOMMENCER';

function etatApresRecommencer(e, maintenant = new Date()) {
  const p = e.profil || {};
  const n = p.coachNotes || {};
  const auj = cleDuJour();
  const garde = { ...((e.depart && e.depart.garde) || {}) }; // si on recommence avant d'avoir fini l'installation
  if (e.profil) {
    ['notifications', 'whoopHistorique', 'coachSilencieux'].forEach((c) => { if (p[c]) garde[c] = p[c]; else delete garde[c]; });
    // Les allergies restent : l'installation ne les redemande pas, et les menus doivent les connaître
    const notes = Object.fromEntries(['allergies', 'refus'].filter((c) => n[c]).map((c) => [c, n[c]]));
    if (Object.keys(notes).length) garde.coachNotes = notes; else delete garde.coachNotes;
  }
  return {
    ...etatVide(),
    theme: e.theme, aliments: e.aliments, plats: e.plats, favoris: e.favoris, recents: e.recents, poidsUnites: e.poidsUnites,
    tournois: (e.tournois || []).filter((j) => j >= auj), // les tournois à venir ont toujours lieu
    creatine: e.creatine ? { ...e.creatine, jours: [] } : null, // toujours suivie, cases décochées
    depart: { date: auj, quand: maintenant.toISOString(), garde: JSON.parse(JSON.stringify(garde)) }
  };
}

function recommencerInstallation() {
  etat = etatApresRecommencer(etat);
  localStorage.removeItem(CLE_SEANCE_EN_COURS);
  localStorage.removeItem(CLE_SIGNATURE_NOTIF); // les rappels seront reprogrammés à la fin de l'installation
  if (synchro.compte) {
    synchro.effacementVoulu = true; // demandé et confirmé : l'effacement peut partir dans le compte
    delete synchro.effacementLu;
    ecrireSynchro();
    // Les rappels déjà programmés parlaient de l'ancien programme
    client.from('notif_prevues').delete().is('envoyee', null).then(() => {}, () => {});
  }
  installation = null;
  plisOuverts.clear();
  sauver();
  appliquerTheme();
  history.replaceState(null, '', '#profil');
  afficher(); // sans profil, l'écran Profil lance l'installation à l'étape 1
  window.scrollTo(0, 0);
}

function ouvrirRecommencer() {
  const liste = (textes) => `<ul class="liste-points">${textes.map((t) => `<li>${t}</li>`).join('')}</ul>`;
  const form = ouvrirPanneau('Recommencer l’installation', `
    <h3 class="titre-liste">Ce qui sera effacé</h3>
    ${liste(['Ton profil, ton objectif, tes paliers et tes phases', 'Tes repas et tes pesées', 'Tes séances, tes semaines de sport et tes records', 'Tes menus et ta liste de courses', 'Ta flamme'])}
    <h3 class="titre-liste">Ce qui est gardé</h3>
    ${liste([
    ...(synchro.compte ? ['Ton compte et ta conversation avec le coach', 'Ta connexion et ton historique Whoop'] : []),
    'Tes aliments perso, tes compléments et tes favoris', 'Tes plats enregistrés', 'Tes réglages de notifications, des messages du coach et ton thème',
    'Tes allergies et tes aliments refusés', 'Tes tournois à venir'])}
    <p class="texte">${synchro.compte ? 'L’effacement vaut pour ce téléphone, ton compte et tes autres appareils. ' : ''}On ne peut pas revenir en arrière.</p>
    <label class="champ">Tape ${MOT_RECOMMENCER} pour confirmer
      <input class="saisie" name="mot" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false">
    </label>
    <button class="bouton danger" type="submit" disabled>Effacer et recommencer</button>`);
  const bouton = form.querySelector('[type="submit"]');
  const ok = () => form.mot.value.trim().toUpperCase() === MOT_RECOMMENCER;
  form.addEventListener('input', () => { bouton.disabled = !ok(); });
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!ok() || bouton.disabled) return;
    bouton.disabled = true;
    document.getElementById('feuille').close();
    recommencerInstallation();
  });
}
