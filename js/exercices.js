// ============================================================
// exercices.js : la base d'exercices (49), avec leurs équivalents
// ============================================================
// Pour chaque exercice :
//   cat      : haut, bas, gainage, cardio ou mobilite
//   mvt      : le type de mouvement (pour remplacer un exercice bloqué par un proche)
//   lieux    : où il se fait tel quel (salle, maison sans matériel, dehors)
//   nomPar   : son nom selon le lieu, s'il change (« Fentes marchées avec haltères » en salle)
//   equiv    : ce qui le remplace ailleurs : l'identifiant d'un autre exercice,
//              ou une variante { nom, execution }
//   niveau   : 1 simple et guidé (machines), 2 classique, 3 plus technique
//   execution: la bonne exécution ; detail : un conseil en plus pour les débutants
//   consigne : une règle de sécurité, toujours affichée
// « Maison sans matériel » : poids du corps, une chaise, une table solide, une marche, un sac à dos.
// « Dehors » : un parc, avec un banc et si possible une barre.

const LIEUX = {
  salle: { nom: 'Salle', detail: 'Machines, barres, haltères' },
  maison: { nom: 'Maison', detail: 'Sans matériel : chaise, table, sac à dos' },
  dehors: { nom: 'Dehors', detail: 'Un parc, un banc, une barre' }
};
const ORDRE_LIEUX = ['salle', 'dehors', 'maison'];

const CATEGORIES_EXERCICES = {
  haut: 'Muscu, haut du corps',
  bas: 'Muscu, bas du corps',
  gainage: 'Gainage',
  cardio: 'Cardio',
  mobilite: 'Mobilité et étirements'
};

