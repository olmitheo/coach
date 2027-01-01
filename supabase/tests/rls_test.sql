-- ============================================================
-- « Chacun ses données » : prouvé sur chaque table, avec deux comptes
-- ============================================================
-- Lancer : npm run db:test (dans web/). Tout est annulé à la fin.
-- Nouvelle table : ajoute-la dans tests.cas, sinon le premier test échoue.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select * from no_plan();

create schema tests;

-- A et B ont une ligne partout ; C n'a rien
create table tests.comptes (nom text primary key, id uuid not null);
insert into tests.comptes values
  ('A', '00000000-0000-4000-8000-00000000000a'),
  ('B', '00000000-0000-4000-8000-00000000000b'),
  ('C', '00000000-0000-4000-8000-00000000000c');
insert into auth.users (id, email) select id, lower(nom) || '@example.test' from tests.comptes;

create function tests.id(p_nom text) returns uuid language sql
  as $$ select id from tests.comptes where nom = p_nom $$;

-- genre : perso (tout sur les siennes), lecture (lire les siennes), serveur (rien),
-- journal (lire les siennes et en ajouter, sans jamais corriger ni effacer)
-- whoop_connexions est en lecture, sauf ses jetons : voir la partie 4
-- {u} est remplacé par l'identifiant du compte
create table tests.cas (tab text primary key, genre text not null, colonnes text not null, valeurs text not null, maj text not null);
insert into tests.cas values
  ('profils',           'perso',   'user_id, donnees',                      $$'{u}', '{}'$$,                                   $$donnees = '{"x":1}'$$),
  ('lignes_repas',      'perso',   'user_id, id, jour, repas, aliment_id',  $$'{u}', 'l1', '2026-01-01', 'diner', 'riz'$$,     'ordre = 9'),
  ('pesees',            'perso',   'user_id, jour, kg',                     $$'{u}', '2026-01-01', 70$$,                       'kg = 71'),
  ('plats',             'perso',   'user_id, id, nom',                      $$'{u}', 'p1', 'Plat'$$,                           'ordre = 9'),
  ('favoris',           'perso',   'user_id, aliment_id',                   $$'{u}', 'riz'$$,                                  'ordre = 9'),
  ('aliments_perso',    'perso',   'user_id, id, donnees',                  $$'{u}', 'a1', '{}'$$,                             $$donnees = '{"x":1}'$$),
  ('seances_sport',     'perso',   'user_id, id, jour, donnees',            $$'{u}', 's1', '2026-01-01', '{}'$$,               $$donnees = '{"x":1}'$$),
  ('semaines_sport',    'perso',   'user_id, lundi, donnees',               $$'{u}', '2026-01-05', '{}'$$,                     $$donnees = '{"x":1}'$$),
  ('creatine_jours',    'perso',   'user_id, jour, prise',                  $$'{u}', '2026-01-01', true$$,                     'prise = false'),
  ('suppressions',      'perso',   'user_id, nom_table, cle, quand',        $$'{u}', 'pesees', '2026-01-01', now()$$,        $$cle = 'x'$$),
  ('menus_jours',       'perso',   'user_id, jour, donnees',                $$'{u}', '2026-01-01', '{"repas":{}}'$$,           $$donnees = '{"repas":{},"cible":1}'$$),
  ('menus_recettes',    'perso',   'user_id, recette, avis',                $$'{u}', 'porridge', 1$$,                       'avis = -1'),
  ('menus_aliments',    'perso',   'user_id, aliment_id, maison',           $$'{u}', 'riz', true$$,                         'maison = false'),
  ('courses',           'perso',   'user_id, lundi, aliment_id, grammes',   $$'{u}', '2026-01-05', 'riz', 100$$,            'grammes = 0'),
  ('references_sport',  'perso',   'user_id, cle, saisie',                  $$'{u}', 'squat-barre', '{"kg":60}'$$,        $$saisie = '{"kg":61}'$$),
  ('seance_en_cours',   'perso',   'user_id, seance_id, donnees',           $$'{u}', 's9', '{}'$$,                            $$donnees = '{"x":1}'$$),
  ('coach_messages',    'perso',   'user_id, id, auteur, texte',            $$'{u}', 'm1', 'moi', 'Bonjour'$$,                 $$texte = 'x'$$),
  ('notif_abonnements', 'perso',   'user_id, endpoint, p256dh, auth',       $$'{u}', 'https://example.test', 'x', 'x'$$,       $$fuseau = 'x'$$),
  ('notif_prevues',     'perso',   'user_id, cle, type, quand, expire, fuseau, titre, texte, lien',
                                                                            $$'{u}', 'c1', 'diner', now(), now(), 'x', 'x', 'x', 'x'$$, $$titre = 'y'$$),
  ('whoop_donnees',     'lecture', 'user_id, type, whoop_id, jour, donnees', $$'{u}', 'cycle', 'w1', '2026-01-01', '{}'$$,     $$donnees = '{"x":1}'$$),
  ('whoop_connexions',  'lecture', 'user_id, access_token, expire_le',      $$'{u}', 'faux', now()$$,                          $$access_token = 'x'$$),
  ('whoop_etats',       'serveur', 'user_id, etat, retour',                 $$'{u}', 'etat-{u}', 'x'$$,                        $$retour = 'y'$$),
  ('consentements',     'journal', 'user_id, type, version, accorde',       $$'{u}', 'sante', 'v1', true$$,                    'accorde = false'),
  ('photos_compteur',   'serveur', 'user_id, jour, nombre',                 $$'{u}', '2026-01-01', 1$$,                        'nombre = 0'),
  ('coach_compteur',    'serveur', 'user_id, jour, nombre',                 $$'{u}', '2026-01-01', 1$$,                        'nombre = 0'),
  ('notif_cle_cron',    'serveur', 'id, secret',                            $$1, 'faux'$$,                                     $$secret = 'x'$$);

