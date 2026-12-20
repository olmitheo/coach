-- ============================================================
-- Coach V2 : les tables du sport, et leur sécurité
-- ============================================================
-- À coller dans Supabase : SQL Editor > New query > coller > Run.
-- On peut le relancer sans risque : il ne crée que ce qui manque.
-- Même règle que les autres tables : chacun ne lit et ne modifie QUE ses propres lignes.

-- 1. Le sport réellement fait : une ligne par séance notée
--    (fait comme prévu, autre chose, pas faite, séance ajoutée, résultats du test)
create table if not exists public.seances_sport (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null,
  jour        date not null,
  donnees     jsonb not null,
  modifie_le  timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists seances_sport_par_jour on public.seances_sport (user_id, jour);

-- 2. Les semaines prévues par l'appli : une ligne par semaine (le lundi)
create table if not exists public.semaines_sport (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lundi       date not null,
  donnees     jsonb not null,
  modifie_le  timestamptz not null default now(),
  primary key (user_id, lundi)
);

-- Sécurité : Row Level Security, la règle « chacun ses donnees »
do $$
declare
  t text;
begin
  foreach t in array array['seances_sport', 'semaines_sport'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "chacun ses donnees" on public.%I', t);
    execute format(
      'create policy "chacun ses donnees" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end
$$;

-- Vérification : les deux tables doivent afficher rls_active = true
--    select tablename, rowsecurity as rls_active from pg_tables
--    where schemaname = 'public' and tablename like '%_sport';
