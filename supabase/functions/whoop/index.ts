// ============================================================
// whoop : ce que l'appli demande (connecter, terminer, synchroniser, déconnecter)
// ============================================================
// Appelée par le serveur de l'appli, avec la session de la personne : on ne touche qu'à SES lignes.
// Les jetons Whoop ne quittent jamais cette fonction : l'appli lit seulement les données, dans whoop_donnees.
import { demanderJetons, nouvelEtat, REDIRECT_URI, WHOOP_API, WHOOP_AUTH, WHOOP_CLIENT_ID, WHOOP_SCOPES } from '../_shared/whoop.ts';
import { type Connexion, jetonValide, retirerAcces } from '../_shared/whoop-acces.ts';
import { admin, type Db, quiAppelle, repondre, servir } from '../_shared/serveur.ts';

const JOURS_PREMIERE_FOIS = 180; // la première synchro remonte 6 mois : « Ce qu'on remarque » en a besoin
const JOURS_ENSUITE = 30;        // ensuite, au plus 30 jours en arrière…
const JOURS_RECOUVREMENT = 3;    // …et toujours les 3 derniers : Whoop peut les recalculer
const PAUSE_SYNCHRO_MS = 60_000; // pas plus d'une synchro par minute
const DUREE_ETAT_MS = 10 * 60_000;

// ----- Le jour « local » d'une date Whoop (avec le décalage horaire de l'enregistrement) -----
function jourLocal(iso: string, decalage?: string): string {
  const m = /^([+-])(\d{2}):?(\d{2})$/.exec(decalage || '');
  const minutes = m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
  return new Date(Date.parse(iso) + minutes * 60000).toISOString().slice(0, 10);
}
// Le jour du « matin » d'un cycle Whoop : un cycle commence à l'endormissement (souvent avant minuit),
// sa récupération et sa dépense appartiennent à la journée qui suit. Midi après le début = le bon jour.
const jourDuMatin = (iso: string, decalage?: string) => jourLocal(new Date(Date.parse(iso) + 12 * 3600000).toISOString(), decalage);
const kcal = (kj?: number) => (typeof kj === 'number' ? Math.round(kj / 4.184) : null);

// ----- Lire une collection Whoop, page par page -----
async function lireCollection(db: Db, c: Connexion, chemin: string, debut: string) {
  const resultats: Record<string, unknown>[] = [];
  let suivant: string | null = null;
  for (let page = 0; page < 40; page++) {
    const url = new URL(`${WHOOP_API}${chemin}`);
    url.searchParams.set('limit', '25');
    url.searchParams.set('start', debut);
    if (suivant) url.searchParams.set('nextToken', suivant);
    const jeton = await jetonValide(db, c);
    let r = await fetch(url, { headers: { Authorization: `Bearer ${jeton}` } });
    if (r.status === 401) {
      await r.body?.cancel();
      r = await fetch(url, { headers: { Authorization: `Bearer ${await jetonValide(db, c, jeton)}` } });
    }
    if (!r.ok) {
      await r.body?.cancel();
      throw new Error(`lecture ${chemin} refusée (code ${r.status})`);
    }
    const j = await r.json();
    resultats.push(...(j.records || []));
    suivant = j.next_token || j.nextToken || null;
    if (!suivant) break;
  }
  return resultats;
}

// ----- Synchroniser : séances, sommeil, récupération, cycles (dépense de la journée) -----
// deno-lint-ignore no-explicit-any
type R = any;
async function synchroniser(db: Db, c: Connexion) {
  const jour = 86400000;
  const derniere = c.derniere_synchro ? Date.parse(c.derniere_synchro) : null;
  if (derniere && Date.now() - derniere < PAUSE_SYNCHRO_MS) return;
  const debut = derniere ? Math.max(derniere - JOURS_RECOUVREMENT * jour, Date.now() - JOURS_ENSUITE * jour) : Date.now() - JOURS_PREMIERE_FOIS * jour;
  await importer(db, c, new Date(debut).toISOString());
  const { error } = await db.from('whoop_connexions').update({ derniere_synchro: new Date().toISOString(), a_renouveler: false }).eq('user_id', c.user_id);
  if (error) throw new Error(`enregistrement impossible (${error.code})`);
}

async function importer(db: Db, c: Connexion, debut: string) {
  await jetonValide(db, c); // renouvelé une seule fois, avant les quatre lectures
  const [cycles, recuperations, sommeils, seances]: R[][] = await Promise.all(
    ['/v2/cycle', '/v2/recovery', '/v2/activity/sleep', '/v2/activity/workout'].map((chemin) => lireCollection(db, c, chemin, debut)));

  const jourDuCycle = new Map(cycles.map((x) => [String(x.id), jourDuMatin(x.start, x.timezone_offset)]));
  const lignes: Record<string, unknown>[] = [];
  const ajouter = (type: string, id: unknown, jour: string, donnees: Record<string, unknown>) =>
    lignes.push({ user_id: c.user_id, type, whoop_id: String(id), jour, donnees, maj_le: new Date().toISOString() });

  cycles.forEach((x) => ajouter('cycle', x.id, jourDuMatin(x.start, x.timezone_offset), {
    debut: x.start, fin: x.end ?? null, etat: x.score_state,
    kcal: kcal(x.score?.kilojoule), effort: x.score?.strain ?? null
  }));
  recuperations.forEach((x) => ajouter('recuperation', x.cycle_id, jourDuCycle.get(String(x.cycle_id)) || jourLocal(x.created_at), {
    etat: x.score_state, calibrage: x.score?.user_calibrating ?? false,
    score: x.score?.recovery_score ?? null, fcRepos: x.score?.resting_heart_rate ?? null,
    vfc: x.score?.hrv_rmssd_milli ?? null
  }));
  sommeils.forEach((x) => {
    const s = x.score?.stage_summary || {};
    const dort = (s.total_light_sleep_time_milli || 0) + (s.total_slow_wave_sleep_time_milli || 0) + (s.total_rem_sleep_time_milli || 0);
    ajouter('sommeil', x.id, jourLocal(x.end, x.timezone_offset), {
      debut: x.start, fin: x.end, decalage: x.timezone_offset ?? null, sieste: !!x.nap, etat: x.score_state,
      minutes: Math.round(dort / 60000), performance: x.score?.sleep_performance_percentage ?? null,
      efficacite: x.score?.sleep_efficiency_percentage ?? null
    });
  });
  seances.forEach((x) => ajouter('seance', x.id, jourLocal(x.start, x.timezone_offset), {
    debut: x.start, fin: x.end, sport: x.sport_name ?? null, etat: x.score_state,
    minutes: Math.round((Date.parse(x.end) - Date.parse(x.start)) / 60000),
    kcal: kcal(x.score?.kilojoule), effort: x.score?.strain ?? null,
    fcMoy: x.score?.average_heart_rate ?? null, fcMax: x.score?.max_heart_rate ?? null,
    distance: x.score?.distance_meter ?? null
  }));

  for (let i = 0; i < lignes.length; i += 200) {
    const { error } = await db.from('whoop_donnees').upsert(lignes.slice(i, i + 200));
    if (error) throw new Error(`enregistrement impossible (${error.code})`);
  }
}

