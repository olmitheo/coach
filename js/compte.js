// ============================================================
// compte.js : se connecter, créer un compte, mot de passe oublié
// ============================================================
// Connexion par email + mot de passe : c'est ce qui marche le mieux quand l'appli
// est ajoutée à l'écran d'accueil de l'iPhone (un lien reçu par email s'ouvrirait dans Safari).

let modeConnexion = 'connexion'; // 'connexion', 'inscription', 'oubli' ou 'nouveau'
let messageConnexion = '';       // message affiché après une action (email envoyé…)

// Adresse de l'appli, où renvoient les liens reçus par email
function adresseAppli() { return location.origin + location.pathname; }

// Messages d'erreur de Supabase, en français
function texteErreurCompte(erreur) {
  const codes = {
    invalid_credentials: 'Email ou mot de passe incorrect.',
    email_not_confirmed: 'Confirme d’abord ton email : clique sur le lien reçu, puis reviens te connecter.',
    user_already_exists: 'Un compte existe déjà avec cet email. Connecte-toi.',
    email_exists: 'Un compte existe déjà avec cet email. Connecte-toi.',
    weak_password: 'Mot de passe trop faible : 8 caractères au moins, avec des lettres et des chiffres.',
    same_password: 'Choisis un mot de passe différent de l’ancien.',
    over_email_send_rate_limit: 'Trop d’emails envoyés. Réessaie dans un moment.',
    over_request_rate_limit: 'Trop d’essais. Réessaie dans un moment.',
    signup_disabled: 'Les inscriptions sont fermées. Si tu as déjà un compte, connecte-toi.',
    email_address_invalid: 'Cette adresse email n’est pas valable.'
  };
  if (codes[erreur.code]) return codes[erreur.code];
  if (!navigator.onLine || /fetch|network/i.test(erreur.message || '')) return 'Pas de connexion internet. Réessaie quand le réseau revient.';
  if (/invalid login/i.test(erreur.message || '')) return codes.invalid_credentials;
  return `Erreur : ${erreur.message}`;
}

