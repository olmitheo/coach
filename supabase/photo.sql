-- ============================================================
-- photo.sql : la limite de 15 photos de repas par jour et par compte
-- À lancer une fois dans Supabase : SQL Editor › New query › coller › Run
-- ============================================================
-- Aucune photo n'est gardée ici : seulement un nombre par jour et par compte.

-- 1. Le compteur. RLS activée et AUCUNE règle : l'appli ne peut ni le lire ni le remettre à zéro.
--    Seule l'Edge Function « photo-repas » (côté serveur) y a accès.
create table if not exists public.photos_compteur (
  user_id uuid not null references auth.users (id) on delete cascade,
  jour date not null,
  nombre integer not null default 0 check (nombre >= 0),
  primary key (user_id, jour)
);
alter table public.photos_compteur enable row level security;
revoke all on public.photos_compteur from anon, authenticated;
grant select, insert, update, delete on public.photos_compteur to service_role;

-- 2. Prendre une photo sur la limite du jour, en une seule opération : même avec plusieurs
--    envois au même instant, on ne peut pas dépasser. Répond le nouveau total, ou rien si c'est fini.
create or replace function public.photo_compter(p_user uuid, p_jour date, p_max integer)
returns integer language sql set search_path = '' as $$
  insert into public.photos_compteur as c (user_id, jour, nombre)
  values (p_user, p_jour, 1)
  on conflict (user_id, jour) do update set nombre = c.nombre + 1 where c.nombre < p_max
  returning nombre;
$$;

-- 3. Rendre une photo quand Anthropic a refusé l'appel (elle n'a rien coûté).
create or replace function public.photo_rendre(p_user uuid, p_jour date)
returns void language sql set search_path = '' as $$
  update public.photos_compteur set nombre = greatest(0, nombre - 1)
  where user_id = p_user and jour = p_jour;
$$;

-- Ces deux fonctions sont réservées au serveur.
revoke all on function public.photo_compter(uuid, date, integer) from public, anon, authenticated;
revoke all on function public.photo_rendre(uuid, date) from public, anon, authenticated;
grant execute on function public.photo_compter(uuid, date, integer) to service_role;
grant execute on function public.photo_rendre(uuid, date) to service_role;