create function tests.ajout(p_cas tests.cas, p_nom text) returns text language sql as $$
  select format('insert into public.%I (%s) values (%s)', (p_cas).tab, (p_cas).colonnes,
                replace((p_cas).valeurs, '{u}', tests.id(p_nom)::text))
$$;

do $$
declare
  c tests.cas;
begin
  delete from public.notif_cle_cron; -- celle de la migration : le test met la sienne
  for c in select * from tests.cas loop
    execute tests.ajout(c, 'A');
    if c.tab <> 'notif_cle_cron' then execute tests.ajout(c, 'B'); end if;
  end loop;
end
$$;

-- Lance une requête comme le ferait l'API pour ce rôle et ce compte, puis l'annule.
-- Répond le nombre de lignes touchées, ou le code d'erreur (42501 = accès refusé).
create function tests.essai(p_role text, p_nom text, p_sql text) returns text language plpgsql as $$
declare
  n bigint;
  v_id uuid := tests.id(p_nom);
begin
  begin
    perform set_config('request.jwt.claims', jsonb_strip_nulls(jsonb_build_object('role', p_role, 'sub', v_id))::text, true);
    perform set_config('role', p_role, true);
    execute p_sql;
    get diagnostics n = row_count;
    raise exception using errcode = 'ZZ001'; -- annule l'essai et rend le rôle de départ
  exception
    when sqlstate 'ZZ001' then return n::text;
    when others then return sqlstate;
  end;
end
$$;

-- ------------------------------------------------------------
-- 1. Aucune table ni fonction oubliée
-- ------------------------------------------------------------
select set_eq(
  $$ select c.relname::text from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f') $$,
  'select tab from tests.cas',
  'chaque table de public est testée ici');

select is(relrowsecurity, true, relname || ' : RLS activée')
  from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') order by relname;

select set_eq(
  $$ select r || ' ' || p.proname from pg_proc p, unnest(array['anon', 'authenticated']) r
     where p.pronamespace = 'public'::regnamespace and p.proname <> 'rls_auto_enable' and has_function_privilege(r, p.oid, 'execute') $$,
  array['authenticated enregistrer_modifications', 'authenticated programmer_rappels', 'authenticated recommencer_installation'],
  'seules ces trois fonctions sont ouvertes, et seulement avec un compte');

-- ------------------------------------------------------------
-- 2. Sans connexion : tout est refusé
-- ------------------------------------------------------------
select is(tests.essai('anon', null, format('select 1 from public.%I', tab)), '42501', tab || ' : visiteur, lire refusé') from tests.cas order by tab;
select is(tests.essai('anon', null, tests.ajout(c, 'C')), '42501', tab || ' : visiteur, ajouter refusé') from tests.cas c order by tab;
select is(tests.essai('anon', null, format('update public.%I set %s', tab, maj)), '42501', tab || ' : visiteur, modifier refusé') from tests.cas order by tab;
select is(tests.essai('anon', null, format('delete from public.%I', tab)), '42501', tab || ' : visiteur, supprimer refusé') from tests.cas order by tab;

