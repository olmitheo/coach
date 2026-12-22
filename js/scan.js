// ============================================================
// scan.js : le scan du code-barres d'un produit emballé
// ============================================================
// La lecture : ZXing (@zxing/browser), chargé depuis jsDelivr au premier scan seulement.
// La version est fixée et l'empreinte (integrity) vérifiée : si le fichier du CDN changeait,
// le navigateur refuserait de l'exécuter.
// Les infos : Open Food Facts (API publique, sans clé). Seul le code-barres est envoyé.

const ZXING_URL = 'https://cdn.jsdelivr.net/npm/@zxing/browser@0.2.1/umd/zxing-browser.min.js';
const ZXING_EMPREINTE = 'sha256-BmvDTt/N1KM/CWSu7JZ3UqDeocyvNuWOMZrJ/LUHD2o=';
let chargementZXing = null;

function chargerZXing() {
  if (window.ZXingBrowser) return Promise.resolve(window.ZXingBrowser);
  if (!chargementZXing) {
    chargementZXing = new Promise((ok, echec) => {
      const s = document.createElement('script');
      s.src = ZXING_URL;
      s.integrity = ZXING_EMPREINTE;
      s.crossOrigin = 'anonymous';
      s.onload = () => ok(window.ZXingBrowser);
      s.onerror = () => { chargementZXing = null; s.remove(); echec(new Error('zxing')); };
      document.head.appendChild(s);
    });
  }
  return chargementZXing;
}

// Lance la caméra arrière et lit les codes-barres de produits (EAN, UPC).
// Renvoie de quoi l'arrêter. surCode(code) est appelé une seule fois.
async function demarrerScan(video, surCode) {
  const Z = await chargerZXing();
  const lecteur = new Z.BrowserMultiFormatOneDReader();
  let fini = false;
  const controles = await lecteur.decodeFromConstraints(
    { video: { facingMode: { ideal: 'environment' } }, audio: false },
    video,
    (resultat) => {
      if (!resultat || fini) return;
      const code = resultat.getText();
      if (!/^\d{8,14}$/.test(code)) return; // pas un code de produit
      fini = true;
      controles.stop();
      surCode(code);
    }
  );
  return () => { fini = true; controles.stop(); };
}

// Un code-barres tapé à la main : 8 à 14 chiffres (EAN-8, UPC-A, EAN-13…)
function lireCodeBarres(texte) {
  const code = String(texte || '').replace(/\D/g, '');
  return code.length >= 8 && code.length <= 14 ? code : null;
}

// Un produit déjà gardé dans les aliments perso : le même code le retrouve directement
// Un aliment créé à la main ou recopié : ce qui est impossible est refusé. Répond le problème, ou null.
function erreurAliment(v) {
  if (!v.nom || v.kcal === null) return 'Indique au moins le nom et les calories.';
  if (v.kcal < 0 || v.kcal > 900) return 'Les calories pour 100 g doivent être entre 0 et 900.';
  const macros = ['p', 'g', 'l'].map((k) => v[k] || 0);
  if (macros.some((x) => x < 0 || x > 100)) return 'Protéines, glucides et lipides : entre 0 et 100 g.';
  if (macros.reduce((t, x) => t + x, 0) > 101) return 'Protéines, glucides et lipides dépassent 100 g pour 100 g : vérifie l’étiquette.';
  return null;
}
// Supprime un de mes aliments. S'il est dans un repas ou un plat, il reste caché pour que les anciens totaux restent justes.
function supprimerAliment(aliment) {
  const id = aliment.id;
  const utilise = Object.values(etat.journal).some((j) => REPAS.some((r) => (j[r.id] || []).some((l) => l.alimentId === id)))
    || etat.plats.some((p) => p.lignes.some((l) => l.alimentId === id));
  if (utilise) aliment.supprime = true;
  else etat.aliments = etat.aliments.filter((a) => a.id !== id);
  etat.favoris = etat.favoris.filter((x) => x !== id);
  etat.recents = etat.recents.filter((r) => r.alimentId !== id);
}
function alimentParCode(code) {
  const sans0 = (c) => c.replace(/^0+/, ''); // un UPC-A lu comme EAN-13 a un 0 de plus devant
  return mesAliments().find((a) => a.code && sans0(a.code) === sans0(code)) || null;
}

