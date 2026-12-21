-- ============================================================
-- Coach : les notifications de rappel
-- ============================================================
-- À coller dans Supabase : SQL Editor > New query > coller > Run.
-- On peut le relancer sans risque.
-- Même règle que les autres tables : chacun ne lit et ne modifie QUE ses propres lignes (RLS).

-- 1. Les abonnements : un par téléphone où les notifications sont activées
create table if not exists public.notif_abonnements (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint    text not null,   -- l'adresse fournie par Apple pour joindre ce téléphone
  p256dh      text not null,   -- la clé publique du téléphone (pour chiffrer le message)
  auth        text not null,
  fuseau      text,            -- le fuseau horaire du téléphone (ex. Europe/Paris)
  modifie_le  timestamptz not null default now(),
  primary key (user_id, endpoint)
);

-- 2. Les rappels prévus par l'appli pour les jours qui viennent
--    (l'appli les retire dès que la chose est faite : repas noté, séance faite…)
create table if not exists public.notif_prevues (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cle         text not null,   -- ex. dejeuner-2026-12-21
  type        text not null,   -- dejeuner, diner, seance, pesee, bilan, palier, record
  quand       timestamptz not null,  -- à partir de quand l'envoyer
  expire      timestamptz not null,  -- trop tard après
  fuseau      text not null,
  titre       text not null,
  texte       text not null,
  lien        text not null,   -- l'écran à ouvrir (#repas, #sport…)
  envoyee     timestamptz,     -- rempli par le serveur une fois envoyée
  jour_envoi  date,            -- le jour (heure du téléphone) de l'envoi : pour le maximum de 3 par jour
  primary key (user_id, cle)
);
create index if not exists notif_prevues_a_envoyer on public.notif_prevues (quand) where envoyee is null;

-- Sécurité : Row Level Security, « chacun ses données »
alter table public.notif_abonnements enable row level security;
alter table public.notif_prevues enable row level security;
drop policy if exists "chacun ses donnees" on public.notif_abonnements;
create policy "chacun ses donnees" on public.notif_abonnements for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "chacun ses donnees" on public.notif_prevues;
create policy "chacun ses donnees" on public.notif_prevues for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.notif_abonnements, public.notif_prevues from anon;
grant select, insert, update, delete on public.notif_abonnements, public.notif_prevues to authenticated;
grant select, insert, update, delete on public.notif_abonnements, public.notif_prevues to service_role;

-- 3. Un mot de passe interne, créé ici au hasard, que seule la tâche planifiée connaît :
--    il empêche n'importe qui de déclencher l'envoi. Personne ne le voit (ni l'appli, ni toi).
create table if not exists public.notif_cle_cron (
  id      int primary key check (id = 1),
  secret  text not null
);
alter table public.notif_cle_cron enable row level security; -- aucune règle : personne via l'appli
revoke all on public.notif_cle_cron from anon, authenticated;
grant select on public.notif_cle_cron to service_role;
insert into public.notif_cle_cron (id, secret)
  values (1, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
  on conflict (id) do nothing;

-- 4. La tâche planifiée (Cron) : toutes les 5 minutes, elle appelle la fonction « notifications »
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
select cron.unschedule('notifications') where exists (select 1 from cron.job where jobname = 'notifications');
select cron.schedule('notifications', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://kxfzyexpoqpabbbsuilk.supabase.co/functions/v1/notifications',
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-cron', (select secret from public.notif_cle_cron where id = 1)),
    body := '{"action":"envoyer"}'::jsonb
  );
$$);
