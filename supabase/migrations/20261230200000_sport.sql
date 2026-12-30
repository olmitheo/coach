-- ============================================================
-- Phase 6 : le sport
-- ============================================================
-- Le sport ne touche jamais le profil : les références (charges, allures) et la séance en cours ont leurs tables.
--
-- Cette migration ajoute seulement : aucune table, colonne ni donnée existante ne change.
-- Les deux fonctions remplacées gardent le même comportement pour les tables d'avant.

-- Une ligne par exercice, et une pour la course (clé « course »).
-- saisie : tapée dans les réglages. seance : apprise en notant une séance. Aucune n'efface l'autre.
create table public.references_sport (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cle        text not null check (char_length(cle) between 1 and 60),
  saisie     jsonb check (jsonb_typeof(saisie) = 'object' and octet_length(saisie::text) <= 1000),
  saisie_le  timestamptz,
  seance     jsonb check (jsonb_typeof(seance) = 'object' and octet_length(seance::text) <= 1000),
  seance_le  timestamptz,
  primary key (user_id, cle)
);

-- Une seule ligne par personne. seance_id : l'identifiant qu'aura la séance une fois finie.
create table public.seance_en_cours (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  seance_id   text not null check (char_length(seance_id) between 1 and 80),
  donnees     jsonb not null check (jsonb_typeof(donnees) = 'object' and octet_length(donnees::text) <= 30000),
  modifie_le  timestamptz not null default now()
);

do $$
declare
  t text;
begin
  foreach t in array array['references_sport', 'seance_en_cours'] loop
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
-- Enregistrer un envoi : les quatre tables du sport en plus
-- ------------------------------------------------------------
-- creer et ajuster (menus_jours, semaines_sport) : c'est l'appli qui prépare la semaine.
--   creer   : ajoute la ligne si elle n'existe pas, sinon ne change rien
--   ajuster : remplace une ligne qui existe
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
        when 'menus_aliments' then 'aliment_id' when 'courses' then 'aliment_id'
        when 'seances_sport' then 'id' when 'semaines_sport' then 'lundi'
        when 'references_sport' then 'cle' when 'seance_en_cours' then 'seance_id' end;
      if v_colonne is null or v_cle is null or v_quand is null or v_action is null
         or not (case v_table
                  when 'menus_jours' then v_action in ('poser', 'creer', 'ajuster')
                  when 'semaines_sport' then v_action in ('creer', 'ajuster')
                  when 'seance_en_cours' then v_action in ('poser', 'supprimer')
                  when 'menus_recettes' then v_action = 'poser'
                  when 'menus_aliments' then v_action = 'poser'
                  when 'courses' then v_action = 'poser'
                  when 'references_sport' then v_action = 'poser'
                  else v_action in ('poser', 'corriger', 'supprimer') end) then
        raise exception 'modification inconnue' using errcode = '22023';
      end if;
      -- Ces deux tables existaient déjà, sans limite : le contrôle se fait ici
      if v_table in ('seances_sport', 'semaines_sport') and v_action <> 'supprimer'
         and (v is null or jsonb_typeof(v) <> 'object' or octet_length(v::text) > 60000) then
        raise exception 'valeur inattendue' using errcode = '22023';
      end if;
      n := 0;

      if v_quand <= v_recommence and v_table in ('profils', 'lignes_repas', 'pesees', 'creatine_jours',
          'menus_jours', 'menus_recettes', 'menus_aliments', 'courses',
          'seances_sport', 'semaines_sport', 'references_sport', 'seance_en_cours') then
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

      elsif v_table = 'semaines_sport' then
        -- Toujours préparée par l'appli : jamais par-dessus celle d'un autre appareil, sauf en partant de sa dernière version
        if extract(isodow from v_cle::date) <> 1 then
          raise exception 'un lundi est attendu' using errcode = '22023';
        end if;
        if v_action = 'creer' then
          insert into public.semaines_sport (user_id, lundi, donnees, modifie_le)
          values (v_moi, v_cle::date, v, v_quand)
          on conflict (user_id, lundi) do nothing;
        else
          update public.semaines_sport set donnees = v, modifie_le = v_quand
          where user_id = v_moi and lundi = v_cle::date and modifie_le < v_quand;
        end if;
        get diagnostics n = row_count;

      elsif v_table = 'references_sport' then
        -- Deux choses séparées, chacune avec son heure : la valeur saisie dans les réglages, et celle apprise en séance
        if v ? 'saisie' then
          insert into public.references_sport as t (user_id, cle, saisie, saisie_le)
          values (v_moi, v_cle, nullif(v -> 'saisie', 'null'), v_quand)
          on conflict (user_id, cle) do update set saisie = excluded.saisie, saisie_le = excluded.saisie_le
            where coalesce(t.saisie_le, '-infinity') < excluded.saisie_le;
        elsif v ? 'seance' then
          insert into public.references_sport as t (user_id, cle, seance, seance_le)
          values (v_moi, v_cle, nullif(v -> 'seance', 'null'), v_quand)
          on conflict (user_id, cle) do update set seance = excluded.seance, seance_le = excluded.seance_le
            where coalesce(t.seance_le, '-infinity') < excluded.seance_le;
        else
          raise exception 'référence inattendue' using errcode = '22023';
        end if;
        get diagnostics n = row_count;

      elsif v_table = 'seance_en_cours' then
        if v_action = 'supprimer' then
          -- Finie ou abandonnée. Seulement celle-ci : une autre, commencée depuis, reste.
          delete from public.seance_en_cours where user_id = v_moi and seance_id = v_cle;
          get diagnostics n = row_count;
          insert into public.suppressions as s (user_id, nom_table, cle, quand) values (v_moi, v_table, v_cle, v_quand)
          on conflict (user_id, nom_table, cle) do update set quand = excluded.quand where s.quand < excluded.quand;
        elsif not exists (select from public.suppressions
                          where user_id = v_moi and nom_table in ('seance_en_cours', 'seances_sport') and cle = v_cle)
              and not exists (select from public.seances_sport where user_id = v_moi and id = v_cle) then
          -- Finie, abandonnée ou annulée : une série envoyée en retard ne la fait pas revenir, quelle que soit son heure
          insert into public.seance_en_cours as t (user_id, seance_id, donnees, modifie_le)
          values (v_moi, v_cle, v, v_quand)
          on conflict (user_id) do update
            set seance_id = excluded.seance_id, donnees = excluded.donnees, modifie_le = excluded.modifie_le
            where t.modifie_le < excluded.modifie_le;
          get diagnostics n = row_count;
        end if;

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
            when 'seances_sport' then
              if v ->> 'id' is distinct from v_cle then
                raise exception 'identifiant inattendu' using errcode = '22023';
              end if;
              insert into public.seances_sport as t (user_id, id, jour, donnees, modifie_le)
              values (v_moi, v_cle, (v ->> 'date')::date, v, v_quand)
              on conflict (user_id, id) do update set jour = excluded.jour, donnees = excluded.donnees, modifie_le = excluded.modifie_le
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
-- « Repartir de zéro » efface aussi les références et la séance en cours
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
  delete from public.references_sport where user_id = v_moi;
  delete from public.seance_en_cours where user_id = v_moi;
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
