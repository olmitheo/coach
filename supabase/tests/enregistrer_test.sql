-- ============================================================
-- L'enregistrement des modifications, avec deux comptes
-- ============================================================
-- Lancer : npm run db:test (dans web/). Tout est annulé à la fin.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select * from no_plan();

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'b@example.test');

create schema tests;
create function tests.devenir(p_role text, p_id text default null) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_strip_nulls(jsonb_build_object('role', p_role, 'sub', p_id))::text, true),
         set_config('role', p_role, true)
$$;
create function tests.a() returns void language sql as $$ select tests.devenir('authenticated', '00000000-0000-4000-8000-00000000000a') $$;
create function tests.b() returns void language sql as $$ select tests.devenir('authenticated', '00000000-0000-4000-8000-00000000000b') $$;
-- Une modification, faite il y a tant de secondes
create function tests.m(p_table text, p_action text, p_cle text, p_valeur jsonb, p_age integer default 0) returns jsonb language sql as $$
  select jsonb_build_object('id', p_table || p_cle, 'table', p_table, 'action', p_action, 'cle', p_cle, 'valeur', p_valeur,
                            'quand', now() - make_interval(secs => p_age))
$$;
-- L'état de chaque modification : « faite,ignoree »
create function tests.envoyer(variadic p_modifs jsonb[]) returns text language sql as $$
  select string_agg(e ->> 'etat', ',' order by rang)
  from jsonb_array_elements(public.enregistrer_modifications(to_jsonb(p_modifs))) with ordinality as r (e, rang)
$$;
grant usage on schema tests to anon, authenticated, service_role;
grant execute on all functions in schema tests to anon, authenticated, service_role;

-- ------------------------------------------------------------
-- 1. Qui peut appeler
-- ------------------------------------------------------------
select is(p.prosecdef, false, p.proname || ' : agit avec les droits de la personne (SECURITY INVOKER)')
  from pg_proc p where p.oid in ('public.enregistrer_modifications(jsonb)'::regprocedure, 'public.recommencer_installation(jsonb)'::regprocedure);
select is(has_function_privilege(r, f, 'execute'), r = 'authenticated', f || ' : ' || r)
  from unnest(array['anon', 'authenticated', 'service_role']) r,
       unnest(array['public.enregistrer_modifications(jsonb)', 'public.recommencer_installation(jsonb)']) f;
select is_empty(
  $$ select p.proname from pg_proc p, aclexplode(p.proacl) d
     where p.pronamespace = 'public'::regnamespace and d.grantee = 0 and p.proname <> 'rls_auto_enable' $$,
  'aucune fonction ouverte à tout le monde (PUBLIC)');

select is(has_table_privilege(r, t, 'select, insert, update, delete, truncate'), false, t || ' : aucun droit pour ' || r)
  from unnest(array['anon', 'service_role']) r, unnest(array['public.creatine_jours', 'public.suppressions']) t;

select tests.devenir('anon');
select throws_ok($$ select public.enregistrer_modifications('[]') $$, '42501', null, 'visiteur : enregistrer refusé');
select throws_ok($$ select public.recommencer_installation('{}') $$, '42501', null, 'visiteur : recommencer refusé');
select tests.devenir('authenticated');
select throws_ok($$ select public.enregistrer_modifications('[]') $$, '42501', null, 'jeton sans compte : refusé');

-- ------------------------------------------------------------
-- 2. La taille d'un envoi
-- ------------------------------------------------------------
select tests.a();
select is(jsonb_array_length(public.enregistrer_modifications(
  (select jsonb_agg(tests.m('favoris', 'poser', 'f' || i, '{}')) from generate_series(1, 100) i))), 100, '100 modifications : accepté');
select throws_ok($$ select public.enregistrer_modifications(
  (select jsonb_agg(tests.m('favoris', 'poser', 'g' || i, '{}')) from generate_series(1, 101) i)) $$, '54000', null, '101 modifications : refusé');
select throws_ok($$ select tests.envoyer(tests.m('profils', 'poser', 'recents', to_jsonb(repeat('x', 300000)))) $$, '54000', null, 'plus de 300 000 octets : refusé');
select throws_ok($$ select public.enregistrer_modifications('{}') $$, '22023', null, 'pas une liste : refusé');
select throws_ok($$ select public.enregistrer_modifications(null) $$, '22023', null, 'rien : refusé');
select is((select count(*)::int from public.favoris), 100, 'un envoi refusé n''écrit rien');

