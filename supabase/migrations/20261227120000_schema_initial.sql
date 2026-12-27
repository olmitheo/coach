-- ============================================================
-- Schéma initial : les 17 tables de l'ancien projet, à l'identique
-- ============================================================
-- Repris de tables.sql, sport.sql, whoop.sql, photo.sql, coach.sql et notifications.sql.
--
-- Trois écarts volontaires :
-- 1. Pas de pg_cron, de pg_net, de tâche Cron ni de mot de passe du Cron (phase 7).
--    notif_cle_cron est créée vide.
-- 2. Les droits sont écrits en entier : rien ne dépend des droits par défaut de Supabase,
--    et personne ne reçoit TRUNCATE, qui passerait outre la RLS.
-- 3. Les policies des notifications s'écrivent comme les autres (select auth.uid()) : même effet.

-- ------------------------------------------------------------
-- Tables personnelles
-- ------------------------------------------------------------

-- Le profil, le thème, les réglages et les aliments récents
create table public.profils (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  donnees     jsonb not null default '{}'::jsonb,
  modifie_le  timestamptz not null default now()
);

-- Les repas : une ligne par aliment mangé
create table public.lignes_repas (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null,
  jour        date not null,
  repas       text not null check (repas in ('petitdej', 'dejeuner', 'collation', 'diner')),
  ordre       integer not null default 0,
  aliment_id  text not null,
  mange       numeric check (mange >= 0),
  prevu       numeric check (prevu >= 0),
  portion     text,
  modifie_le  timestamptz not null default now(),
  primary key (user_id, id)
);
create index lignes_repas_par_jour on public.lignes_repas (user_id, jour);

-- Les pesées : une par jour
create table public.pesees (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  jour        date not null,
  kg          numeric not null check (kg > 0 and kg < 400),
  modifie_le  timestamptz not null default now(),
  primary key (user_id, jour)
);