// ----- Finir la connexion -----
// Le lien de Whoop n'est accepté que si le « state » a été créé par la personne connectée ICI.
// Sans ce contrôle, quelqu'un pourrait t'envoyer SON lien : ton Whoop alimenterait alors son compte.
async function terminer(db: Db, moi: string, etat: string, code: string): Promise<'connecte' | 'refuse' | 'expire' | 'annule'> {
  if (etat.length < 20) return 'refuse';
  // Lu et effacé d'un coup : il ne sert qu'une fois, même en cas d'erreur
  const { data: ligne, error } = await db.from('whoop_etats').delete().eq('etat', etat).select('user_id, cree_le').maybeSingle();
  if (error) throw new Error(`lecture de whoop_etats (${error.code})`);
  if (!ligne || ligne.user_id !== moi) return 'refuse';
  if (Date.now() - Date.parse(ligne.cree_le) > DUREE_ETAT_MS) return 'expire';
  if (!code) return 'annule'; // « Refuser » sur la page de Whoop
  const j = await demanderJetons({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT_URI });
  // Une autorisation renouvelée garde sa date de connexion et sa dernière synchro
  const { error: e2 } = await db.from('whoop_connexions').upsert({
    user_id: moi, access_token: j.access_token, refresh_token: j.refresh_token ?? null,
    expire_le: new Date(Date.now() + j.expires_in * 1000).toISOString(), a_renouveler: false
  });
  if (e2) throw new Error(`enregistrement impossible (${e2.code})`);
  return 'connecte';
}

Deno.serve(servir(async (req, corps) => {
  const db = admin();
  const moi = await quiAppelle(db, req);
  if (!moi) return repondre({ erreur: 'non connecté' }, 401);
  try {
    const { data, error } = await db.from('whoop_connexions')
      .select('user_id, access_token, refresh_token, expire_le, connecte_le, derniere_synchro').eq('user_id', moi).maybeSingle();
    if (error) throw new Error(`lecture de whoop_connexions (${error.code})`);
    const connexion = data as Connexion | null;

    switch (corps.action) {
      case 'connecter': {
        // Un state à usage unique, relié à ce compte ; les anciens de ce compte sont effacés
        const etat = nouvelEtat();
        await db.from('whoop_etats').delete().eq('user_id', moi);
        const { error: e } = await db.from('whoop_etats').insert({ etat, user_id: moi, retour: '/whoop/retour' });
        if (e) throw new Error(`écriture de whoop_etats (${e.code})`);
        const url = new URL(WHOOP_AUTH);
        url.search = new URLSearchParams({
          client_id: WHOOP_CLIENT_ID, redirect_uri: REDIRECT_URI, response_type: 'code', scope: WHOOP_SCOPES, state: etat
        }).toString();
        return repondre({ url: url.toString() });
      }

      case 'terminer':
        return repondre({ resultat: await terminer(db, moi, String(corps.etat ?? ''), String(corps.code ?? '')) });

      case 'synchroniser':
        if (!connexion) return repondre({ connecte: false });
        try {
          await synchroniser(db, connexion);
          return repondre({ connecte: true });
        } catch (e) {
          if (!(e instanceof Error && e.message === 'reconnecter')) throw e;
          // Whoop demande une nouvelle autorisation. Rien n'est effacé : l'appli propose de la redonner.
          await db.from('whoop_connexions').update({ a_renouveler: true }).eq('user_id', moi);
          return repondre({ connecte: true, reconnecter: true });
        }

      case 'deconnecter': {
        // On prévient Whoop. S'il ne répond pas, on efface quand même tout ici, et l'appli le dit.
        const retire = !connexion || await retirerAcces(db, connexion).then(() => true, () => false);
        for (const table of ['whoop_connexions', 'whoop_etats', 'whoop_donnees']) {
          const { error: e } = await db.from(table).delete().eq('user_id', moi);
          if (e) throw new Error(`effacement de ${table} (${e.code})`);
        }
        return repondre({ connecte: false, retire });
      }

      default:
        return repondre({ erreur: 'action inconnue' }, 400);
    }
  } catch (e) {
    console.error('whoop :', e instanceof Error ? e.message : 'erreur');
    return repondre({ erreur: 'Whoop ne répond pas pour le moment.' }, 502);
  }
}));
