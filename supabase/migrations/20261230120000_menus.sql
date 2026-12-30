-- ============================================================
-- Phase 5 : les menus et les courses ont leurs tables
-- ============================================================
-- Dans l'ancienne appli, tout était dans une seule case du profil. Ici, une ligne par jour,
-- par recette, par aliment ou par article : deux appareils ne s'effacent plus leurs changements.
--
-- Cette migration ajoute seulement : aucune table, colonne ni donnée existante ne change.
-- Les deux fonctions remplacées gardent le même comportement pour les tables d'avant.

-- Les repas prévus d'un jour : { cible, repas: { diner: { r, k, lignes: [{ a, g }] } } }
create table public.menus_jours (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  jour        date not null,
  donnees     jsonb not null check (jsonb_typeof(donnees) = 'object' and donnees ? 'repas' and octet_length(donnees::text) <= 20000),
  modifie_le  timestamptz not null default now(),
  primary key (user_id, jour)
);

-- avis : 1 (aimé), -1 (pas aimé), 0 (avis retiré)
create table public.menus_recettes (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recette   text not null check (char_length(recette) between 1 and 80),
  avis      smallint check (avis in (-1, 0, 1)),
  avis_le   timestamptz,
  mange_le  date,
  primary key (user_id, recette),
  check (avis is not null or mange_le is not null)
);

-- maison : dans le frigo ou les placards. facteur : la quantité corrigée au bilan, et le jour de ce bilan
create table public.menus_aliments (
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  aliment_id    text not null check (char_length(aliment_id) between 1 and 80),
  maison        boolean,
  maison_le     timestamptz,
  facteur       numeric check (facteur between 0.1 and 5),
  facteur_jour  date,
  facteur_le    timestamptz,
  primary key (user_id, aliment_id),
  check (maison is not null or facteur is not null),
  check ((facteur is null) = (facteur_jour is null))
);

-- Les articles cochés de la liste de courses, par semaine : les grammes déjà pris
create table public.courses (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lundi       date not null check (extract(isodow from lundi) = 1),
  aliment_id  text not null check (char_length(aliment_id) between 1 and 80),
  grammes     numeric not null check (grammes between 0 and 100000),
  modifie_le  timestamptz not null default now(),
  primary key (user_id, lundi, aliment_id)
);

do $$
declare
  t text;
