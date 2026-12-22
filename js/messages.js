// ============================================================
// messages.js : les messages de l'appli (à la place des alertes de Safari)
// ============================================================
// informer(titre, texte)            : un message avec un seul bouton
// demander(titre, texte, options)   : une question ; répond true (accepté) ou false
// Les deux s'utilisent avec « await ». Le message s'ouvre par-dessus tout, même par-dessus
// un panneau déjà ouvert. Une ligne vide dans le texte = un nouveau paragraphe.

let fermerMessage = null; // la fonction qui répond au message ouvert

function ouvrirMessage(titre, texte, boutons) {
  if (fermerMessage) fermerMessage(false); // un seul message à la fois
  const boite = document.getElementById('message');
  boite.innerHTML = `
    <h2 class="grand" id="message-titre">${echapper(titre)}</h2>
    ${String(texte || '').split('\n\n').filter(Boolean).map((p) => `<p class="texte">${echapper(p).replace(/\n/g, '<br>')}</p>`).join('')}
    <div class="message-boutons">${boutons.map((b) => `<button class="bouton${b.style ? ` ${b.style}` : ''}" type="button" data-reponse="${b.valeur ? '1' : ''}">${echapper(b.nom)}</button>`).join('')}</div>`;
  return new Promise((repondre) => {
    fermerMessage = (valeur) => {
      fermerMessage = null;
      boite.oncancel = null;
      boite.onclick = null;
      if (boite.open) boite.close();
      repondre(valeur);
    };
    boite.oncancel = (e) => { e.preventDefault(); fermerMessage(false); }; // touche Échap
    boite.onclick = (e) => {
      const b = e.target.closest('[data-reponse]');
      if (b) fermerMessage(b.dataset.reponse === '1');
      else if (e.target === boite && boutons.length === 1) fermerMessage(false); // toucher à côté
    };
    boite.showModal();
  });
}
function informer(titre, texte, bouton = 'Compris') {
  return ouvrirMessage(titre, texte, [{ nom: bouton, valeur: true }]);
}
// options : oui et non (le texte des boutons), danger (action qui efface quelque chose)
function demander(titre, texte, { oui = 'Confirmer', non = 'Annuler', danger = false } = {}) {
  return ouvrirMessage(titre, texte, [
    { nom: oui, valeur: true, style: danger ? 'danger' : '' },
    { nom: non, valeur: false, style: 'secondaire' }
  ]);
}

// La petite icône « i » : l'explication s'ouvre dans un message, au lieu d'être affichée en permanence
function boutonInfo(titre, texte) {
  return `<button class="info" type="button" data-aide="${echapper(titre)}" data-aide-texte="${echapper(texte)}" aria-label="Explication : ${echapper(titre)}">i</button>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-aide]');
  if (b) informer(b.dataset.aide, b.dataset.aideTexte);
});

// ----- Une partie repliable : « Voir le détail », avec un aperçu en gris -----
// On retient ce qui est ouvert, pour que l'écran puisse se redessiner sans tout refermer.
const plisOuverts = new Set();
function htmlPli(cle, titre, apercu, contenu) {
  return `
    <details class="pli pli-detail" data-pli="${cle}" ${plisOuverts.has(cle) ? 'open' : ''}>
      <summary><span class="pli-titre"><span>${titre}</span>${apercu ? `<span class="pli-noms">${echapper(apercu)}</span>` : ''}</span></summary>
      ${contenu}
    </details>`;
}
document.addEventListener('toggle', (e) => { // cet événement ne remonte pas, d'où « true »
  const pli = e.target.dataset && e.target.dataset.pli;
  if (pli) plisOuverts[e.target.open ? 'add' : 'delete'](pli);
}, true);