-- ------------------------------------------------------------
-- 3. Chaque table : ajouter, corriger, supprimer
-- ------------------------------------------------------------
reset role;
create temp table cas (tab text, cle text, un jsonb, deux jsonb);
insert into cas values
  ('lignes_repas', 'l1', '{"jour":"2026-01-01","repas":"diner","aliment_id":"riz","mange":80}', '{"jour":"2026-01-02","repas":"dejeuner","aliment_id":"riz","mange":90,"portion":"1 bol"}'),
  ('pesees', '2026-01-01', '{"kg":70.5}', '{"kg":71}'),
  ('plats', 'p1', '{"nom":"Plat","lignes":[]}', '{"nom":"Autre","lignes":[{"alimentId":"riz"}]}'),
  ('favoris', 'riz', '{"ordre":1}', '{"ordre":2}'),
  ('aliments_perso', 'u1', '{"nom":"Barre"}', '{"nom":"Barre 2"}'),
  ('creatine_jours', '2026-01-01', '{"prise":true}', '{"prise":false}');
grant select on cas to authenticated;
select tests.a();
select is(tests.envoyer(tests.m(tab, 'corriger', cle, un, 100)), 'ignoree', tab || ' : corriger une ligne absente ne la crée pas') from cas order by tab;
select is(tests.envoyer(tests.m(tab, 'poser', cle, un, 90)), 'faite', tab || ' : ajouter') from cas order by tab;
select is(tests.envoyer(tests.m(tab, 'poser', cle, un, 90)), 'ignoree', tab || ' : le même envoi reçu deux fois ne change rien') from cas order by tab;
select is(tests.envoyer(tests.m(tab, 'corriger', cle, deux, 80)), 'faite', tab || ' : corriger') from cas order by tab;
select is(tests.envoyer(tests.m(tab, 'poser', cle, un, 85)), 'ignoree', tab || ' : une modification plus ancienne ne gagne pas') from cas order by tab;
select is(tests.envoyer(tests.m(tab, 'supprimer', cle, null, 85)), 'ignoree', tab || ' : une suppression plus ancienne non plus') from cas order by tab;
select results_eq('select kg from public.pesees', 'values (71::numeric)', 'pesees : la plus récente est gardée');
select results_eq('select jour, repas, mange, portion from public.lignes_repas', $$ values ('2026-01-02'::date, 'dejeuner', 90::numeric, '1 bol') $$, 'lignes_repas : tout est corrigé');
select is(tests.envoyer(tests.m(tab, 'supprimer', cle, null, 70)), 'faite', tab || ' : supprimer') from cas order by tab;
select is(tests.envoyer(tests.m(tab, 'corriger', cle, un, 60)), 'ignoree', tab || ' : une ligne supprimée reste supprimée') from cas order by tab;
select is(tests.envoyer(tests.m(tab, 'poser', cle, un, 75)), 'ignoree', tab || ' : un vieil ajout en retard ne la fait pas revenir') from cas order by tab;
select is(tests.envoyer(tests.m(tab, 'poser', cle, un, 50)), 'faite', tab || ' : un nouvel ajout marche') from cas order by tab;

-- ------------------------------------------------------------
-- 4. Le profil : une partie à la fois
-- ------------------------------------------------------------
select is(tests.envoyer(tests.m('profils', 'poser', 'profil', '{"age":30}', 90), tests.m('profils', 'poser', 'theme', '"nuit"', 90)), 'faite,faite', 'profil : deux parties');
select is(tests.envoyer(tests.m('profils', 'poser', 'profil', '{"age":31}', 50), tests.m('profils', 'poser', 'profil', '{"age":29}', 60)), 'faite,ignoree', 'profil : la plus récente gagne');
select is((select donnees from public.profils), '{"profil":{"age":31},"theme":"nuit"}'::jsonb, 'profil : l''autre partie est gardée');
select is(tests.envoyer(tests.m('profils', 'poser', 'menus', '{}'), tests.m('profils', 'supprimer', 'profil', null)), 'refusee,refusee', 'profil : partie inconnue ou suppression refusée');

