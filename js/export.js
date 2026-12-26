// ============================================================
// export.js : « Exporter mes données » (Profil › Données)
// ============================================================
// Un fichier JSON avec tout ce que le compte contient, lu dans Supabase avec TA connexion :
// la base ne donne que tes lignes (RLS), et on redemande en plus « seulement les miennes ».
// Une table illisible = pas de fichier du tout : un export incomplet serait trompeur.

// Chaque table : son ordre de lecture (pour n'oublier aucune ligne entre deux pages) et ses colonnes
const TABLES_EXPORT = {
  profils: { ordre: ['user_id'] },
  lignes_repas: { ordre: ['id'] },
  pesees: { ordre: ['jour'] },
  plats: { ordre: ['id'] },
  favoris: { ordre: ['aliment_id'] },
  aliments_perso: { ordre: ['id'] },
  seances_sport: { ordre: ['id'] },
  semaines_sport: { ordre: ['lundi'] },
  whoop_donnees: { ordre: ['type', 'whoop_id'] },
  coach_messages: { ordre: ['cree_le', 'id'] },
  notif_prevues: { ordre: ['cle'] },
  // Sans l'adresse ni les clés du téléphone : elles permettraient de lui envoyer des notifications
  notif_abonnements: { ordre: ['endpoint'], colonnes: 'fuseau, modifie_le' }
};
const CONTENU_EXPORT = {
  profils: 'Profil, objectif, réglages, menus, allergies, tournois',
  lignes_repas: 'Aliments notés, jour par jour',
  pesees: 'Pesées (kg)',
  plats: 'Plats enregistrés',
  favoris: 'Aliments favoris',
  aliments_perso: 'Aliments ajoutés à la main',
  seances_sport: 'Séances faites',
  semaines_sport: 'Semaines de sport prévues',
  whoop_donnees: 'Données copiées depuis Whoop',
  coach_messages: 'Conversation avec le coach',
  notif_prevues: 'Rappels programmés ou envoyés',
  notif_abonnements: 'Téléphones qui reçoivent les rappels (sans leurs clés techniques)'
};

async function lireTableExport(table, uid) {
  const { ordre, colonnes = '*' } = TABLES_EXPORT[table];
  const lignes = [];
  for (let debut = 0; ; debut += 1000) { // Supabase renvoie 1 000 lignes au plus à la fois
    let demande = client.from(table).select(colonnes).eq('user_id', uid);
    ordre.forEach((c) => { demande = demande.order(c); });
    const { data, error } = await demande.range(debut, debut + 999);
    if (error) throw error;
    data.forEach(({ user_id: _moi, ...ligne }) => lignes.push(ligne)); // l'identifiant est donné une fois, en haut
    if (data.length < 1000) return lignes;
  }
}

async function preparerExport() {
  await envoyer(); // les derniers changements de ce téléphone d'abord
  if (nombreEnAttente()) throw new Error('attente');
  const { data, error } = await client.auth.getUser(); // le serveur confirme qui est connecté
  if (error || !data.user || data.user.id !== synchro.compte?.id) throw new Error('connexion');
  const noms = Object.keys(TABLES_EXPORT);
  const tables = await Promise.all(noms.map((nom) => lireTableExport(nom, data.user.id)));
  const donnees = Object.fromEntries(noms.map((nom, i) => [nom, tables[i]]));
  return {
    application: 'Coach', version: VERSION_APPLI, exporte_le: new Date().toISOString(),
    compte: { id: data.user.id, email: data.user.email, cree_le: data.user.created_at },
    contenu: Object.fromEntries(noms.map((nom, i) => [nom, { description: CONTENU_EXPORT[nom], lignes: tables[i].length }])),
    donnees
  };
}

// iPhone : la feuille de partage (« Enregistrer dans Fichiers »). Ordinateur : un téléchargement.
async function enregistrerExport(fichier) {
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [fichier] })) {
    try { await navigator.share({ files: [fichier] }); return true; } catch (e) {
      if (e.name === 'AbortError') return false; // feuille fermée sans rien choisir
    }
  }
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(fichier);
  lien.download = fichier.name;
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(lien.href), 60000);
  return true;
}

function ouvrirExport() {
  const form = ouvrirPanneau('Exporter mes données', `
    <p class="texte">Un fichier avec tout ce que contient ton compte : profil, repas, pesées, séances, menus, conversation avec le coach et données Whoop.</p>
    <p class="discret">Il contient des données de santé : range-le dans un endroit privé et ne le partage pas.</p>
    <p class="discret" data-export-etat role="status"></p>
    <div class="erreurs" role="alert"></div>
    <button class="bouton" type="submit">Préparer le fichier</button>`);
  const bouton = form.querySelector('[type="submit"]');
  const etatExport = form.querySelector('[data-export-etat]');
  const erreurs = form.querySelector('.erreurs');
  let fichier = null;
  // Deux touchers : Safari n'ouvre la feuille de partage que juste après un toucher
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (bouton.disabled) return;
    erreurs.textContent = '';
    bouton.disabled = true;
    if (!fichier) {
      bouton.textContent = 'Préparation…';
      try {
        const contenu = await preparerExport();
        fichier = new File([JSON.stringify(contenu, null, 2)], `coach-export-${cleDuJour()}.json`, { type: 'application/json' });
        const total = Object.values(contenu.contenu).reduce((t, x) => t + x.lignes, 0);
        etatExport.textContent = `Fichier prêt : ${fmt(total)} lignes, ${fmt(Math.max(1, Math.round(fichier.size / 1024)))} Ko.`;
      } catch (e) {
        erreurs.textContent = e.message === 'attente' ? 'Des changements de ce téléphone ne sont pas encore dans ton compte. Réessaie quand le Profil affiche « Synchronisé ».'
          : e.message === 'connexion' ? 'Ta connexion a expiré. Reconnecte-toi, puis réessaie.'
            : 'Toutes tes données n’ont pas pu être lues, donc aucun fichier n’a été créé. Réessaie avec du réseau.';
      }
    } else if (await enregistrerExport(fichier)) etatExport.textContent = 'C’est fait. Vérifie que le fichier est bien là où tu l’as rangé.';
    bouton.disabled = false;
    bouton.textContent = fichier ? 'Enregistrer le fichier' : 'Préparer le fichier';
  });
}