const EXERCICES_LISTE = [
  // ----- Muscu, haut du corps -----
  { id: 'developpe-couche', nom: 'Développé couché', cat: 'haut', mvt: 'pousser', niveau: 2, lieux: ['salle'],
    muscles: 'Pectoraux, triceps, avant des épaules', equiv: { maison: 'pompes', dehors: 'pompes' },
    execution: 'Allongé sur le banc, pieds au sol, omoplates serrées. Descends la barre jusqu’au bas des pectoraux, coudes à environ 45°, puis pousse vers le haut.',
    detail: 'Garde les fesses posées sur le banc et ne fais pas rebondir la barre sur la poitrine. Au début, demande à quelqu’un de rester derrière toi.' },
  { id: 'chest-press', nom: 'Développé à la machine', cat: 'haut', mvt: 'pousser', niveau: 1, lieux: ['salle'],
    muscles: 'Pectoraux, triceps, avant des épaules', equiv: { maison: 'pompes', dehors: 'pompes' },
    execution: 'Règle le siège pour que les poignées soient au niveau du milieu de la poitrine. Pousse sans verrouiller les coudes, puis reviens lentement.',
    detail: 'La machine guide le mouvement : concentre-toi sur la respiration, souffle en poussant.' },
  { id: 'developpe-incline', nom: 'Développé incliné haltères', cat: 'haut', mvt: 'pousser', niveau: 2, lieux: ['salle'],
    muscles: 'Haut des pectoraux, épaules',
    equiv: {
      maison: { nom: 'Pompes pieds sur une chaise', execution: 'Pieds posés sur une chaise stable, mains au sol un peu plus larges que les épaules. Corps gainé, descends la poitrine vers le sol puis pousse.' },
      dehors: { nom: 'Pompes pieds sur un banc', execution: 'Pieds sur un banc, mains au sol un peu plus larges que les épaules. Corps gainé, descends la poitrine vers le sol puis pousse.' }
    },
    execution: 'Banc incliné à 30°, un haltère dans chaque main. Descends les haltères sur les côtés du haut de la poitrine, puis pousse en les rapprochant.',
    detail: 'Choisis des haltères légers au début : la stabilité vient avec la pratique.' },
  { id: 'pompes', nom: 'Pompes', cat: 'haut', mvt: 'pousser', niveau: 1, lieux: ['maison', 'dehors'],
    muscles: 'Pectoraux, triceps, gainage', equiv: { salle: 'developpe-couche' },
    execution: 'Mains un peu plus larges que les épaules, corps gainé en ligne droite des talons à la tête. Descends la poitrine près du sol, coudes à environ 45°, puis pousse.',
    detail: 'Trop difficile ? Fais-les genoux au sol ou mains sur une table : garde le dos bien droit.' },
  { id: 'dips', nom: 'Dips', cat: 'haut', mvt: 'pousser', niveau: 3, lieux: ['salle'],
    muscles: 'Triceps, bas des pectoraux',
    equiv: {
      maison: { nom: 'Dips sur une chaise', execution: 'Mains au bord d’une chaise stable, dos contre l’assise, jambes devant toi. Descends en pliant les coudes vers l’arrière jusqu’à 90°, puis remonte.' },
      dehors: { nom: 'Dips aux barres parallèles ou sur un banc', execution: 'Bras tendus sur les barres (ou mains au bord du banc). Descends en pliant les coudes jusqu’à 90°, buste légèrement penché, puis remonte.' }
    },
    execution: 'Bras tendus sur les barres, épaules basses. Descends en pliant les coudes jusqu’à 90°, buste légèrement penché vers l’avant, puis remonte.',
    detail: 'Si tu ressens une gêne à l’avant de l’épaule, descends moins bas.' },
  { id: 'tractions', nom: 'Tractions', cat: 'haut', mvt: 'tirer', niveau: 3, lieux: ['salle', 'dehors'],
    muscles: 'Dos (grand dorsal), biceps', equiv: { maison: 'rowing-table' },
    execution: 'Mains un peu plus larges que les épaules, paumes vers l’avant. Tire les coudes vers les côtés jusqu’à passer le menton au-dessus de la barre, puis redescends bras tendus.',
    detail: 'Pas encore de traction complète ? Saute pour monter et redescends le plus lentement possible.' },
  { id: 'tirage-vertical', nom: 'Tirage vertical à la poulie', cat: 'haut', mvt: 'tirer', niveau: 1, lieux: ['salle'],
    muscles: 'Dos, biceps', equiv: { maison: 'rowing-table', dehors: 'tractions' },
    execution: 'Assis, cuisses calées, mains un peu plus larges que les épaules. Tire la barre vers le haut de la poitrine en serrant les omoplates, puis remonte lentement.',
    detail: 'Ne te penche pas en arrière pour tricher : le buste reste presque droit.' },
  { id: 'rowing-haltere', nom: 'Rowing haltère un bras', cat: 'haut', mvt: 'tirer', niveau: 2, lieux: ['salle'],
    muscles: 'Dos, arrière des épaules',
    equiv: {
      maison: { nom: 'Rowing avec sac à dos', execution: 'Une main et un genou sur une chaise, dos plat. Tire le sac à dos chargé vers la hanche en gardant le coude près du corps, puis redescends lentement.' },
      dehors: 'rowing-table'
    },
    execution: 'Une main et un genou sur le banc, dos plat. Tire l’haltère vers la hanche, coude près du corps, puis redescends lentement.',
    detail: 'Le dos ne tourne pas : seul le bras bouge.' },
  { id: 'rowing-machine', nom: 'Rowing assis à la poulie basse', cat: 'haut', mvt: 'tirer', niveau: 1, lieux: ['salle'],
    muscles: 'Dos, biceps', equiv: { maison: 'rowing-table', dehors: 'rowing-table' },
    execution: 'Assis, genoux légèrement fléchis, dos droit. Tire la poignée vers le nombril en serrant les omoplates, puis tends les bras lentement.',
    detail: 'Garde la poitrine ouverte et le dos droit pendant tout le mouvement.' },
  { id: 'rowing-table', nom: 'Rowing sous une table', cat: 'haut', mvt: 'tirer', niveau: 1, lieux: ['maison', 'dehors'],
    nomPar: { dehors: 'Tractions australiennes (barre basse)' },
    muscles: 'Dos, biceps', equiv: { salle: 'rowing-machine' },
    execution: 'Allongé sous la table (ou sous une barre basse), mains au bord, corps gainé. Tire la poitrine vers le bord, puis redescends lentement.',
    detail: 'Plus tes pieds sont proches, plus c’est facile.',
    consigne: 'Uniquement avec une table solide qui ne bascule pas. Sinon, fais le rowing avec un sac à dos.' },
  { id: 'developpe-militaire', nom: 'Développé militaire haltères', cat: 'haut', mvt: 'epaules', niveau: 2, lieux: ['salle'],
    muscles: 'Épaules, triceps', equiv: { maison: 'pompes-piquees', dehors: 'pompes-piquees' },
    execution: 'Debout ou assis, haltères à hauteur des épaules. Pousse vers le haut sans cambrer le bas du dos, puis redescends lentement.',
    detail: 'Serre les fessiers et les abdos pour protéger le bas du dos.' },
  { id: 'pompes-piquees', nom: 'Pompes piquées', cat: 'haut', mvt: 'epaules', niveau: 2, lieux: ['maison', 'dehors'],
    muscles: 'Épaules, triceps', equiv: { salle: 'developpe-militaire' },
    execution: 'En V inversé, fesses hautes, mains au sol. Descends la tête vers le sol entre les mains en pliant les coudes, puis pousse.',
    detail: 'Commence avec les mains sur une chaise si c’est trop difficile.' },
  { id: 'elevations-laterales', nom: 'Élévations latérales', cat: 'haut', mvt: 'epaules', niveau: 1, lieux: ['salle'],
    muscles: 'Côté des épaules',
    equiv: {
      maison: { nom: 'Élévations latérales avec deux bouteilles d’eau', execution: 'Debout, une bouteille pleine dans chaque main. Monte les bras sur les côtés jusqu’à l’horizontale, coudes légèrement fléchis, puis redescends lentement.' },
      dehors: { nom: 'Élévations latérales avec deux bouteilles d’eau', execution: 'Debout, une bouteille pleine dans chaque main. Monte les bras sur les côtés jusqu’à l’horizontale, coudes légèrement fléchis, puis redescends lentement.' }
    },
    execution: 'Debout, un haltère léger dans chaque main. Monte les bras sur les côtés jusqu’à l’horizontale, coudes légèrement fléchis, puis redescends lentement.',
    detail: 'Prends léger : cet exercice se fait sans élan.' },
  { id: 'curl', nom: 'Curl biceps', cat: 'haut', mvt: 'bras', niveau: 1, lieux: ['salle'],
    muscles: 'Biceps',
    equiv: {
      maison: { nom: 'Curl avec sac à dos', execution: 'Debout, tiens le sac à dos chargé par la poignée. Plie les coudes pour le monter vers les épaules sans bouger les coudes, puis redescends lentement.' },
      dehors: { nom: 'Tractions mains vers soi', execution: 'Paumes tournées vers toi, mains à largeur d’épaules. Tire jusqu’à passer le menton au-dessus de la barre, puis redescends bras tendus.' }
    },
    execution: 'Debout, coudes collés au corps. Monte les haltères vers les épaules sans balancer le buste, puis redescends lentement.',
    detail: 'Si tu dois te balancer, la charge est trop lourde.' },
  { id: 'extension-triceps', nom: 'Extension triceps à la poulie', cat: 'haut', mvt: 'bras', niveau: 1, lieux: ['salle'],
    muscles: 'Triceps',
    equiv: {
      maison: { nom: 'Pompes serrées', execution: 'Mains sous les épaules, coudes le long du corps. Descends la poitrine vers le sol puis pousse, corps bien gainé.' },
      dehors: { nom: 'Dips sur un banc', execution: 'Mains au bord du banc, jambes devant toi. Descends en pliant les coudes vers l’arrière jusqu’à 90°, puis remonte.' }
    },
    execution: 'Face à la poulie haute, coudes collés au corps. Tends les bras vers le bas, puis remonte lentement jusqu’à 90°.',
    detail: 'Seuls les avant-bras bougent.' },
  { id: 'face-pull', nom: 'Face pull', cat: 'haut', mvt: 'tirer', niveau: 2, lieux: ['salle'],
    muscles: 'Arrière des épaules, posture (utile au padel)',
    equiv: {
      maison: { nom: 'Y-T-W allongé au sol', execution: 'Allongé sur le ventre, bras devant toi. Lève les bras en Y, puis en T, puis en W, en serrant les omoplates, 2 s à chaque position.' },
      dehors: { nom: 'Y-T-W allongé au sol', execution: 'Allongé sur le ventre (sur une serviette), bras devant toi. Lève les bras en Y, puis en T, puis en W, en serrant les omoplates, 2 s à chaque position.' }
    },
    execution: 'Poulie à hauteur du visage, corde en main. Tire vers le front en écartant les mains et en serrant les omoplates, puis reviens lentement.',
    detail: 'C’est un exercice de posture : prends léger et contrôle.' },

  // ----- Muscu, bas du corps -----
  { id: 'squat-barre', nom: 'Squat barre', cat: 'bas', mvt: 'squat', niveau: 2, lieux: ['salle'],
    muscles: 'Quadriceps, fessiers',
    equiv: {
      maison: { nom: 'Squat lent au poids du corps', execution: 'Pieds largeur d’épaules. Descends en 3 secondes, fesses en arrière, jusqu’à ce que les cuisses soient parallèles au sol, puis remonte. Pour plus de difficulté : squats sautés.' },
      dehors: { nom: 'Squat lent au poids du corps', execution: 'Pieds largeur d’épaules. Descends en 3 secondes, fesses en arrière, jusqu’à ce que les cuisses soient parallèles au sol, puis remonte. Pour plus de difficulté : squats sautés.' }
    },
    execution: 'Barre sur le haut du dos, pieds largeur d’épaules. Descends en poussant les fesses en arrière, dos droit, jusqu’à ce que les cuisses soient parallèles au sol, puis remonte.',
    detail: 'Les genoux suivent la direction des pieds et les talons restent au sol. Utilise les barres de sécurité du rack.' },
  { id: 'goblet-squat', nom: 'Squat gobelet', cat: 'bas', mvt: 'squat', niveau: 1, lieux: ['salle'],
    muscles: 'Quadriceps, fessiers', equiv: { maison: 'squat-barre', dehors: 'squat-barre' },
    execution: 'Un haltère tenu contre la poitrine. Descends en poussant les fesses en arrière, dos droit, coudes entre les genoux, puis remonte.',
    detail: 'C’est la meilleure façon d’apprendre le squat : le poids devant toi aide à garder le dos droit.' },
  { id: 'presse', nom: 'Presse à cuisses', cat: 'bas', mvt: 'squat', niveau: 1, lieux: ['salle'],
    muscles: 'Quadriceps, fessiers', equiv: { maison: 'squat-bulgare', dehors: 'squat-bulgare' },
    execution: 'Dos bien calé, pieds largeur d’épaules au milieu du plateau. Descends jusqu’à 90° aux genoux, puis pousse sans verrouiller les genoux.',
    detail: 'Le bas du dos ne doit jamais décoller du dossier.' },
  { id: 'fentes-marchees', nom: 'Fentes marchées', cat: 'bas', mvt: 'unilateral', niveau: 1, lieux: ['salle', 'maison', 'dehors'],
    nomPar: { salle: 'Fentes marchées avec haltères' },
    muscles: 'Quadriceps, fessiers, équilibre', equiv: {},
    execution: 'Fais un grand pas en avant et descends jusqu’à ce que le genou arrière frôle le sol, buste droit. Pousse sur la jambe avant et enchaîne avec l’autre jambe.',
    detail: 'Le genou avant reste au-dessus de la cheville.' },
  { id: 'squat-bulgare', nom: 'Squat bulgare', cat: 'bas', mvt: 'unilateral', niveau: 2, lieux: ['salle', 'maison', 'dehors'],
    nomPar: { salle: 'Squat bulgare avec haltères', maison: 'Squat bulgare sur une chaise', dehors: 'Squat bulgare sur un banc' },
    muscles: 'Quadriceps, fessiers', equiv: {},
    execution: 'Pied arrière posé sur un banc ou une chaise. Descends droit jusqu’à ce que la cuisse avant soit parallèle au sol, puis remonte en poussant sur le talon avant.',
    detail: 'Tiens-toi à un mur au début pour l’équilibre.' },
  { id: 'sdt-roumain', nom: 'Soulevé de terre roumain', cat: 'bas', mvt: 'charniere', niveau: 2, lieux: ['salle'],
    muscles: 'Arrière des cuisses, fessiers, bas du dos',
    equiv: {
      maison: { nom: 'Soulevé de terre roumain sur une jambe (avec sac à dos)', execution: 'Debout sur une jambe, sac à dos en main. Penche le buste en avant, dos plat, en tendant la jambe libre derrière toi, puis remonte en serrant les fessiers.' },
      dehors: { nom: 'Soulevé de terre roumain sur une jambe', execution: 'Debout sur une jambe. Penche le buste en avant, dos plat, en tendant la jambe libre derrière toi, puis remonte en serrant les fessiers.' }
    },
    execution: 'Dos plat, genoux légèrement fléchis. Pousse les fesses en arrière en gardant la barre près des jambes, jusqu’à sentir l’étirement derrière les cuisses, puis remonte en serrant les fessiers.',
    detail: 'Le dos ne s’arrondit jamais : arrête la descente dès qu’il commence à se courber.' },
  { id: 'hip-thrust', nom: 'Hip thrust', cat: 'bas', mvt: 'charniere', niveau: 2, lieux: ['salle'],
    muscles: 'Fessiers',
    equiv: {
      maison: { nom: 'Pont fessier sur une jambe', execution: 'Allongé sur le dos, un pied au sol, l’autre jambe tendue. Monte le bassin en serrant les fessiers, 1 s en haut, puis redescends.' },
      dehors: { nom: 'Pont fessier sur une jambe', execution: 'Allongé sur le dos (sur une serviette), un pied au sol, l’autre jambe tendue. Monte le bassin en serrant les fessiers, 1 s en haut, puis redescends.' }
    },
    execution: 'Haut du dos sur un banc, barre sur les hanches (avec une mousse). Monte le bassin jusqu’à l’alignement épaules-genoux, serre les fessiers, puis redescends.',
    detail: 'Le menton reste rentré et les côtes basses.' },
  { id: 'leg-curl', nom: 'Leg curl', cat: 'bas', mvt: 'charniere', niveau: 1, lieux: ['salle'],
    muscles: 'Arrière des cuisses',
    equiv: {
      maison: { nom: 'Glissades des ischios sur une serviette', execution: 'Allongé sur le dos, talons sur une serviette (sol lisse), bassin levé. Ramène les talons vers les fesses puis repousse lentement.' },
      dehors: { nom: 'Pont fessier sur une jambe', execution: 'Allongé sur le dos (sur une serviette), un pied au sol, l’autre jambe tendue. Monte le bassin en serrant les fessiers, puis redescends.' }
    },
    execution: 'Règle la machine pour que le genou soit dans l’axe. Plie les jambes au maximum, puis reviens lentement.',
    detail: 'Le bassin reste collé au siège ou au banc.' },
  { id: 'mollets', nom: 'Mollets debout', cat: 'bas', mvt: 'mollets', niveau: 1, lieux: ['salle', 'maison', 'dehors'],
    nomPar: { salle: 'Mollets debout à la machine', maison: 'Mollets sur une marche', dehors: 'Mollets sur un trottoir' },
    muscles: 'Mollets', equiv: {},
    execution: 'Avant des pieds sur le bord, talons dans le vide. Monte sur la pointe des pieds le plus haut possible, 1 s en haut, puis descends sous le niveau de la marche.',
    detail: 'Tiens-toi à un mur pour l’équilibre.' },
  { id: 'montees-banc', nom: 'Montées sur banc', cat: 'bas', mvt: 'unilateral', niveau: 1, lieux: ['salle', 'maison', 'dehors'],
    nomPar: { salle: 'Montées sur box avec haltères', maison: 'Montées sur une chaise', dehors: 'Montées sur un banc' },
    muscles: 'Quadriceps, fessiers', equiv: {},
    execution: 'Pose tout le pied sur le support et monte en poussant sur cette jambe, sans t’aider de l’autre. Redescends lentement.',
    detail: 'Choisis un support stable, à hauteur de genou au plus.' },
  { id: 'fentes-laterales', nom: 'Fentes latérales', cat: 'bas', mvt: 'unilateral', niveau: 1, lieux: ['salle', 'maison', 'dehors'],
    nomPar: { salle: 'Fentes latérales avec un haltère' },
    muscles: 'Adducteurs, fessiers, appuis latéraux (padel)', equiv: {},
    execution: 'Grand pas sur le côté, plie la jambe d’appui en poussant les fesses en arrière, l’autre jambe tendue. Repousse pour revenir au centre.',
    detail: 'Les deux pieds restent à plat et pointent vers l’avant.' },

  // ----- Gainage -----
  { id: 'planche', nom: 'Planche', cat: 'gainage', mvt: 'gainage', niveau: 1, lieux: ['salle', 'maison', 'dehors'],
    muscles: 'Abdos profonds', equiv: {},
    execution: 'Sur les avant-bras et la pointe des pieds, corps en ligne droite. Serre abdos et fessiers, respire normalement.',
    detail: 'Les fesses ne montent pas et le bas du dos ne se creuse pas.' },
  { id: 'planche-laterale', nom: 'Planche latérale', cat: 'gainage', mvt: 'gainage', niveau: 1, lieux: ['salle', 'maison', 'dehors'],
    muscles: 'Obliques', equiv: {},
    execution: 'Sur un avant-bras, coude sous l’épaule, corps de profil en ligne droite. Tiens, puis change de côté.',
    detail: 'Trop dur ? Pose le genou du bas au sol.' },
  { id: 'dead-bug', nom: 'Dead bug', cat: 'gainage', mvt: 'gainage', niveau: 1, lieux: ['salle', 'maison', 'dehors'],
    muscles: 'Abdos, contrôle du bas du dos', equiv: {},
    execution: 'Allongé sur le dos, bras vers le plafond, genoux à 90°. Tends lentement un bras et la jambe opposée sans décoller le bas du dos, puis change.',
    detail: 'Le bas du dos reste collé au sol du début à la fin.' },
  { id: 'pallof', nom: 'Pallof press', cat: 'gainage', mvt: 'gainage', niveau: 2, lieux: ['salle'],
    muscles: 'Obliques, gainage en rotation (padel)',
    equiv: {
      maison: { nom: 'Planche avec toucher d’épaule', execution: 'En position de pompe, touche l’épaule opposée avec une main, puis l’autre, sans que le bassin tourne.' },
      dehors: { nom: 'Planche avec toucher d’épaule', execution: 'En position de pompe, touche l’épaule opposée avec une main, puis l’autre, sans que le bassin tourne.' }
    },
    execution: 'De profil à la poulie, poignée contre la poitrine. Tends les bras devant toi sans laisser le buste tourner, tiens 2 s, puis ramène.',
    detail: 'Plus tu t’éloignes de la poulie, plus c’est difficile.' },
  { id: 'releves-jambes', nom: 'Relevés de jambes suspendu', cat: 'gainage', mvt: 'gainage', niveau: 3, lieux: ['salle', 'dehors'],
    muscles: 'Bas des abdos',
    equiv: { maison: { nom: 'Relevés de jambes allongé au sol', execution: 'Allongé sur le dos, mains sous les fesses. Monte les jambes tendues à la verticale puis redescends lentement sans toucher le sol.' } },
    execution: 'Suspendu à la barre, épaules actives. Monte les genoux (ou les jambes tendues) vers la poitrine sans te balancer, puis redescends lentement.',
    detail: 'Commence genoux pliés.' },
  { id: 'mountain-climbers', nom: 'Mountain climbers', cat: 'gainage', mvt: 'gainage', niveau: 1, lieux: ['salle', 'maison', 'dehors'],
    muscles: 'Abdos, cardio', equiv: {},
    execution: 'En position de pompe, ramène un genou vers la poitrine puis l’autre, en alternant vite, bassin bas.',
    detail: 'Garde les épaules au-dessus des mains.' },

  // ----- Cardio -----
  { id: 'footing', nom: 'Footing', cat: 'cardio', mvt: 'course', niveau: 1, lieux: ['dehors'],
    muscles: 'Endurance',
    equiv: {
      salle: { nom: 'Footing sur tapis', execution: 'Tapis à 1 % de pente pour se rapprocher de la course dehors. Foulées courtes, regard devant toi.' },
      maison: { nom: 'Course sur place', execution: 'Cours sur place en montant légèrement les genoux, sur l’avant des pieds, bras actifs.' }
    },
    execution: 'Foulées courtes, regard devant toi, épaules relâchées. Pose le pied sous le corps, pas loin devant.',
    detail: 'À allure facile, tu dois pouvoir parler en phrases complètes. Marche quelques instants si besoin, c’est normal au début.' },
  { id: 'fractionne', nom: 'Fractionné', cat: 'cardio', mvt: 'course', niveau: 2, lieux: ['dehors'],
    muscles: 'Vitesse, VO2max',
    equiv: {
      salle: { nom: 'Fractionné sur tapis ou vélo', execution: 'Alterne les phases rapides et lentes en changeant la vitesse du tapis (ou la résistance du vélo).' },
      maison: { nom: 'Intervalles burpees et montées de genoux', execution: 'Pendant les phases rapides, enchaîne burpees ou montées de genoux rapides ; pendant les phases lentes, marche sur place.' }
    },
    execution: 'Échauffe-toi 10 minutes en trottinant. Alterne phases rapides et récupération comme indiqué, puis trottine 5 minutes pour finir.',
    detail: 'Rapide ne veut pas dire sprint : tu dois pouvoir tenir toutes les répétitions à la même allure.' },
  { id: 'velo', nom: 'Vélo', cat: 'cardio', mvt: 'velo', niveau: 1, lieux: ['salle', 'dehors'],
    muscles: 'Endurance, sans choc pour les genoux',
    equiv: { maison: { nom: 'Circuit cardio sans matériel', execution: 'Enchaîne 40 s de jumping jacks, 40 s de montées de genoux, 40 s de marche sur place, et recommence.' } },
    execution: 'Selle à hauteur de hanche : la jambe est presque tendue en bas. Pédale avec une cadence régulière.',
    detail: 'Mieux vaut une cadence rapide avec peu de résistance qu’une résistance trop forte.' },
  { id: 'rameur', nom: 'Rameur', cat: 'cardio', mvt: 'rameur', niveau: 2, lieux: ['salle'],
    muscles: 'Endurance, dos et jambes',
    equiv: { maison: { nom: 'Circuit burpees et squats', execution: 'Alterne 10 burpees et 20 squats, avec 30 s de marche sur place entre chaque tour.' }, dehors: 'footing' },
    execution: 'Pousse d’abord avec les jambes, puis bascule le buste, puis tire avec les bras. Reviens dans l’ordre inverse.',
    detail: 'Les jambes font 60 % du travail : ne tire pas seulement avec les bras.' },
  { id: 'corde', nom: 'Corde à sauter', cat: 'cardio', mvt: 'sauts', niveau: 1, lieux: ['salle'],
    muscles: 'Cardio, appuis, mollets',
    equiv: {
      maison: { nom: 'Sauts sur place sans corde', execution: 'Petits sauts sur l’avant des pieds en faisant tourner les poignets comme avec une corde.' },
      dehors: { nom: 'Sauts sur place sans corde', execution: 'Petits sauts sur l’avant des pieds en faisant tourner les poignets comme avec une corde.' }
    },
    execution: 'Petits sauts sur l’avant des pieds, coudes près du corps : ce sont les poignets qui font tourner la corde.',
    detail: 'Commence par des séries de 30 s.' },
  { id: 'burpees', nom: 'Burpees', cat: 'cardio', mvt: 'sauts', niveau: 2, lieux: ['salle', 'maison', 'dehors'],
    muscles: 'Cardio, tout le corps', equiv: {},
    execution: 'Accroupis, mains au sol, saute les pieds en arrière en planche, ramène-les, puis saute bras en l’air.',
    detail: 'Version douce : recule les pieds un par un, sans saut.' },
  { id: 'deplacements-padel', nom: 'Déplacements de padel', cat: 'cardio', mvt: 'appuis', niveau: 2, lieux: ['salle', 'dehors'],
    muscles: 'Vitesse, changements de direction',
    equiv: { maison: { nom: 'Pas chassés sur place', execution: 'Pas chassés rapides à gauche puis à droite sur 2 mètres, genoux fléchis, en touchant le sol à chaque côté.' } },
    execution: 'Pas chassés sur 4 à 5 mètres, sprints courts vers l’avant puis retour en reculant, genoux fléchis comme sur le terrain.',
    detail: 'Reste bas et sur l’avant des pieds, comme en position d’attente au padel.' },
  { id: 'marche-active', nom: 'Marche rapide ou footing très doux', cat: 'cardio', mvt: 'recuperation', niveau: 1, lieux: ['dehors'],
    muscles: 'Récupération active',
    equiv: {
      salle: { nom: 'Marche rapide sur tapis', execution: 'Marche rapide, légère pente, sans t’essouffler.' },
      maison: { nom: 'Circuit de mobilité doux', execution: 'Enchaîne lentement les exercices de mobilité de la séance, sans pause, en respirant calmement.' }
    },
    execution: 'Allure très facile : tu peux tenir une conversation sans effort. Le but est de faire circuler le sang, pas de se fatiguer.',
    detail: 'Si tu te sens fatigué, marche simplement.' },

  // ----- Mobilité et étirements (partout) -----
  { id: 'livre-ouvert', nom: 'Rotation thoracique (« livre ouvert »)', cat: 'mobilite', mvt: 'mobilite', niveau: 1, lieux: ['salle', 'maison', 'dehors'],
    muscles: 'Haut du dos', equiv: {},
    execution: 'Allongé sur le côté, genoux pliés, bras tendus devant toi. Ouvre le bras du dessus vers l’autre côté en suivant ta main du regard, puis reviens.' },
  { id: 'hanche-9090', nom: 'Mobilité de hanche 90/90', cat: 'mobilite', mvt: 'mobilite', niveau: 1, lieux: ['salle', 'maison', 'dehors'],
    muscles: 'Hanches', equiv: {},
    execution: 'Assis, une jambe pliée devant à 90°, l’autre pliée sur le côté à 90°. Bascule les genoux de l’autre côté sans les mains, buste droit.' },
  { id: 'chat-vache', nom: 'Chat-vache', cat: 'mobilite', mvt: 'mobilite', niveau: 1, lieux: ['salle', 'maison', 'dehors'],
    muscles: 'Colonne', equiv: {},
    execution: 'À quatre pattes, arrondis le dos en rentrant le menton, puis creuse-le en levant la tête. Lentement, en suivant ta respiration.' },
  { id: 'mobilite-epaule', nom: 'Mobilité d’épaule', cat: 'mobilite', mvt: 'mobilite', niveau: 1, lieux: ['salle', 'maison', 'dehors'],
    muscles: 'Épaules', equiv: {},
    execution: 'Grands cercles de bras vers l’avant puis vers l’arrière. Puis, une serviette tenue mains écartées, passe-la au-dessus de la tête jusque dans le dos et reviens.' },
  { id: 'etirement-psoas', nom: 'Étirement des fléchisseurs de hanche', cat: 'mobilite', mvt: 'etirement', niveau: 1, lieux: ['salle', 'maison', 'dehors'],
    muscles: 'Avant des hanches', equiv: {},
    execution: 'En fente basse, genou arrière au sol. Avance doucement le bassin en serrant le fessier arrière, sans creuser le dos.' },
  { id: 'etirement-ischios', nom: 'Étirement de l’arrière des cuisses', cat: 'mobilite', mvt: 'etirement', niveau: 1, lieux: ['salle', 'maison', 'dehors'],
    muscles: 'Ischios', equiv: {},
    execution: 'Talon posé sur un support bas, jambe tendue. Penche le buste en avant, dos droit, jusqu’à sentir l’étirement, sans à-coups.' },
  { id: 'etirement-mollets', nom: 'Étirement des mollets contre un mur', cat: 'mobilite', mvt: 'etirement', niveau: 1, lieux: ['salle', 'maison', 'dehors'],
    muscles: 'Mollets', equiv: {},
    execution: 'Mains contre un mur, une jambe tendue derrière, talon au sol. Avance le bassin jusqu’à sentir l’étirement du mollet arrière.' },
  { id: 'etirement-pectoraux', nom: 'Étirement des pectoraux contre un mur', cat: 'mobilite', mvt: 'etirement', niveau: 1, lieux: ['salle', 'maison', 'dehors'],
    muscles: 'Pectoraux, épaules', equiv: {},
    execution: 'Avant-bras contre un mur, coude à hauteur d’épaule. Tourne doucement le buste vers l’autre côté jusqu’à sentir l’étirement.' },
  // ----- Variantes au poids du corps (pour varier les circuits toutes les 4 semaines) -----
  { id: 'pompes-serrees', nom: 'Pompes mains serrées', cat: 'haut', mvt: 'pousser', niveau: 2, lieux: ['maison', 'dehors'],
    muscles: 'Triceps, pectoraux', equiv: {},
    execution: 'Comme des pompes, mais mains sous les épaules et coudes qui frôlent le corps en descendant.',
    detail: 'Trop difficile ? Genoux au sol, en gardant le dos droit.' },
  { id: 'pompes-larges', nom: 'Pompes mains larges', cat: 'haut', mvt: 'pousser', niveau: 1, lieux: ['maison', 'dehors'],
    muscles: 'Pectoraux, épaules', equiv: {},
    execution: 'Mains nettement plus larges que les épaules, corps gainé. Descends lentement la poitrine vers le sol, puis pousse.',
    detail: 'Garde les coudes sous contrôle : ne les laisse pas partir à 90° si l’épaule tire.' },
  { id: 'rowing-sac', nom: 'Rowing avec un sac à dos', cat: 'haut', mvt: 'tirer', niveau: 1, lieux: ['maison', 'dehors'],
    muscles: 'Dos, biceps', equiv: {},
    execution: 'Sac chargé (livres, bouteilles) dans une main, buste penché à 45°, dos plat. Tire le sac vers la hanche, coude près du corps, puis redescends lentement.',
    detail: 'Appuie l’autre main sur une chaise pour protéger le bas du dos.' },
  { id: 'superman', nom: 'Superman (dos au sol)', cat: 'haut', mvt: 'tirer', niveau: 1, lieux: ['maison', 'dehors'],
    muscles: 'Haut du dos, lombaires, arrière des épaules', equiv: {},
    execution: 'Allongé sur le ventre, bras devant. Décolle bras et poitrine, ramène les coudes vers les côtes en serrant les omoplates, puis retends les bras.',
    detail: 'Regarde le sol pour ne pas casser la nuque.' },
  { id: 'pike-hold', nom: 'Pompes piquées pieds surélevés', cat: 'haut', mvt: 'epaules', niveau: 2, lieux: ['maison', 'dehors'],
    muscles: 'Épaules, triceps', equiv: {},
    execution: 'Pieds sur une chaise ou un banc, mains au sol, hanches hautes. Descends la tête entre les mains, puis pousse.',
    detail: 'Commence pieds au sol si c’est trop dur.' },
  { id: 'squat-pause', nom: 'Squat avec pause en bas', cat: 'bas', mvt: 'squat', niveau: 1, lieux: ['maison', 'dehors'],
    muscles: 'Cuisses, fessiers', equiv: {},
    execution: 'Descends en squat, tiens 2 s en bas sans t’affaisser, puis remonte en poussant dans tout le pied.',
    detail: 'Genoux dans l’axe des pieds, dos droit.' },
  { id: 'chaise', nom: 'Chaise contre un mur', cat: 'bas', mvt: 'squat', niveau: 1, lieux: ['maison', 'dehors'],
    muscles: 'Cuisses', equiv: {},
    execution: 'Dos contre un mur, cuisses parallèles au sol, genoux au-dessus des chevilles. Tiens la position (compte 30 à 45 s par série).',
    detail: 'Si le genou fait mal, remonte un peu.' },
  { id: 'fentes-arriere', nom: 'Fentes arrière', cat: 'bas', mvt: 'unilateral', niveau: 1, lieux: ['maison', 'dehors'],
    muscles: 'Cuisses, fessiers', equiv: {},
    execution: 'Fais un grand pas en arrière et descends le genou arrière près du sol, buste droit. Pousse sur le pied avant pour revenir. Alterne.',
    detail: 'Plus doux pour les genoux que les fentes avant.' },
  { id: 'pont-fessier', nom: 'Pont fessier deux jambes', cat: 'bas', mvt: 'charniere', niveau: 1, lieux: ['maison', 'dehors'],
    muscles: 'Fessiers, ischio-jambiers', equiv: {},
    execution: 'Allongé sur le dos, pieds au sol près des fesses. Monte le bassin en serrant les fessiers, 2 s en haut, puis redescends.',
    detail: 'Pousse dans les talons, sans cambrer le bas du dos.' },
  { id: 'good-morning', nom: 'Good morning au poids du corps', cat: 'bas', mvt: 'charniere', niveau: 1, lieux: ['maison', 'dehors'],
    muscles: 'Ischio-jambiers, fessiers, lombaires', equiv: {},
    execution: 'Debout, mains derrière la tête, genoux légèrement fléchis. Penche le buste vers l’avant en reculant les fesses, dos plat, puis remonte en serrant les fessiers.',
    detail: 'Arrête-toi dès que le dos s’arrondit.' },
  { id: 'mollets-une-jambe', nom: 'Mollets sur une jambe', cat: 'bas', mvt: 'mollets', niveau: 2, lieux: ['maison', 'dehors'],
    muscles: 'Mollets, chevilles', equiv: {},
    execution: 'Sur une jambe, avant du pied sur une marche. Monte sur la pointe, 1 s en haut, redescends lentement. Change de jambe.',
    detail: 'Utile au padel pour la stabilité des chevilles.' },
];