const ecranConnexion = {
  html() {
    const m = modeConnexion;
    const titres = {
      connexion: 'Connexion',
      inscription: 'Créer un compte',
      oubli: 'Mot de passe oublié',
      nouveau: 'Nouveau mot de passe'
    };
    const intro = {
      connexion: connexionPerdue && m === 'connexion'
        ? 'Ta session a expiré. Reconnecte-toi : tes données sont toujours sur ce téléphone.'
        : 'Connecte-toi pour sauvegarder tes repas et tes pesées en ligne, et les retrouver sur un autre appareil.',
      inscription: 'Ton compte garde une copie de tes données en ligne. Elles restent privées : toi seul peux les lire.',
      oubli: 'Indique ton email : tu recevras un lien pour choisir un nouveau mot de passe.',
      nouveau: 'Choisis ton nouveau mot de passe.'
    };
    const boutons = { connexion: 'Se connecter', inscription: 'Créer mon compte', oubli: 'Recevoir le lien', nouveau: 'Enregistrer' };
    const avecEmail = m !== 'nouveau';
    const avecMotDePasse = m !== 'oubli';

    return `
      <header class="entete"><h1>${titres[m]}</h1></header>
      <p class="texte">${intro[m]}</p>
      <form class="formulaire-compte" id="form-compte" novalidate>
        ${avecEmail ? `
        <label class="champ">Email
          <input class="saisie" type="email" name="email" autocomplete="email" autocapitalize="off" spellcheck="false" inputmode="email" required>
        </label>` : ''}
        ${avecMotDePasse ? `
        <label class="champ"><span>Mot de passe${m === 'connexion' ? '' : ' <span class="discret">(8 caractères au moins)</span>'}</span>
          <input class="saisie" type="password" name="motdepasse" autocomplete="${m === 'connexion' ? 'current-password' : 'new-password'}" minlength="8" required>
        </label>` : ''}
        <div class="erreurs" id="erreur-compte" role="alert"></div>
        <p class="texte message-compte" id="message-compte" role="status">${messageConnexion}</p>
        <button class="bouton" type="submit">${boutons[m]}</button>
      </form>

      <div class="liens-compte">
        ${m === 'connexion' ? `
          <button class="lien" type="button" data-mode="oubli">Mot de passe oublié ?</button>
          <p class="texte">Pas encore de compte ? <button class="lien" type="button" data-mode="inscription">Créer un compte</button></p>` : ''}
        ${m === 'inscription' ? `<p class="texte">Déjà un compte ? <button class="lien" type="button" data-mode="connexion">Se connecter</button></p>` : ''}
        ${m === 'oubli' ? `<button class="lien" type="button" data-mode="connexion">Retour à la connexion</button>` : ''}
      </div>

      ${m !== 'nouveau' && !connexionPerdue ? `
      <section class="sans-compte">
        <button class="bouton secondaire" type="button" id="sans-compte">Continuer sans compte</button>
        <p class="discret">Tes données resteront seulement sur ce téléphone. Tu pourras te connecter plus tard depuis le Profil.</p>
      </section>` : ''}`;
  },

  brancher() {
    const form = document.getElementById('form-compte');
    const erreur = document.getElementById('erreur-compte');
    const message = document.getElementById('message-compte');
    const bouton = form.querySelector('button[type=submit]');

    document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
      modeConnexion = b.dataset.mode;
      messageConnexion = '';
      afficher();
    }));

    const sans = document.getElementById('sans-compte');
    if (sans) sans.addEventListener('click', () => {
      localStorage.setItem(CLE_SANS_COMPTE, '1');
      modeConnexion = 'connexion';
      messageConnexion = '';
      afficher();
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      erreur.textContent = '';
      message.textContent = '';
      const email = form.email ? form.email.value.trim() : '';
      const motdepasse = form.motdepasse ? form.motdepasse.value : '';
      if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { erreur.textContent = 'Indique une adresse email valable.'; return; }
      if (form.motdepasse && modeConnexion !== 'connexion' && motdepasse.length < 8) { erreur.textContent = 'Le mot de passe doit faire 8 caractères au moins.'; return; }
      if (form.motdepasse && !motdepasse) { erreur.textContent = 'Indique ton mot de passe.'; return; }

      bouton.disabled = true;
      try {
        if (modeConnexion === 'connexion') {
          const { data, error } = await client.auth.signInWithPassword({ email, password: motdepasse });
          if (error) throw error;
          messageConnexion = '';
          await apresConnexion(data.user);
          verifierWhoopApresConnexion(); // le Whoop déjà relié au compte apparaît tout de suite ici
        } else if (modeConnexion === 'inscription') {
          const { data, error } = await client.auth.signUp({ email, password: motdepasse, options: { emailRedirectTo: adresseAppli() } });
          if (error) throw error;
          if (data.session) {
            await apresConnexion(data.user);
          verifierWhoopApresConnexion(); // le Whoop déjà relié au compte apparaît tout de suite ici
          } else {
            modeConnexion = 'connexion';
            messageConnexion = `Un email de confirmation a été envoyé à ${echapper(email)}. Clique sur le lien qu’il contient, puis reviens ici pour te connecter.`;
            afficher();
          }
        } else if (modeConnexion === 'oubli') {
          const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: adresseAppli() });
          if (error) throw error;
          message.textContent = `Si un compte existe pour ${email}, un lien vient de lui être envoyé. Ouvre-le sur ce téléphone.`;
        } else if (modeConnexion === 'nouveau') {
          const { data, error } = await client.auth.updateUser({ password: motdepasse });
          if (error) throw error;
          modeConnexion = 'connexion';
          await apresConnexion(data.user);
          verifierWhoopApresConnexion(); // le Whoop déjà relié au compte apparaît tout de suite ici
        }
      } catch (err) {
        erreur.textContent = texteErreurCompte(err);
      } finally {
        if (document.body.contains(bouton)) bouton.disabled = false;
      }
    });
  }
};