-- ------------------------------------------------------------
-- 5. Valeurs impossibles et téléphone mal réglé
-- ------------------------------------------------------------
select is(tests.envoyer(
  tests.m('pesees', 'poser', '2026-02-01', '{"kg":-1}'), tests.m('pesees', 'poser', 'demain', '{"kg":70}'), tests.m('pesees', 'poser', '2026-02-02', '{}'),
  tests.m('coach_compteur', 'poser', 'x', '{}'), tests.m('pesees', 'vider', 'x', '{}'), tests.m('lignes_repas', 'poser', 'l9', '{"jour":"2026-01-01","repas":"gouter","aliment_id":"riz"}'),
  tests.m('pesees', 'poser', '2026-02-03', '{"kg":70}')),
  'refusee,refusee,refusee,refusee,refusee,refusee,faite', 'une valeur impossible est refusée, la suivante passe');
select is(tests.envoyer(tests.m('pesees', 'poser', '2026-02-04', '{"kg":70}', -86400), tests.m('pesees', 'poser', '2026-02-04', '{"kg":72}', -86400)), 'faite,faite', 'téléphone en avance : ses deux modifications passent dans l''ordre');
select results_eq($$ select kg, modifie_le <= clock_timestamp() from public.pesees where jour = '2026-02-04' $$, 'values (72::numeric, true)', 'téléphone en avance : jamais une heure dans le futur');

-- ------------------------------------------------------------
-- 6. B n'atteint rien de A
-- ------------------------------------------------------------
reset role;
create function tests.contenu() returns text language sql as $$
  select md5(concat((select jsonb_agg(to_jsonb(x) order by id) from public.lignes_repas x), (select jsonb_agg(to_jsonb(x) order by jour) from public.pesees x),
    (select jsonb_agg(to_jsonb(x) order by id) from public.plats x), (select jsonb_agg(to_jsonb(x) order by aliment_id) from public.favoris x),
    (select jsonb_agg(to_jsonb(x) order by id) from public.aliments_perso x), (select jsonb_agg(to_jsonb(x) order by jour) from public.creatine_jours x),
    (select jsonb_agg(to_jsonb(x)) from public.profils x), (select jsonb_agg(to_jsonb(x) order by nom_table, cle) from public.suppressions x)))
$$;
grant execute on function tests.contenu() to authenticated;
select tests.a();
create temp table avant as select tests.contenu() as contenu;
grant select on avant to authenticated;

select tests.b();
select is(tests.envoyer(tests.m(tab, 'corriger', cle, deux)), 'ignoree', tab || ' : B ne corrige pas la ligne de A') from cas order by tab;
select is(tests.envoyer(tests.m(tab, 'supprimer', cle, null, 10)), 'ignoree', tab || ' : B ne supprime pas la ligne de A') from cas order by tab;
select is(tests.envoyer(tests.m(tab, 'poser', cle, deux || '{"user_id":"00000000-0000-4000-8000-00000000000a"}')), 'faite', tab || ' : B écrit la même clé, chez lui') from cas order by tab;
select is(tests.envoyer(tests.m('profils', 'poser', 'profil', '{"age":99}')), 'faite', 'profils : B écrit le sien');
select is((select count(*)::int from public.profils), 1, 'profils : B ne voit que le sien');
select lives_ok($$ select public.recommencer_installation('{"theme":"ciel"}') $$, 'B recommence son installation');
select is((select count(*)::int from public.pesees) + (select count(*)::int from public.lignes_repas) + (select count(*)::int from public.creatine_jours), 0, 'recommencer : le suivi de B est effacé');
select is((select count(*)::int from public.plats) + (select count(*)::int from public.favoris) + (select count(*)::int from public.aliments_perso), 3, 'recommencer : plats, favoris et aliments perso de B gardés');
select is((select donnees from public.profils), '{"theme":"ciel"}'::jsonb, 'recommencer : seul ce qui est gardé reste');
select is(tests.envoyer(tests.m('pesees', 'poser', '2026-03-01', '{"kg":70}', 5), tests.m('profils', 'poser', 'profil', '{"age":99}', 5), tests.m('plats', 'poser', 'p7', '{"nom":"Vieux","lignes":[]}', 5)),
  'ignoree,ignoree,faite', 'recommencer : une pesée ou un profil d''avant, envoyé en retard, ne revient pas');
select throws_ok($$ select public.recommencer_installation('{"profil":{}}') $$, '22023', null, 'recommencer : un profil n''est pas accepté');
select throws_ok($$ select public.recommencer_installation(jsonb_build_object('x', repeat('x', 100000))) $$, '54000', null, 'recommencer : trop gros refusé');

select tests.a();
select is(tests.contenu(), (select contenu from avant), 'les données de A n''ont pas bougé');

reset role;
select * from finish();
rollback;