const EXERCICES = Object.fromEntries(EXERCICES_LISTE.map((e) => [e.id, e]));

// ----- La version à afficher, selon le matériel disponible et les exercices bloqués -----

// Le matériel disponible du profil sport (salle et dehors par défaut)
function lieuxDisponibles() {
  const s = etat.profil && etat.profil.sportReglages;
  return (s && s.lieux && s.lieux.length) ? s.lieux : ['salle', 'dehors'];
}
function exercicesBloques() {
  const s = etat.profil && etat.profil.sportReglages;
  return new Set((s && s.exclus) || []);
}

// La version d'un exercice pour le matériel disponible (sans regarder les blocages)
function versionPourLieux(id, lieux) {
  const ex = EXERCICES[id];
  if (!ex) return null;
  const tel = ORDRE_LIEUX.find((l) => lieux.includes(l) && ex.lieux.includes(l));
  if (tel) return { base: ex, id: ex.id, nom: (ex.nomPar && ex.nomPar[tel]) || ex.nom, lieu: tel, execution: ex.execution, detail: ex.detail, consigne: ex.consigne, muscles: ex.muscles, remplace: null };
  for (const lieu of ORDRE_LIEUX.filter((l) => lieux.includes(l))) {
    const e = ex.equiv && ex.equiv[lieu];
    if (!e) continue;
    if (typeof e === 'string') {
      const autre = EXERCICES[e];
      return { base: ex, id: autre.id, nom: (autre.nomPar && autre.nomPar[lieu]) || autre.nom, lieu, execution: autre.execution, detail: autre.detail, consigne: autre.consigne, muscles: autre.muscles, remplace: ex.nom };
    }
    return { base: ex, id: `${ex.id}@${lieu}`, nom: e.nom, lieu, execution: e.execution, detail: null, consigne: null, muscles: ex.muscles, remplace: ex.nom };
  }
  return null;
}

