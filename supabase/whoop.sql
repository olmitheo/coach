-- ============================================================
-- whoop.sql : les tables de la connexion Whoop
-- À lancer une fois dans Supabase : SQL Editor › New query › coller › Run
-- ============================================================

-- 1. Les clés de connexion à Whoop (jetons d'accès et de renouvellement).
--    RLS activée et AUCUNE règle : l'appli ne peut ni lire ni écrire cette table.
--    Seules les Edge Functions (côté serveur) y ont accès.
create table if not exists public.whoop_connexions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  access_token text not null,
  refresh_token text,
  expire_le timestamptz not null,
  connecte_le timestamptz not null default now(),
  derniere_synchro timestamptz
);
alter table public.whoop_connexions enable row level security;
revoke all on public.whoop_connexions from anon, authenticated;

-- 2. Les codes « state » à usage unique : ils relient la connexion Whoop à ton compte.
--    Même protection : invisibles pour l'appli.
create table if not exists public.whoop_etats (
  etat text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  retour text not null,
  cree_le timestamptz not null default now()
);
alter table public.whoop_etats enable row level security;
revoke all on public.whoop_etats from anon, authenticated;

-- 3. Les données Whoop : séances, sommeil, récupération, dépense de la journée.
--    Chacun lit seulement les siennes ; seules les Edge Functions les écrivent et les effacent.
create table if not exists public.whoop_donnees (
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('seance', 'sommeil', 'recuperation', 'cycle')),
  whoop_id text not null,
  jour date not null,
  donnees jsonb not null,
  maj_le timestamptz not null default now(),
  primary key (user_id, type, whoop_id)
);
alter table public.whoop_donnees enable row level security;
revoke all on public.whoop_donnees from anon, authenticated;
grant select on public.whoop_donnees to authenticated;
drop policy if exists "whoop_donnees : lire les siennes" on public.whoop_donnees;
create policy "whoop_donnees : lire les siennes" on public.whoop_donnees
  for select to authenticated using ((select auth.uid()) = user_id);
create index if not exists whoop_donnees_jour on public.whoop_donnees (user_id, jour);

-- 4. Les droits du rôle serveur (service_role), utilisé seulement par les Edge Functions.
--    Dans ce projet, les nouvelles tables ne lui donnent aucun droit automatiquement.
grant select, insert, update, delete on public.whoop_connexions, public.whoop_etats, public.whoop_donnees to service_role;