-- Les plats enregistrés (leurs aliments sont dans « lignes »)
create table public.plats (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null,
  ordre       integer not null default 0,
  nom         text not null,
  lignes      jsonb not null default '[]'::jsonb,
  modifie_le  timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.favoris (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  aliment_id  text not null,
  ordre       integer not null default 0,
  primary key (user_id, aliment_id)
);

create table public.aliments_perso (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null,
  donnees     jsonb not null,
  modifie_le  timestamptz not null default now(),
  primary key (user_id, id)
);

-- Le sport réellement fait : une ligne par séance notée
create table public.seances_sport (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null,
  jour        date not null,
  donnees     jsonb not null,
  modifie_le  timestamptz not null default now(),
  primary key (user_id, id)
);
create index seances_sport_par_jour on public.seances_sport (user_id, jour);

-- Les semaines prévues par l'appli : une ligne par semaine (le lundi)
create table public.semaines_sport (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lundi       date not null,
  donnees     jsonb not null,
  modifie_le  timestamptz not null default now(),
  primary key (user_id, lundi)
);

-- L'historique du chat avec le coach
create table public.coach_messages (
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id       text not null check (char_length(id) <= 60),
  cree_le  timestamptz not null default now(),
  auteur   text not null check (auteur in ('moi', 'coach')),
  texte    text not null check (char_length(texte) <= 6000),
  actions  jsonb not null default '[]'::jsonb,
  primary key (user_id, id)
);
create index coach_messages_par_date on public.coach_messages (user_id, cree_le);

-- Les téléphones où les notifications sont activées
create table public.notif_abonnements (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint    text not null,
  p256dh      text not null,
  auth        text not null,
  fuseau      text,
  modifie_le  timestamptz not null default now(),
  primary key (user_id, endpoint)
);

-- Les rappels prévus pour les jours qui viennent
create table public.notif_prevues (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cle         text not null,
  type        text not null,
  quand       timestamptz not null,
  expire      timestamptz not null,
  fuseau      text not null,
  titre       text not null,
  texte       text not null,
  lien        text not null,
  envoyee     timestamptz,
  jour_envoi  date,
  primary key (user_id, cle)
);
create index notif_prevues_a_envoyer on public.notif_prevues (quand) where envoyee is null;

-- ------------------------------------------------------------
-- Données Whoop : chacun lit les siennes, seul le serveur écrit
-- ------------------------------------------------------------
create table public.whoop_donnees (
  user_id   uuid not null references auth.users (id) on delete cascade,
  type      text not null check (type in ('seance', 'sommeil', 'recuperation', 'cycle')),
  whoop_id  text not null,
  jour      date not null,
  donnees   jsonb not null,
  maj_le    timestamptz not null default now(),
  primary key (user_id, type, whoop_id)
);
create index whoop_donnees_jour on public.whoop_donnees (user_id, jour);

-- ------------------------------------------------------------
-- Tables du serveur : invisibles pour l'appli
-- ------------------------------------------------------------

-- Les jetons Whoop
create table public.whoop_connexions (
  user_id           uuid primary key references auth.users (id) on delete cascade,
  access_token      text not null,
  refresh_token     text,
  expire_le         timestamptz not null,
  connecte_le       timestamptz not null default now(),
  derniere_synchro  timestamptz
);

-- Les codes « state » à usage unique de la connexion Whoop
create table public.whoop_etats (
  etat     text primary key,
  user_id  uuid not null references auth.users (id) on delete cascade,
  retour   text not null,
  cree_le  timestamptz not null default now()
);

-- Les limites par jour et par compte : photos de repas et appels au coach
create table public.photos_compteur (
  user_id  uuid not null references auth.users (id) on delete cascade,
  jour     date not null,
  nombre   integer not null default 0 check (nombre >= 0),
  primary key (user_id, jour)
);

create table public.coach_compteur (
  user_id  uuid not null references auth.users (id) on delete cascade,
  jour     date not null,
  nombre   integer not null default 0 check (nombre >= 0),
  primary key (user_id, jour)
);

-- Le mot de passe interne de la tâche planifiée : vide jusqu'à la phase 7
create table public.notif_cle_cron (
  id      int primary key check (id = 1),
  secret  text not null
);

-- ------------------------------------------------------------
-- Sécurité : RLS, policies et droits
-- ------------------------------------------------------------
do $$
declare
  t text;
begin
  -- D'abord : RLS partout et aucun droit pour personne
  foreach t in array array[
    'profils', 'lignes_repas', 'pesees', 'plats', 'favoris', 'aliments_perso',
    'seances_sport', 'semaines_sport', 'coach_messages', 'notif_abonnements', 'notif_prevues',
    'whoop_donnees',
    'whoop_connexions', 'whoop_etats', 'photos_compteur', 'coach_compteur', 'notif_cle_cron'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
  end loop;

  -- Tables personnelles : chacun ses données, pour lire (using) comme pour écrire (with check)
  foreach t in array array[
    'profils', 'lignes_repas', 'pesees', 'plats', 'favoris', 'aliments_perso',
    'seances_sport', 'semaines_sport', 'coach_messages', 'notif_abonnements', 'notif_prevues'
  ] loop
    execute format(
      'create policy "chacun ses donnees" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;

  -- Tables que les Edge Functions lisent et écrivent
  foreach t in array array[
    'notif_abonnements', 'notif_prevues', 'whoop_donnees',
    'whoop_connexions', 'whoop_etats', 'photos_compteur', 'coach_compteur'
  ] loop
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end
$$;

create policy "whoop_donnees : lire les siennes" on public.whoop_donnees
  for select to authenticated using ((select auth.uid()) = user_id);
grant select on public.whoop_donnees to authenticated;

grant select on public.notif_cle_cron to service_role;

-- ------------------------------------------------------------
-- Fonctions réservées au serveur
-- ------------------------------------------------------------

-- Compter une photo en une seule opération : même avec plusieurs envois au même instant,
-- on ne dépasse pas la limite. Répond le nouveau total, ou rien si c'est fini.
create function public.photo_compter(p_user uuid, p_jour date, p_max integer)
returns integer language sql set search_path = '' as $$
  insert into public.photos_compteur as c (user_id, jour, nombre)
  values (p_user, p_jour, 1)
  on conflict (user_id, jour) do update set nombre = c.nombre + 1 where c.nombre < p_max
  returning nombre;
$$;

-- Rendre une photo quand l'IA a refusé l'appel
create function public.photo_rendre(p_user uuid, p_jour date)
returns void language sql set search_path = '' as $$
  update public.photos_compteur set nombre = greatest(0, nombre - 1)
  where user_id = p_user and jour = p_jour;
$$;

-- Compter un appel au coach, sur le même principe
create function public.coach_compter(p_user uuid, p_jour date, p_max integer)
returns integer language sql set search_path = '' as $$
  insert into public.coach_compteur as c (user_id, jour, nombre)
  values (p_user, p_jour, 1)
  on conflict (user_id, jour) do update set nombre = c.nombre + 1 where c.nombre < p_max
  returning nombre;
$$;

revoke all on function
  public.photo_compter(uuid, date, integer),
  public.photo_rendre(uuid, date),
  public.coach_compter(uuid, date, integer)
  from public, anon, authenticated;
grant execute on function
  public.photo_compter(uuid, date, integer),
  public.photo_rendre(uuid, date),
  public.coach_compter(uuid, date, integer)
  to service_role;
