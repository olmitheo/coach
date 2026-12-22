-- ============================================================
-- coach.sql : l'historique du chat avec le coach, et le plafond de sécurité
-- À lancer une fois dans Supabase : SQL Editor › New query › coller › Run
-- (on peut le relancer sans risque)
-- ============================================================

-- 1. L'historique du chat : une ligne par message.
--    RLS : chaque compte ne peut lire, ajouter, modifier ou supprimer QUE ses propres messages.
create table if not exists public.coach_messages (
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id       text not null check (char_length(id) <= 60),
  cree_le  timestamptz not null default now(),
  auteur   text not null check (auteur in ('moi', 'coach')),
  texte    text not null check (char_length(texte) <= 6000),
  actions  jsonb not null default '[]'::jsonb,
  primary key (user_id, id)
);
create index if not exists coach_messages_par_date on public.coach_messages (user_id, cree_le);

alter table public.coach_messages enable row level security;
drop policy if exists "chacun ses donnees" on public.coach_messages;
create policy "chacun ses donnees" on public.coach_messages for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
revoke all on public.coach_messages from anon;
grant select, insert, update, delete on public.coach_messages to authenticated;

-- 2. Le compteur du plafond (200 appels par jour et par compte, contre les bugs en boucle).
--    RLS activée et AUCUNE règle : l'appli ne peut ni le lire ni le remettre à zéro.
--    Seule l'Edge Function « coach » (côté serveur) y a accès.
create table if not exists public.coach_compteur (
  user_id uuid not null references auth.users (id) on delete cascade,
  jour    date not null,
  nombre  integer not null default 0 check (nombre >= 0),
  primary key (user_id, jour)
);
alter table public.coach_compteur enable row level security;
revoke all on public.coach_compteur from anon, authenticated;
grant select, insert, update, delete on public.coach_compteur to service_role;

-- 3. Compter un appel, en une seule opération. Répond le nouveau total, ou rien si le plafond est atteint.
create or replace function public.coach_compter(p_user uuid, p_jour date, p_max integer)
returns integer language sql set search_path = '' as $$
  insert into public.coach_compteur as c (user_id, jour, nombre)
  values (p_user, p_jour, 1)
  on conflict (user_id, jour) do update set nombre = c.nombre + 1 where c.nombre < p_max
  returning nombre;
$$;
revoke all on function public.coach_compter(uuid, date, integer) from public, anon, authenticated;
grant execute on function public.coach_compter(uuid, date, integer) to service_role;