-- ------------------------------------------------------------
-- 3. Tables personnelles : A et B ne se voient pas
-- ------------------------------------------------------------
-- Sans filtre, chacun ne touche que sa ligne, alors que la table en contient deux
select is(tests.essai('authenticated', nom, format('select 1 from public.%I', tab)), '1', tab || ' : ' || nom || ' lit seulement sa ligne')
  from tests.cas, unnest(array['A', 'B']) nom where genre = 'perso' order by tab, nom;
select is(tests.essai('authenticated', nom, format('update public.%I set %s', tab, maj)), '1', tab || ' : ' || nom || ' modifie seulement sa ligne')
  from tests.cas, unnest(array['A', 'B']) nom where genre = 'perso' order by tab, nom;
select is(tests.essai('authenticated', nom, format('delete from public.%I', tab)), '1', tab || ' : ' || nom || ' supprime seulement sa ligne')
  from tests.cas, unnest(array['A', 'B']) nom where genre = 'perso' order by tab, nom;

-- B vise exprès la ligne de A
select is(tests.essai('authenticated', 'B', format('select 1 from public.%I where user_id = %L', tab, tests.id('A'))), '0', tab || ' : B ne lit pas la ligne de A')
  from tests.cas where genre = 'perso' order by tab;
select is(tests.essai('authenticated', 'B', format('update public.%I set %s where user_id = %L', tab, maj, tests.id('A'))), '0', tab || ' : B ne modifie pas la ligne de A')
  from tests.cas where genre = 'perso' order by tab;
select is(tests.essai('authenticated', 'B', format('delete from public.%I where user_id = %L', tab, tests.id('A'))), '0', tab || ' : B ne supprime pas la ligne de A')
  from tests.cas where genre = 'perso' order by tab;

-- C, sans données : il ajoute pour lui, jamais au nom d'un autre
select is(tests.essai('authenticated', 'C', format('select 1 from public.%I', tab)), '0', tab || ' : C ne voit rien')
  from tests.cas where genre = 'perso' order by tab;
select is(tests.essai('authenticated', 'C', tests.ajout(c, 'C')), '1', tab || ' : C ajoute sa ligne')
  from tests.cas c where genre = 'perso' order by tab;
select is(tests.essai('authenticated', 'B', tests.ajout(c, 'C')), '42501', tab || ' : B n''ajoute rien au nom de C')
  from tests.cas c where genre = 'perso' order by tab;
select is(tests.essai('authenticated', 'B', format('update public.%I set user_id = %L', tab, tests.id('C'))), '42501', tab || ' : B ne donne pas sa ligne à C')
  from tests.cas where genre = 'perso' order by tab;

-- ------------------------------------------------------------
-- 4. Whoop : chacun lit les siennes, personne n'écrit
-- ------------------------------------------------------------
select is(tests.essai('authenticated', nom, format('select 1 from public.%I', tab)), '1', tab || ' : ' || nom || ' lit seulement sa ligne')
  from tests.cas, unnest(array['A', 'B']) nom where genre in ('lecture', 'journal') order by tab, nom;
select is(tests.essai('authenticated', 'B', format('select 1 from public.%I where user_id = %L', tab, tests.id('A'))), '0', tab || ' : B ne lit pas la ligne de A')
  from tests.cas where genre in ('lecture', 'journal') order by tab;

-- L'accord : chacun ajoute le sien. Ni le nom d'un autre, ni une fausse date, ni une correction
select is(tests.essai('authenticated', 'C', $$insert into public.consentements (type, version, accorde) values ('whoop', 'v1', true)$$), '1', 'consentements : C donne son accord');
select is(tests.essai('authenticated', 'B', format('insert into public.consentements (user_id, type, version, accorde) values (%L, ''sante'', ''v1'', true)', tests.id('A'))), '42501', 'consentements : B ne décide pas pour A');
select is(tests.essai('authenticated', 'B', $$insert into public.consentements (type, version, accorde, le) values ('sante', 'v1', true, '2020-01-01')$$), '42501', 'consentements : la date ne se choisit pas');
select is(tests.essai('authenticated', 'B', $$insert into public.consentements (type, version, accorde) values ('pub', 'v1', true)$$), '23514', 'consentements : type inconnu refusé');
select is(tests.essai('service_role', null, 'select 1 from public.consentements'), '42501', 'consentements : le serveur n''y touche pas');