// La vérification faite AVANT chaque affichage : un exercice bloqué n'est jamais montré.
// S'il est bloqué (lui ou sa version de remplacement), on prend un exercice proche
// (même type de mouvement, puis même catégorie), non bloqué et pas déjà dans la séance.
// lieuxImposes : pour un circuit au poids du corps, on prend les versions « maison » ou « dehors »
function exercicePourAffichage(id, dejaPris = new Set(), lieuxImposes = null) {
  const lieux = lieuxImposes || lieuxDisponibles();
  const bloques = exercicesBloques();
  const estBloque = (v) => !v || bloques.has(v.base.id) || bloques.has(v.id.split('@')[0]) || dejaPris.has(v.id);
  const v = versionPourLieux(id, lieux);
  if (!estBloque(v)) return v;
  const ex = EXERCICES[id];
  const candidats = EXERCICES_LISTE.filter((e) => e.id !== id && e.cat === ex.cat)
    .sort((a, b) => (b.mvt === ex.mvt) - (a.mvt === ex.mvt));
  for (const c of candidats) {
    const autre = versionPourLieux(c.id, lieux);
    if (!estBloque(autre)) return { ...autre, remplace: ex.nom, raison: 'bloque' };
  }
  return null; // aucun exercice possible : il est retiré de la séance
}

// Explication selon le niveau : courte (habitué), normale, ou détaillée (débutant)
function texteExecution(v, niveau) {
  if (niveau === 'habitue') return v.execution.split('. ')[0].replace(/\.?$/, '.');
  if (niveau === 'debutant' && v.detail) return `${v.execution} ${v.detail}`;
  return v.execution;
}

// Les lieux d'un circuit au poids du corps : dehors ou maison si possible, sinon la version maison
// (sans matériel, elle se fait partout, même à la salle)
function lieuxPoidsDuCorps() {
  const l = lieuxDisponibles().filter((x) => x !== 'salle');
  return l.length ? l : ['maison'];
}