begin
  foreach t in array array['menus_jours', 'menus_recettes', 'menus_aliments', 'courses'] loop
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
-- Enregistrer un envoi : les quatre nouvelles tables en plus
-- ------------------------------------------------------------
-- Deux actions de plus, pour menus_jours seulement, quand c'est l'appli qui prépare les menus :
--   creer   : ajoute le jour s'il n'existe pas, sinon ne change rien
--   ajuster : remplace un jour qui existe
create or replace function public.enregistrer_modifications(p_modifs jsonb) returns jsonb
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
  -- Les vieux menus et les vieilles courses ne servent plus
  delete from public.menus_jours where user_id = v_moi and jour < current_date - 60;
  delete from public.courses where user_id = v_moi and lundi < current_date - 60;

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
        when 'profils' then 'partie'
        when 'menus_jours' then 'jour' when 'menus_recettes' then 'recette'
        when 'menus_aliments' then 'aliment_id' when 'courses' then 'aliment_id' end;
      if v_colonne is null or v_cle is null or v_quand is null or v_action is null
         or not (v_action = 'poser'
                 or (v_action in ('corriger', 'supprimer') and v_table not in ('menus_jours', 'menus_recettes', 'menus_aliments', 'courses'))
                 or (v_action in ('creer', 'ajuster') and v_table = 'menus_jours')) then
        raise exception 'modification inconnue' using errcode = '22023';
      end if;
      n := 0;

      if v_quand <= v_recommence and v_table in ('profils', 'lignes_repas', 'pesees', 'creatine_jours',
          'menus_jours', 'menus_recettes', 'menus_aliments', 'courses') then
        null; -- faite avant « Recommencer l'installation » : l'effacement a été demandé après

      elsif v_table = 'profils' then
        if v_action <> 'poser' or v is null or v_cle not in ('profil', 'theme', 'poidsUnites', 'recents',
            'derniereProposition', 'flamme', 'bilanVu', 'tournois', 'creatine', 'styleMenus', 'coursesVues') then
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

      elsif v_table = 'menus_jours' then
        if v_action = 'creer' then
          -- Une semaine préparée par l'appli : jamais par-dessus celle d'un autre appareil
          insert into public.menus_jours (user_id, jour, donnees, modifie_le)
          values (v_moi, v_cle::date, v, v_quand)
          on conflict (user_id, jour) do nothing;
        elsif v_action = 'ajuster' then
          update public.menus_jours set donnees = v, modifie_le = v_quand
          where user_id = v_moi and jour = v_cle::date and modifie_le < v_quand;
        else
          insert into public.menus_jours as t (user_id, jour, donnees, modifie_le)
          values (v_moi, v_cle::date, v, v_quand)
          on conflict (user_id, jour) do update set donnees = excluded.donnees, modifie_le = excluded.modifie_le
            where t.modifie_le < excluded.modifie_le;
        end if;
        get diagnostics n = row_count;

      elsif v_table = 'menus_recettes' then
        -- Deux choses séparées : l'avis (le plus récent gagne) et la dernière fois (la date la plus tardive)
        if v ? 'avis' then
          insert into public.menus_recettes as t (user_id, recette, avis, avis_le)
          values (v_moi, v_cle, (v ->> 'avis')::smallint, v_quand)
          on conflict (user_id, recette) do update set avis = excluded.avis, avis_le = excluded.avis_le
            where coalesce(t.avis_le, '-infinity') < excluded.avis_le;
        else
          insert into public.menus_recettes as t (user_id, recette, mange_le)
          values (v_moi, v_cle, (v ->> 'mange')::date)
          on conflict (user_id, recette) do update set mange_le = excluded.mange_le
            where coalesce(t.mange_le, '-infinity') < excluded.mange_le;
        end if;
        get diagnostics n = row_count;

      elsif v_table = 'menus_aliments' then
        -- Deux choses séparées, chacune avec son heure : à la maison ou non, et la quantité corrigée au bilan
        if v ? 'maison' then
          insert into public.menus_aliments as t (user_id, aliment_id, maison, maison_le)
          values (v_moi, v_cle, (v ->> 'maison')::boolean, v_quand)
          on conflict (user_id, aliment_id) do update set maison = excluded.maison, maison_le = excluded.maison_le
            where coalesce(t.maison_le, '-infinity') < excluded.maison_le;
        else
          insert into public.menus_aliments as t (user_id, aliment_id, facteur, facteur_jour, facteur_le)
          values (v_moi, v_cle, (v ->> 'facteur')::numeric, (v ->> 'jour')::date, v_quand)
          on conflict (user_id, aliment_id) do update
            set facteur = excluded.facteur, facteur_jour = excluded.facteur_jour, facteur_le = excluded.facteur_le
            where coalesce(t.facteur_le, '-infinity') < excluded.facteur_le;
        end if;
        get diagnostics n = row_count;

      elsif v_table = 'courses' then
        -- Clé : « 2026-12-28|c9100 ». Décocher : 0 gramme.
        insert into public.courses as t (user_id, lundi, aliment_id, grammes, modifie_le)
        values (v_moi, split_part(v_cle, '|', 1)::date, substr(v_cle, strpos(v_cle, '|') + 1), (v ->> 'grammes')::numeric, v_quand)
        on conflict (user_id, lundi, aliment_id) do update set grammes = excluded.grammes, modifie_le = excluded.modifie_le
          where t.modifie_le < excluded.modifie_le;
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
-- « Repartir de zéro » efface aussi les menus, comme dans l'ancienne appli
-- ------------------------------------------------------------
create or replace function public.recommencer_installation(p_donnees jsonb) returns void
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
  delete from public.menus_jours where user_id = v_moi;
  delete from public.menus_recettes where user_id = v_moi;
  delete from public.menus_aliments where user_id = v_moi;
  delete from public.courses where user_id = v_moi;
  delete from public.notif_prevues where user_id = v_moi and envoyee is null;
  insert into public.profils (user_id, donnees, parties_le, recommence_le, modifie_le)
  values (v_moi, p_donnees, '{}'::jsonb, v_quand, v_quand)
  on conflict (user_id) do update
    set donnees = excluded.donnees, parties_le = excluded.parties_le,
        recommence_le = excluded.recommence_le, modifie_le = excluded.modifie_le;
end
$$;

-- Seulement une personne connectée (« replace » garde les droits, on les redonne pour en être sûr)
revoke all on function public.enregistrer_modifications(jsonb), public.recommencer_installation(jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.enregistrer_modifications(jsonb), public.recommencer_installation(jsonb) to authenticated;