// ----- Première connexion : que faire des données déjà sur le téléphone ? -----
function resumeDonnees(e) {
  const repas = Object.values(e.journal).reduce((n, jour) => n + REPAS.reduce((m, r) => m + (jour[r.id] || []).length, 0), 0);
  const morceaux = [];
  if (e.profil) morceaux.push('ton profil');
  morceaux.push(`${repas} aliment${repas > 1 ? 's' : ''} noté${repas > 1 ? 's' : ''}`);
  morceaux.push(`${e.pesees.length} pesée${e.pesees.length > 1 ? 's' : ''}`);
  if (e.plats.length) morceaux.push(`${e.plats.length} plat${e.plats.length > 1 ? 's' : ''}`);
  return morceaux.join(', ');
}

const ecranRecuperation = {
  html() {
    const c = choixRecuperation;
    if (c.compteVide) {
      return `
        <header class="entete"><h1>Tes données</h1></header>
        <p class="texte">Ce téléphone contient déjà des données : ${resumeDonnees(etat)}.</p>
        <p class="texte">Veux-tu les envoyer dans ton compte (${echapper(c.compte.email)}) ? Tu ne perdras rien, et elles seront sauvegardées en ligne.</p>
        <button class="bouton" type="button" id="envoyer-telephone">Envoyer mes données dans mon compte</button>
        <button class="bouton secondaire" type="button" id="annuler-recuperation">Pas maintenant</button>
        <p class="discret">« Pas maintenant » te déconnecte : tes données restent sur ce téléphone, sans compte.</p>`;
    }
    return `
      <header class="entete"><h1>Tes données</h1></header>
      <p class="texte">Ton compte et ce téléphone contiennent chacun des données. Lesquelles veux-tu garder ?</p>
      <section class="carte">
        <h2>Dans ton compte</h2>
        <p class="texte">${resumeDonnees(c.etatCompte)}</p>
        <button class="bouton" type="button" id="garder-compte">Garder les données du compte</button>
      </section>
      <section class="carte">
        <h2>Sur ce téléphone</h2>
        <p class="texte">${resumeDonnees(etat)}</p>
        <button class="bouton secondaire" type="button" id="envoyer-telephone">Garder celles du téléphone</button>
      </section>
      <button class="bouton secondaire" type="button" id="annuler-recuperation">Annuler et me déconnecter</button>`;
  },

  brancher() {
    const c = choixRecuperation;
    document.getElementById('envoyer-telephone').addEventListener('click', async () => {
      if (!c.compteVide && !await demander('Garder les données du téléphone ?', 'Les données actuelles de ton compte seront remplacées par celles de ce téléphone. Cette action est définitive.', { oui: 'Remplacer', danger: true })) return;
      envoyerDonneesTelephone();
    });
    const garder = document.getElementById('garder-compte');
    if (garder) garder.addEventListener('click', async () => {
      if (!await demander('Garder les données du compte ?', 'Les données de ce téléphone seront remplacées par celles de ton compte. Cette action est définitive.', { oui: 'Remplacer', danger: true })) return;
      garderDonneesCompte();
    });
    document.getElementById('annuler-recuperation').addEventListener('click', async () => {
      choixRecuperation = null;
      await desabonnerCeTelephone(); // avant de fermer la session
      await client.auth.signOut({ scope: 'local' });
      localStorage.setItem(CLE_SANS_COMPTE, '1'); // les données restent sur le téléphone
      afficher();
    });
  }
};

// ----- La copie du téléphone est perdue ou abîmée : on la recharge depuis le compte -----
const ecranRecharge = {
  html() {
    return `
      <header class="entete"><h1>Tes données</h1></header>
      <p class="texte" role="status">${derniereErreur ? 'Impossible de joindre ton compte pour le moment. Tes données y sont en sécurité.' : 'Je récupère tes données dans ton compte…'}</p>
      <button class="bouton" type="button" id="recharger-compte">Réessayer</button>`;
  },
  brancher() {
    document.getElementById('recharger-compte').addEventListener('click', async (ev) => {
      ev.target.disabled = true;
      await recevoir();
      afficher();
    });
  }
};