// La fiche d'Open Food Facts, ramenée à ce dont l'appli a besoin.
// Renvoie null si le produit n'y est pas ; lève une erreur si le réseau ne répond pas.
async function produitOpenFoodFacts(code) {
  const champs = 'code,product_name,product_name_fr,brands,image_front_small_url,image_front_url,nutriments,serving_size,serving_quantity,quantity,categories_tags';
  const reponse = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${champs}`);
  if (reponse.status === 404) return null;
  if (!reponse.ok) throw new Error('reseau');
  const d = await reponse.json();
  if (d.status !== 1 || !d.product) return null;
  const p = d.product;
  const n = p.nutriments || {};
  const nombre = (v) => (v === undefined || v === null || v === '' || Number.isNaN(Number(v)) ? null : Math.round(Number(v) * 10) / 10);
  let kcal = nombre(n['energy-kcal_100g']);
  let depuisKj = false;
  if (kcal === null && nombre(n['energy-kj_100g']) !== null) { kcal = Math.round(nombre(n['energy-kj_100g']) / 4.184); depuisKj = true; }
  const type = typeProduit(p);
  // Une boisson sans portion indiquée : la canette ou la petite bouteille entière
  const portionG = nombre(p.serving_quantity) || (type === 'boisson' ? volumePaquet(p.quantity) : null);
  return {
    code, type,
    nom: (p.product_name_fr || p.product_name || '').trim(),
    marque: (p.brands || '').split(',')[0].trim(),
    image: p.image_front_small_url || p.image_front_url || '',
    kcal: kcal === null ? null : Math.round(kcal),
    p: nombre(n.proteins_100g),
    g: nombre(n.carbohydrates_100g),
    l: nombre(n.fat_100g),
    depuisKj,
    portion: portionG > 0 ? { g: portionG, texte: (p.serving_size || '').trim() } : null
  };
}

// Boisson, complément ou aliment ? D'après les catégories d'Open Food Facts (modifiable ensuite)
function typeProduit(p) {
  const c = p.categories_tags || [];
  if (c.some((x) => /^en:(.*-)?(dietary-supplements|bodybuilding-supplements|protein-powders|protein-bars|whey-proteins?|creatine)/.test(x))) return 'complement';
  const enPoids = /\d\s*(g|kg)\b/i.test(p.quantity || ''); // une poudre à diluer se pèse
  if (!enPoids && c.some((x) => /^en:(beverages|milks|plant-based-milk-alternatives|plant-milks)$/.test(x))) return 'boisson';
  return null;
}
// « 33 cl » -> 330 ; rien au-delà de 50 cl, ni pour un lot (« 6 x 33 cl »)
function volumePaquet(texte) {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*(ml|cl|l)\b/i.exec(texte || '');
  if (!m) return null;
  const ml = Number(m[1].replace(',', '.')) * { ml: 1, cl: 10, l: 1000 }[m[2].toLowerCase()];
  return ml > 0 && ml <= 500 ? ml : null;
}

// La portion du paquet devient une unité : « 1 barre (40 g) » -> une barre de 40 g
function unitePortion(g, texte) {
  if (!(g > 0)) return null;
  const m = /^\s*1\s+([a-zà-ÿ’' -]{2,20}?)\s*(\(|=|de\s|\d|$)/i.exec(texte || '');
  const nom = m && !/^(portion|serving|g|gr|ml)$/i.test(m[1].trim()) ? m[1].trim().toLowerCase() : 'portion';
  const pluriel = /[sxz]$/.test(nom) ? nom : nom.replace(/^(\S+)/, '$1s');
  return { cle: 'portion', un: nom, plusieurs: pluriel, g };
}

// Les contrôles avant d'enregistrer : valeurs manquantes ou incohérentes.
// Renvoie la liste des remarques (vide si tout paraît juste).
function remarquesValeurs(v, type) {
  const r = [];
  const noms = { kcal: 'les calories', p: 'les protéines', g: 'les glucides', l: 'les lipides' };
  const manquent = Object.keys(noms).filter((k) => v[k] === null || v[k] === undefined);
  if (manquent.length) r.push(`Il manque ${manquent.map((k) => noms[k]).join(', ')}.`);
  if (Object.keys(noms).some((k) => v[k] < 0)) r.push('Une valeur est négative.');
  if (v.depuisKj) r.push('Les calories ont été calculées à partir des kJ.');
  if (!manquent.length) {
    const calcul = v.p * 4 + v.g * 4 + v.l * 9;
    const ecart = Math.abs(v.kcal - calcul);
    // Dans une boisson, les kcal en plus peuvent venir de l'alcool : ce n'est pas une erreur
    if (ecart > Math.max(25, 0.15 * Math.max(v.kcal, calcul)) && !(type === 'boisson' && v.kcal > calcul)) {
      r.push(`Les calories (${fmt(v.kcal)} kcal) ne collent pas avec protéines × 4 + glucides × 4 + lipides × 9 (environ ${fmt(Math.round(calcul))} kcal).`);
    }
    if (v.p + v.g + v.l > 101) r.push('Protéines, glucides et lipides font plus de 100 g pour 100 g.');
  }
  if (v.kcal > 900) r.push('Plus de 900 kcal pour 100 g, c’est impossible.');
  return r;
}
