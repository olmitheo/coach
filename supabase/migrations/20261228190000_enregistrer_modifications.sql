-- ============================================================
-- Phase 5 : enregistrer les modifications, une par une
-- ============================================================
-- Supabase est la source principale. Le téléphone envoie ses modifications, avec l'heure
-- où elles ont été faites : la plus récente gagne, ligne par ligne.
-- Un envoi reçu deux fois ne change rien : ses modifications ne sont plus les plus récentes.
--
-- Cette migration ajoute seulement : aucune colonne ni donnée existante ne change.

alter table public.favoris add column modifie_le timestamptz not null default now();

-- parties_le : quand chaque partie de « donnees » a changé ({"profil": "2026-…"})
-- recommence_le : le dernier « Recommencer l'installation »
alter table public.profils
  add column parties_le jsonb not null default '{}'::jsonb,
  add column recommence_le timestamptz;

-- La créatine : une ligne par jour coché ou décoché
create table public.creatine_jours (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  jour        date not null,
  prise       boolean not null,
  modifie_le  timestamptz not null default now(),
  primary key (user_id, jour)
);

-- Ce qui a été supprimé, et quand : un vieil ajout arrivé en retard ne le fait pas revenir
create table public.suppressions (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nom_table  text not null check (char_length(nom_table) <= 40),
  cle        text not null check (char_length(cle) <= 80),
  quand      timestamptz not null,
  primary key (user_id, nom_table, cle)
);

do $$
declare
  t text;
