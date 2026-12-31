-- ============================================================
-- Phase 7 : Whoop et les notifications
-- ============================================================
-- Cette migration ajoute seulement : aucune donnée existante ne change.
-- Aucun secret ici : le mot de passe interne du Cron est créé au hasard dans la base.

-- ------------------------------------------------------------
-- 1. Whoop : l'appli peut savoir si le compte est relié
-- ------------------------------------------------------------
-- Vrai quand Whoop refuse de renouveler les jetons : il faut redonner l'autorisation
alter table public.whoop_connexions add column a_renouveler boolean not null default false;

-- Chacun lit l'état de SA connexion. Les jetons restent interdits : ces colonnes ne sont pas dans la liste.
create policy "whoop_connexions : lire la sienne" on public.whoop_connexions
  for select to authenticated using ((select auth.uid()) = user_id);
grant select (user_id, connecte_le, derniere_synchro, a_renouveler) on public.whoop_connexions to authenticated;

-- ------------------------------------------------------------
-- 2. Les rappels prévus, remplacés en une seule fois
-- ------------------------------------------------------------
-- p_rappels : tous les rappels des prochains jours. Ceux qui n'y sont plus sont retirés.
-- Une félicitation (record, palier) s'ajoute une seule fois, et n'est jamais retirée.
-- Un rappel déjà envoyé ne change plus : il compte dans le maximum de 3 par jour.
create function public.programmer_rappels(p_rappels jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_moi uuid := auth.uid();
begin
  if v_moi is null then
    raise exception 'connexion requise' using errcode = '42501';
  end if;
  if p_rappels is null or jsonb_typeof(p_rappels) <> 'array' then
    raise exception 'une liste est attendue' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rappels) > 60 or octet_length(p_rappels::text) > 60000 then
    raise exception 'envoi trop gros' using errcode = '54000';
  end if;
  if exists (
    select from jsonb_to_recordset(p_rappels) as r (cle text, type text, quand timestamptz, expire timestamptz, fuseau text, titre text, texte text, lien text)
    where r.cle is null or char_length(r.cle) not between 1 and 80
       or r.type is null or r.type not in ('dejeuner', 'diner', 'seance', 'pesee', 'bilan', 'felicitation')
       or r.quand is null or r.expire is null or r.expire <= r.quand or r.quand > now() + interval '15 days'
       or r.fuseau is null or char_length(r.fuseau) > 60
       or r.titre is null or char_length(r.titre) not between 1 and 80
       or r.texte is null or char_length(r.texte) not between 1 and 300
       -- Une page de l'appli, jamais un autre site
       or r.lien is null or r.lien !~ '^/[a-z-]*$'
  ) then
    raise exception 'rappel inattendu' using errcode = '22023';
  end if;

  -- Deux appareils du même compte passent l'un après l'autre
  perform pg_advisory_xact_lock(hashtextextended('coach-rappels:' || v_moi::text, 0));
  delete from public.notif_prevues
    where user_id = v_moi and envoyee is null and type <> 'felicitation'
      and cle not in (select r.cle from jsonb_to_recordset(p_rappels) as r (cle text));
  insert into public.notif_prevues as n (user_id, cle, type, quand, expire, fuseau, titre, texte, lien)
    select distinct on (r.cle) v_moi, r.cle, r.type, r.quand, r.expire, r.fuseau, r.titre, r.texte, r.lien
    from jsonb_to_recordset(p_rappels) as r (cle text, type text, quand timestamptz, expire timestamptz, fuseau text, titre text, texte text, lien text)
    order by r.cle
  on conflict (user_id, cle) do update
    set type = excluded.type, quand = excluded.quand, expire = excluded.expire, fuseau = excluded.fuseau,
        titre = excluded.titre, texte = excluded.texte, lien = excluded.lien
    where n.envoyee is null and n.type <> 'felicitation';
end
$$;
revoke all on function public.programmer_rappels(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.programmer_rappels(jsonb) to authenticated;

-- ------------------------------------------------------------
-- 3. La tâche planifiée
-- ------------------------------------------------------------
-- L'adresse de la fonction « notifications ». C'est elle qui l'écrit, quand un premier téléphone s'abonne :
-- vide jusque-là, donc une base d'essai n'appelle jamais personne.
alter table public.notif_cle_cron add column adresse text check (adresse ~ '^https?://[^/]+/functions/v1/notifications$');
grant update (adresse) on public.notif_cle_cron to service_role;

-- Un mot de passe interne au hasard : sans lui, personne ne peut déclencher l'envoi. Personne ne le voit.
insert into public.notif_cle_cron (id, secret)
  values (1, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
  on conflict (id) do nothing;

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Toutes les 5 minutes, et seulement s'il y a un rappel à envoyer
select cron.schedule('notifications', '*/5 * * * *', $$
  select net.http_post(
    url := c.adresse,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron', c.secret),
    body := '{"action":"envoyer"}'::jsonb
  )
  from public.notif_cle_cron c
  where c.id = 1 and c.adresse is not null
    and exists (select from public.notif_prevues where envoyee is null and quand <= now() and expire > now());
$$);

-- Une fois par jour : les vieux rappels et le journal du Cron
select cron.schedule('menage-notifications', '17 3 * * *', $$
  delete from public.notif_prevues where expire < now() - interval '14 days';
  delete from cron.job_run_details where end_time < now() - interval '7 days';
$$);