-- L'état de la connexion se lit, jamais les jetons : même les siens
select is(tests.essai('authenticated', 'A', 'select user_id, connecte_le, derniere_synchro, a_renouveler from public.whoop_connexions'), '1', 'whoop_connexions : A lit l''état de sa connexion');
select is(tests.essai('authenticated', 'A', format('select %s from public.whoop_connexions', colonne)), '42501', 'whoop_connexions : ' || colonne || ' refusé')
  from unnest(array['access_token', 'refresh_token', 'expire_le', '*']) colonne;

-- ------------------------------------------------------------
-- 5. Refusé à tout compte connecté
-- ------------------------------------------------------------
select is(tests.essai('authenticated', nom, format('select 1 from public.%I', tab)), '42501', tab || ' : ' || nom || ', lire refusé')
  from tests.cas, unnest(array['A', 'B']) nom where genre = 'serveur' order by tab, nom;
select is(tests.essai('authenticated', 'C', tests.ajout(c, 'C')), '42501', tab || ' : ajouter refusé')
  from tests.cas c where genre in ('serveur', 'lecture', 'journal') order by tab;
select is(tests.essai('authenticated', nom, format('update public.%I set %s', tab, maj)), '42501', tab || ' : ' || nom || ', modifier refusé')
  from tests.cas, unnest(array['A', 'B']) nom where genre in ('serveur', 'lecture', 'journal') order by tab, nom;
select is(tests.essai('authenticated', nom, format('delete from public.%I', tab)), '42501', tab || ' : ' || nom || ', supprimer refusé')
  from tests.cas, unnest(array['A', 'B']) nom where genre in ('serveur', 'lecture', 'journal') order by tab, nom;

-- TRUNCATE vide une table sans regarder la RLS
select is(tests.essai('authenticated', 'B', format('truncate public.%I', tab)), '42501', tab || ' : vider la table refusé') from tests.cas order by tab;

select is(tests.essai(role, 'B', appel), '42501', role || ' : ' || appel || ' refusé')
  from unnest(array['anon', 'authenticated']) role,
       unnest(array[
         'select public.photo_compter(auth.uid(), current_date, 15)',
         'select public.photo_rendre(auth.uid(), current_date)',
         'select public.coach_compter(auth.uid(), current_date, 200)']) appel;

-- ------------------------------------------------------------
-- 6. Le serveur garde les accès dont il aura besoin
-- ------------------------------------------------------------
select is(tests.essai('service_role', null, tests.ajout(c, 'C')), '1', tab || ' : le serveur écrit')
  from tests.cas c where genre in ('serveur', 'lecture') and tab <> 'notif_cle_cron' order by tab;
select is(tests.essai('service_role', null, 'select 1 from public.notif_cle_cron'), '1', 'notif_cle_cron : le serveur lit');
select is(tests.essai('service_role', null, $$update public.notif_cle_cron set adresse = 'https://x.test/functions/v1/notifications'$$), '1', 'notif_cle_cron : le serveur écrit l''adresse');
select is(tests.essai('service_role', null, $$update public.notif_cle_cron set secret = 'x'$$), '42501', 'notif_cle_cron : le serveur ne change pas le mot de passe');
select is(tests.essai('service_role', null, format('select public.photo_compter(%L, current_date, 15)', tests.id('A'))), '1', 'photo_compter : le serveur l''appelle');

-- ------------------------------------------------------------
-- 7. Supprimer un compte emporte toutes ses lignes, et seulement les siennes
-- ------------------------------------------------------------
delete from auth.users where id = tests.id('A');
create function tests.restantes(p_tab text, p_nom text) returns bigint language plpgsql as $$
declare
  n bigint;
begin
  execute format('select count(*) from public.%I where user_id = $1', p_tab) into n using tests.id(p_nom);
  return n;
end
$$;
select is(tests.restantes(tab, 'A'), 0::bigint, tab || ' : plus rien de A') from tests.cas where tab <> 'notif_cle_cron' order by tab;
select is(tests.restantes(tab, 'B'), 1::bigint, tab || ' : B garde sa ligne') from tests.cas where tab <> 'notif_cle_cron' order by tab;

select * from finish();
rollback;
