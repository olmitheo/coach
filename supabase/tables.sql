-- ============================================================
-- Coach : les tables de la sauvegarde en ligne, et leur sécurité
-- ============================================================
-- À coller dans Supabase : SQL Editor > New query > coller > Run.
-- On peut le relancer sans risque : il ne crée que ce qui manque.
--
-- Chaque ligne porte l'identifiant de son propriétaire (user_id).
-- La Row Level Security (RLS) est activée sur toutes les tables :
-- un utilisateur connecté ne peut lire, ajouter, modifier ou supprimer QUE ses propres lignes.
-- Un visiteur non connecté ne peut rien lire du tout.

-- 1. Le profil, le thème, les poids d'unité modifiés et les aliments récents
create table if not exists public.profils (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  donnees     jsonb not null default '{}'::jsonb,
  modifie_le  timestamptz not null default now()
);

-- 2. Les repas : une ligne par aliment mangé
create table if not exists public.lignes_repas (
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
create index if not exists lignes_repas_par_jour on public.lignes_repas (user_id, jour);

-- 3. Les pesées : une par jour
create table if not exists public.pesees (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  jour        date not null,
  kg          numeric not null check (kg > 0 and kg < 400),
  modifie_le  timestamptz not null default now(),
  primary key (user_id, jour)
);

-- 4. Les plats enregistrés (leurs aliments sont rangés dans « lignes »)
create table if not exists public.plats (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null,
  ordre       integer not null default 0,
  nom         text not null,
  lignes      jsonb not null default '[]'::jsonb,
  modifie_le  timestamptz not null default now(),
  primary key (user_id, id)
);

-- 5. Les favoris
create table if not exists public.favoris (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  aliment_id  text not null,
  ordre       integer not null default 0,
  primary key (user_id, aliment_id)
);

-- 6. Les aliments créés par l'utilisateur
create table if not exists public.aliments_perso (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null,
  donnees     jsonb not null,
  modifie_le  timestamptz not null default now(),
  primary key (user_id, id)
);

-- ============================================================
-- Sécurité : Row Level Security sur les 6 tables
-- ============================================================
-- La règle « chacun ses données » : la ligne doit appartenir à l'utilisateur connecté,
-- pour lire (using) comme pour écrire (with check).
do $$
declare
  t text;
begin
  foreach t in array array['profils', 'lignes_repas', 'pesees', 'plats', 'favoris', 'aliments_perso'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "chacun ses donnees" on public.%I', t);
    execute format(
      'create policy "chacun ses donnees" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
    -- Seuls les utilisateurs connectés passent ; les visiteurs anonymes n'ont aucun droit
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end
$$;

-- ============================================================
-- Vérification : lance ces deux requêtes après le script
-- ============================================================
-- a) Chaque table doit afficher rls_active = true :
--    select tablename, rowsecurity as rls_active from pg_tables
--    where schemaname = 'public' order by tablename;
--
-- b) Chaque table doit avoir la règle « chacun ses donnees » (commande ALL) :
--    select tablename, policyname, cmd from pg_policies
--    where schemaname = 'public' order by tablename;