// ----- Le bloc « Compte » du Profil -----
function htmlCompte() {
  if (!client) return '';
  if (!synchro.compte) {
    return `
      <p class="discret">Tes données restent sur ce téléphone. Connecte-toi pour les sauvegarder en ligne.</p>
        <button class="bouton secondaire" type="button" id="se-connecter">Se connecter ou créer un compte</button>`;
  }
  return `
    <div class="liste"><div class="ligne"><span>Connecté</span><span class="valeur">${echapper(synchro.compte.email)}</span></div></div>
      <p class="discret" id="etat-synchro" role="status">${texteSynchro()}</p>
      <button class="bouton secondaire" type="button" id="se-deconnecter">Se déconnecter</button>
      <button class="lien-discret" type="button" id="supprimer-compte">Supprimer mon compte</button>`;
}

function brancherCompte() {
  const connecter = document.getElementById('se-connecter');
  if (connecter) connecter.addEventListener('click', () => {
    localStorage.removeItem(CLE_SANS_COMPTE);
    modeConnexion = 'connexion';
    afficher();
    window.scrollTo(0, 0);
  });
  const deconnecter = document.getElementById('se-deconnecter');
  if (deconnecter) deconnecter.addEventListener('click', seDeconnecter);
  const supprimer = document.getElementById('supprimer-compte');
  if (supprimer) supprimer.addEventListener('click', ouvrirSuppressionCompte);
}

async function demanderSuppression(sansWhoop = false) {
  const { data, error } = await client.functions.invoke('compte', { body: { action: 'supprimer', confirmation: 'SUPPRIMER', sansWhoop } });
  if (!error) return data || {};
  try { return await error.context.json(); } catch (e) { return {}; }
}

// ----- Supprimer son compte : définitif, il faut taper SUPPRIMER -----
function ouvrirSuppressionCompte() {
  const form = ouvrirPanneau('Supprimer mon compte', `
    <p class="texte">Ton compte et toutes tes données en ligne seront effacés pour toujours : profil, repas, pesées, séances, menus, conversation avec le coach et données Whoop. Ce téléphone sera vidé aussi. On ne peut pas revenir en arrière.</p>
    <p class="discret">Pour garder ton compte et repartir de zéro, utilise plutôt « Recommencer l’installation ».</p>
    <label class="champ">Tape SUPPRIMER pour confirmer
      <input class="saisie" name="mot" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false">
    </label>
    <div class="erreurs" role="alert"></div>
    <button class="bouton danger" type="submit" disabled>Supprimer définitivement</button>`);
  const bouton = form.querySelector('[type="submit"]');
  const ok = () => form.mot.value.trim().toUpperCase() === 'SUPPRIMER';
  form.addEventListener('input', () => { bouton.disabled = !ok(); });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!ok() || bouton.disabled) return;
    bouton.disabled = true;
    bouton.textContent = 'Suppression…';
    try {
      // Le serveur retire l'accès chez Whoop, puis supprime le compte. Si Whoop ne répond pas, rien n'est supprimé.
      let r = await demanderSuppression();
      if (r.erreur === 'whoop') {
        if (!await demander('Whoop ne répond pas', 'L’accès à ton Whoop n’a pas pu être retiré. Ton compte n’est pas supprimé.\n\nTu peux annuler et réessayer plus tard, ou supprimer quand même : il faudra alors retirer l’accès de Coach toi-même, dans ton compte Whoop.', { oui: 'Supprimer quand même', danger: true })) {
          bouton.disabled = false;
          bouton.textContent = 'Supprimer définitivement';
          return;
        }
        r = await demanderSuppression(true);
      }
      if (!r.supprime) throw new Error('indisponible');
      // « whoop » absent : le serveur n'est pas encore à jour, on ne sait pas si l'accès a été retiré
      const accesRestant = r.whoop === 'non_retire' || (!r.whoop && cacheWhoop.connecte);
      await desabonnerCeTelephone();
      await client.auth.signOut({ scope: 'local' }).catch(() => {});
      document.getElementById('feuille').close();
      quitterCompte();
      informer('Compte supprimé', `Ton compte et tes données ont été effacés.${accesRestant ? '\n\nPense à retirer l’accès de Coach dans ton compte Whoop.' : ''}`);
    } catch (e) {
      form.querySelector('.erreurs').textContent = 'La suppression n’a pas marché : ton compte est toujours là (ton Whoop a pu être déconnecté). Réessaie avec du réseau.';
      bouton.disabled = false;
      bouton.textContent = 'Supprimer définitivement';
    }
  });
}