begin
  foreach t in array array['creatine_jours', 'suppressions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
    execute format(
      'create policy "chacun ses donnees" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    -- Pas de droit pour le serveur (service_role) : il n'en a pas besoin
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end
$$;

-- ------------------------------------------------------------
-- Enregistrer un envoi : au plus 100 modifications et 300 000 octets
-- ------------------------------------------------------------
-- Une modification : { id, table, action, cle, valeur, quand }
--   poser     : ajoute la ligne ou la remplace
--   corriger  : la remplace seulement si elle existe encore
--   supprimer
-- Réponse, dans le même ordre : [{ id, etat }], avec etat = faite, ignoree (plus récent déjà là)
-- ou refusee (valeur impossible). Une modification refusée n'empêche pas les autres.
--
-- SECURITY INVOKER : la fonction a les droits de la personne connectée, la RLS s'applique.
create function public.enregistrer_modifications(p_modifs jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_moi        uuid := auth.uid();
  v_recommence timestamptz;
  v_reponse    jsonb := '[]'::jsonb;
  m            jsonb;
  v            jsonb;
  v_table      text;
  v_action     text;
  v_cle        text;
  v_quand      timestamptz;
  v_colonne    text;
  v_etat       text;
  n            integer;
begin
  if v_moi is null then
    raise exception 'connexion requise' using errcode = '42501';
  end if;
  if p_modifs is null or jsonb_typeof(p_modifs) <> 'array' then
    raise exception 'une liste est attendue' using errcode = '22023';
  end if;
  if jsonb_array_length(p_modifs) > 100 or octet_length(p_modifs::text) > 300000 then
    raise exception 'envoi trop gros' using errcode = '54000';
  end if;

  -- Deux appareils du même compte passent l'un après l'autre
  perform pg_advisory_xact_lock(hashtextextended('coach:' || v_moi::text, 0));
  select recommence_le into v_recommence from public.profils where user_id = v_moi;
  delete from public.suppressions where user_id = v_moi and quand < now() - interval '1 year';

  for m in select e.valeur from jsonb_array_elements(p_modifs) with ordinality as e (valeur, rang) order by e.rang loop
    begin
      v_table := m ->> 'table';
      v_action := m ->> 'action';
      v_cle := m ->> 'cle';
      v := m -> 'valeur';
      -- Un téléphone en avance ne gagne pas toujours : son heure est ramenée à celle du serveur
      v_quand := least((m ->> 'quand')::timestamptz, clock_timestamp());
      v_colonne := case v_table
        when 'lignes_repas' then 'id' when 'plats' then 'id' when 'aliments_perso' then 'id'
        when 'pesees' then 'jour' when 'creatine_jours' then 'jour' when 'favoris' then 'aliment_id'
        when 'profils' then 'partie' end;
      if v_colonne is null or v_cle is null or v_quand is null
         or v_action is null or v_action not in ('poser', 'corriger', 'supprimer') then
        raise exception 'modification inconnue' using errcode = '22023';
      end if;
      n := 0;

      if v_quand <= v_recommence and v_table in ('profils', 'lignes_repas', 'pesees', 'creatine_jours') then
        null; -- faite avant « Recommencer l'installation » : l'effacement a été demandé après

      elsif v_table = 'profils' then
        if v_action <> 'poser' or v is null or v_cle not in ('profil', 'theme', 'poidsUnites', 'recents',
            'derniereProposition', 'flamme', 'bilanVu', 'tournois', 'creatine') then
          raise exception 'partie inconnue' using errcode = '22023';
        end if;
        -- Seule cette partie change, le reste du bloc est gardé
        insert into public.profils as p (user_id, donnees, parties_le, modifie_le)
        values (v_moi, jsonb_build_object(v_cle, v), jsonb_build_object(v_cle, v_quand), v_quand)
        on conflict (user_id) do update
          set donnees = p.donnees || excluded.donnees,
              parties_le = p.parties_le || excluded.parties_le,
              modifie_le = greatest(p.modifie_le, excluded.modifie_le)
          where coalesce((p.parties_le ->> v_cle)::timestamptz, '-infinity') < v_quand;
        get diagnostics n = row_count;

      elsif v_action = 'supprimer' then
        execute format('delete from public.%I where user_id = $1 and %I::text = $2 and modifie_le <= $3', v_table, v_colonne)
          using v_moi, v_cle, v_quand;
        get diagnostics n = row_count;
        insert into public.suppressions as s (user_id, nom_table, cle, quand) values (v_moi, v_table, v_cle, v_quand)
        on conflict (user_id, nom_table, cle) do update set quand = excluded.quand where s.quand < excluded.quand;

      elsif exists (select from public.suppressions
                    where user_id = v_moi and nom_table = v_table and cle = v_cle and quand >= v_quand) then
        null; -- supprimée depuis

      else
        if v_action = 'corriger' then
          execute format('select count(*) from public.%I where user_id = $1 and %I::text = $2', v_table, v_colonne)
            into n using v_moi, v_cle;
        end if;
        if v_action = 'poser' or n > 0 then
          case v_table
            when 'lignes_repas' then
              insert into public.lignes_repas as t (user_id, id, jour, repas, ordre, aliment_id, mange, prevu, portion, modifie_le)
              values (v_moi, v_cle, (v ->> 'jour')::date, v ->> 'repas', coalesce((v ->> 'ordre')::integer, 0),
                      v ->> 'aliment_id', (v ->> 'mange')::numeric, (v ->> 'prevu')::numeric, v ->> 'portion', v_quand)
              on conflict (user_id, id) do update
                set jour = excluded.jour, repas = excluded.repas, ordre = excluded.ordre, aliment_id = excluded.aliment_id,
                    mange = excluded.mange, prevu = excluded.prevu, portion = excluded.portion, modifie_le = excluded.modifie_le
                where t.modifie_le < excluded.modifie_le;
            when 'pesees' then
              insert into public.pesees as t (user_id, jour, kg, modifie_le)
              values (v_moi, v_cle::date, (v ->> 'kg')::numeric, v_quand)
              on conflict (user_id, jour) do update set kg = excluded.kg, modifie_le = excluded.modifie_le
                where t.modifie_le < excluded.modifie_le;
            when 'plats' then
              insert into public.plats as t (user_id, id, ordre, nom, lignes, modifie_le)
              values (v_moi, v_cle, coalesce((v ->> 'ordre')::integer, 0), v ->> 'nom', v -> 'lignes', v_quand)
              on conflict (user_id, id) do update
                set ordre = excluded.ordre, nom = excluded.nom, lignes = excluded.lignes, modifie_le = excluded.modifie_le
                where t.modifie_le < excluded.modifie_le;
            when 'favoris' then
              insert into public.favoris as t (user_id, aliment_id, ordre, modifie_le)
              values (v_moi, v_cle, coalesce((v ->> 'ordre')::integer, 0), v_quand)
              on conflict (user_id, aliment_id) do update set ordre = excluded.ordre, modifie_le = excluded.modifie_le
                where t.modifie_le < excluded.modifie_le;
            when 'aliments_perso' then
              insert into public.aliments_perso as t (user_id, id, donnees, modifie_le)
              values (v_moi, v_cle, v, v_quand)
              on conflict (user_id, id) do update set donnees = excluded.donnees, modifie_le = excluded.modifie_le
                where t.modifie_le < excluded.modifie_le;
            when 'creatine_jours' then
              insert into public.creatine_jours as t (user_id, jour, prise, modifie_le)
              values (v_moi, v_cle::date, (v ->> 'prise')::boolean, v_quand)
              on conflict (user_id, jour) do update set prise = excluded.prise, modifie_le = excluded.modifie_le
                where t.modifie_le < excluded.modifie_le;
          end case;
          get diagnostics n = row_count;
        end if;
      end if;
      v_etat := case when n > 0 then 'faite' else 'ignoree' end;
    exception
      -- Une valeur impossible : seule cette modification est annulée. Toute autre erreur annule l'envoi entier.
      when data_exception or integrity_constraint_violation then
        v_etat := 'refusee';
    end;
    v_reponse := v_reponse || jsonb_build_object('id', m -> 'id', 'etat', v_etat);
  end loop;
  return v_reponse;
end
$$;

-- ------------------------------------------------------------
-- « Recommencer l'installation » : tout ou rien
-- ------------------------------------------------------------
-- p_donnees : ce que l'appli garde (allergies, réglages, tournois à venir…).
-- Les plats, favoris, aliments perso, messages du coach et données Whoop ne sont pas touchés.
create function public.recommencer_installation(p_donnees jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_moi   uuid := auth.uid();
  v_quand timestamptz;
begin
  if v_moi is null then
    raise exception 'connexion requise' using errcode = '42501';
  end if;
  if p_donnees is null or jsonb_typeof(p_donnees) <> 'object' or p_donnees ? 'profil' then
    raise exception 'données inattendues' using errcode = '22023';
  end if;
  if octet_length(p_donnees::text) > 100000 then
    raise exception 'envoi trop gros' using errcode = '54000';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('coach:' || v_moi::text, 0));
  v_quand := clock_timestamp();
  delete from public.lignes_repas where user_id = v_moi;
  delete from public.pesees where user_id = v_moi;
  delete from public.creatine_jours where user_id = v_moi;
  delete from public.seances_sport where user_id = v_moi;
  delete from public.semaines_sport where user_id = v_moi;
  delete from public.notif_prevues where user_id = v_moi and envoyee is null;
  insert into public.profils (user_id, donnees, parties_le, recommence_le, modifie_le)
  values (v_moi, p_donnees, '{}'::jsonb, v_quand, v_quand)
  on conflict (user_id) do update
    set donnees = excluded.donnees, parties_le = excluded.parties_le,
        recommence_le = excluded.recommence_le, modifie_le = excluded.modifie_le;
end
$$;

-- Seulement une personne connectée
revoke all on function public.enregistrer_modifications(jsonb), public.recommencer_installation(jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.enregistrer_modifications(jsonb), public.recommencer_installation(jsonb) to authenticated;
