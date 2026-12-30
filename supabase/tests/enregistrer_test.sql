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
  from unnest(array['anon', 'service_role']) r, unnest(array['public.creatine_jours', 'public.suppressions', 'public.menus_jours', 'public.menus_recettes', 'public.menus_aliments', 'public.courses',
    'public.references_sport', 'public.seance_en_cours']) t;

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
  ('creatine_jours', '2026-01-01', '{"prise":true}', '{"prise":false}'),
  ('seances_sport', 's1', '{"id":"s1","date":"2026-01-01","statut":"fait","type":"muscu"}', '{"id":"s1","date":"2026-01-02","statut":"fait","type":"muscu"}');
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
select results_eq('select jour, donnees ->> ''date'' from public.seances_sport', $$ values ('2026-01-02'::date, '2026-01-02') $$, 'seances_sport : le jour suit la séance');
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
-- 6. Les menus et les courses
-- ------------------------------------------------------------
reset role;
create temp table jours (nom text primary key, v jsonb);
insert into jours values ('un', '{"cible":2000,"repas":{"diner":{"r":"porridge"}}}'), ('deux', '{"cible":2000,"repas":{}}');
grant select on jours to authenticated;
create function tests.j(p_action text, p_jour text, p_nom text, p_age integer) returns text language sql as $$
  select tests.envoyer(tests.m('menus_jours', p_action, p_jour, (select v from jours where nom = p_nom), p_age)) $$;
create function tests.jour(p_jour date) returns text language sql as $$
  select nom from jours join public.menus_jours on v = donnees where jour = p_jour $$;
grant execute on function tests.j(text, text, text, integer), tests.jour(date) to authenticated;
select tests.a();
select is(tests.j('ajuster', (current_date + 1)::text, 'un', 90), 'ignoree', 'menus : ajuster un jour absent ne le crée pas');
select is(tests.j('creer', (current_date + 1)::text, 'un', 90), 'faite', 'menus : la semaine est créée');
select is(tests.j('creer', (current_date + 1)::text, 'deux', 10), 'ignoree', 'menus : un deuxième appareil ne la refait pas, même plus tard');
select is(tests.jour(current_date + 1), 'un', 'menus : la première semaine est gardée');
select is(tests.j('poser', (current_date + 1)::text, 'deux', 50), 'faite', 'menus : un plat changé à la main');
select is(tests.j('ajuster', (current_date + 1)::text, 'un', 80), 'ignoree', 'menus : un ajustement parti d''une version plus ancienne ne gagne pas');
select is(tests.jour(current_date + 1), 'deux', 'menus : le choix fait à la main est gardé');
select is(tests.j('ajuster', (current_date + 1)::text, 'un', 40), 'faite', 'menus : un ajustement de la bonne version passe');
select is(tests.j('poser', (current_date + 1)::text, 'deux', 60), 'ignoree', 'menus : un vieux choix en retard ne gagne pas');

select is(tests.envoyer(tests.m('menus_recettes', 'poser', 'porridge', '{"mange":"2026-01-05"}', 90), tests.m('menus_recettes', 'poser', 'porridge', '{"avis":-1}', 80),
  tests.m('menus_recettes', 'poser', 'porridge', '{"mange":"2026-01-03"}', 10), tests.m('menus_recettes', 'poser', 'porridge', '{"avis":1}', 85)),
  'faite,faite,ignoree,ignoree', 'recettes : l''avis le plus récent et la dernière fois');
select results_eq('select avis::int, mange_le from public.menus_recettes', $$ values (-1, '2026-01-05'::date) $$, 'recettes : noter un repas n''efface pas l''avis');
select is(tests.envoyer(tests.m('menus_recettes', 'poser', 'porridge', '{"avis":0}', 5)), 'faite', 'recettes : retirer son avis');

select is(tests.envoyer(tests.m('menus_aliments', 'poser', 'riz', '{"maison":true}', 50), tests.m('menus_aliments', 'poser', 'riz', '{"facteur":1.2,"jour":"2026-01-04"}', 90),
  tests.m('menus_aliments', 'poser', 'riz', '{"maison":false}', 60), tests.m('menus_aliments', 'poser', 'riz', '{"facteur":0.8,"jour":"2026-01-11"}', 40)),
  'faite,faite,ignoree,faite', 'aliments : le placard et les quantités ne se gênent pas');
select results_eq('select maison, facteur, facteur_jour from public.menus_aliments', $$ values (true, 0.8, '2026-01-11'::date) $$, 'aliments : tout est gardé');

reset role;
create temp table lundi as select (date_trunc('week', current_date)::date)::text as cle;
grant select on lundi to authenticated;
select tests.a();
select is(tests.envoyer(tests.m('courses', 'poser', cle || '|riz', '{"grammes":300}', 50), tests.m('courses', 'poser', cle || '|riz', '{"grammes":0}', 40),
  tests.m('courses', 'poser', cle || '|riz', '{"grammes":300}', 45)), 'faite,faite,ignoree', 'courses : cocher, décocher') from lundi;
select results_eq('select aliment_id, grammes from public.courses', $$ values ('riz', 0::numeric) $$, 'courses : décoché');

select is(tests.envoyer(
  tests.m('menus_jours', 'supprimer', '2026-01-01', null), tests.m('menus_jours', 'poser', '2026-01-01', '{"cible":1}'), tests.m('menus_jours', 'poser', '2026-01-01', null),
  tests.m('menus_recettes', 'poser', 'x', '{"avis":5}'), tests.m('menus_recettes', 'poser', 'x', '{}'), tests.m('menus_recettes', 'creer', 'x', '{"avis":1}'),
  tests.m('menus_aliments', 'poser', 'x', '{}'), tests.m('menus_aliments', 'poser', 'x', '{"facteur":1}'), tests.m('menus_aliments', 'poser', 'x', '{"facteur":9,"jour":"2026-01-04"}'),
  tests.m('courses', 'poser', 'riz', '{"grammes":1}'), tests.m('courses', 'poser', '2026-01-06|riz', '{"grammes":1}'), tests.m('courses', 'poser', '2026-01-05|', '{"grammes":1}'),
  tests.m('pesees', 'creer', '2026-01-01', '{"kg":70}'), tests.m('pesees', 'ajuster', '2026-01-01', '{"kg":70}')),
  array_to_string(array_fill('refusee'::text, array[14]), ','), 'menus et courses : valeurs ou actions impossibles refusées');
select is(tests.envoyer(tests.m('profils', 'poser', 'styleMenus', '"routine"'), tests.m('profils', 'poser', 'coursesVues', '"2026-01-05"')), 'faite,faite', 'profil : style des menus et courses vues');

select is(tests.j('poser', (current_date - 61)::text, 'un', 30) || tests.envoyer(tests.m('courses', 'poser', '2026-01-05|riz', '{"grammes":5}', 30)), 'faitefaite', 'de vieux menus');
select is(tests.envoyer(tests.m('favoris', 'poser', 'riz', '{}')), 'faite', 'l''envoi suivant');
select is((select count(*)::int from public.menus_jours) + (select count(*)::int from public.courses), 2, 'menus et courses de plus de 60 jours effacés');

-- ------------------------------------------------------------
-- 7. Le sport : la semaine, les références, la séance en cours
-- ------------------------------------------------------------
select is(tests.envoyer(tests.m('semaines_sport', 'ajuster', '2026-01-05', '{"jours":{"n":1}}', 95), tests.m('semaines_sport', 'creer', '2026-01-05', '{"jours":{"n":2}}', 90),
  tests.m('semaines_sport', 'creer', '2026-01-05', '{"jours":{"n":3}}', 10), tests.m('semaines_sport', 'ajuster', '2026-01-05', '{"jours":{"n":4}}', 90),
  tests.m('semaines_sport', 'ajuster', '2026-01-05', '{"jours":{"n":5}}', 80)), 'ignoree,faite,ignoree,ignoree,faite', 'semaine : créée une fois, puis ajustée depuis sa dernière version');
select results_eq('select donnees from public.semaines_sport', $$ values ('{"jours":{"n":5}}'::jsonb) $$, 'semaine : la bonne version est gardée');

select is(tests.envoyer(tests.m('references_sport', 'poser', 'squat-barre', '{"saisie":{"kg":60,"reps":8}}', 90), tests.m('references_sport', 'poser', 'squat-barre', '{"seance":{"kg":70,"reps":8}}', 80),
  tests.m('references_sport', 'poser', 'squat-barre', '{"saisie":{"kg":50,"reps":8}}', 95), tests.m('references_sport', 'poser', 'squat-barre', '{"seance":{"kg":65,"reps":8}}', 85)),
  'faite,faite,ignoree,ignoree', 'références : la plus récente de chaque sorte');
select results_eq($$ select (saisie ->> 'kg')::int, (seance ->> 'kg')::int from public.references_sport $$, 'values (60, 70)', 'références : une séance n''efface pas la valeur saisie');
select is(tests.envoyer(tests.m('references_sport', 'poser', 'squat-barre', '{"seance":null}', 70)), 'faite', 'références : oublier la valeur apprise');
select results_eq($$ select (saisie ->> 'kg')::int, seance is null, seance_le is not null from public.references_sport $$, 'values (60, true, true)', 'références : la valeur saisie revient');

select is(tests.envoyer(tests.m('seance_en_cours', 'poser', 'c1', '{"n":1}', 90), tests.m('seance_en_cours', 'poser', 'c1', '{"n":3}', 70), tests.m('seance_en_cours', 'poser', 'c1', '{"n":2}', 80)),
  'faite,faite,ignoree', 'séance en cours : la dernière série gagne');
select results_eq('select seance_id, donnees from public.seance_en_cours', $$ values ('c1', '{"n":3}'::jsonb) $$, 'séance en cours : une seule ligne');
select is(tests.envoyer(tests.m('seance_en_cours', 'poser', 'c2', '{"n":1}', 60)), 'faite', 'séance en cours : une autre, commencée depuis');
select is(tests.envoyer(tests.m('seance_en_cours', 'supprimer', 'c1', null, 10)), 'ignoree', 'séance en cours : finir la première n''efface pas la suivante');
select results_eq('select seance_id from public.seance_en_cours', $$ values ('c2') $$, 'séance en cours : la suivante est gardée');
select is(tests.envoyer(tests.m('seance_en_cours', 'poser', 'c1', '{"n":9}', 0)), 'ignoree', 'séance en cours : finie, une série envoyée en retard ne la fait pas revenir');
select is(tests.envoyer(tests.m('seance_en_cours', 'supprimer', 'c2', null, 90)), 'faite', 'séance en cours : finie ailleurs avant la dernière série, elle est quand même finie');
select is((select count(*)::int from public.seance_en_cours), 0, 'séance en cours : plus rien');
select is(tests.envoyer(tests.m('seances_sport', 'poser', 'c3', '{"id":"c3","date":"2026-01-06","statut":"fait","type":"muscu"}', 50), tests.m('seance_en_cours', 'poser', 'c3', '{"n":1}', 0)),
  'faite,ignoree', 'séance en cours : déjà notée, elle ne revient pas');
select is(tests.envoyer(tests.m('seances_sport', 'supprimer', 'c3', null, 40), tests.m('seance_en_cours', 'poser', 'c3', '{"n":1}', 0)), 'faite,ignoree', 'séance en cours : annulée, elle ne revient pas');

select is(tests.envoyer(
  tests.m('semaines_sport', 'poser', '2026-01-05', '{"jours":{}}'), tests.m('semaines_sport', 'supprimer', '2026-01-05', null), tests.m('semaines_sport', 'creer', '2026-01-06', '{"jours":{}}'),
  tests.m('semaines_sport', 'creer', '2026-01-12', null), tests.m('semaines_sport', 'creer', '2026-01-12', jsonb_build_object('x', repeat('x', 60000))),
  tests.m('seances_sport', 'poser', 's8', '{"id":"s9","date":"2026-01-01"}'), tests.m('seances_sport', 'poser', 's8', '{"id":"s8"}'), tests.m('seances_sport', 'poser', 's8', '[]'),
  tests.m('seances_sport', 'poser', 's8', jsonb_build_object('id', 's8', 'date', '2026-01-01', 'x', repeat('x', 60000))), tests.m('seances_sport', 'creer', 's8', '{"id":"s8","date":"2026-01-01"}'),
  tests.m('references_sport', 'poser', 'x', '{}'), tests.m('references_sport', 'poser', 'x', '{"saisie":5}'), tests.m('references_sport', 'poser', 'x', jsonb_build_object('saisie', jsonb_build_object('x', repeat('x', 1000)))),
  tests.m('references_sport', 'supprimer', 'x', null), tests.m('seance_en_cours', 'poser', 'x', null), tests.m('seance_en_cours', 'corriger', 'x', '{}'),
  tests.m('seance_en_cours', 'poser', 'x', jsonb_build_object('x', repeat('x', 30000)))),
  array_to_string(array_fill('refusee'::text, array[17]), ','), 'sport : valeurs ou actions impossibles refusées');
select is(tests.envoyer(tests.m('seance_en_cours', 'poser', 'c4', '{"n":1}', 20)), 'faite', 'séance en cours : A en a une');

-- ------------------------------------------------------------
-- 8. B n'atteint rien de A
-- ------------------------------------------------------------
reset role;
create function tests.contenu() returns text language sql as $$
  select md5(concat((select jsonb_agg(to_jsonb(x) order by id) from public.lignes_repas x), (select jsonb_agg(to_jsonb(x) order by jour) from public.pesees x),
    (select jsonb_agg(to_jsonb(x) order by id) from public.plats x), (select jsonb_agg(to_jsonb(x) order by aliment_id) from public.favoris x),
    (select jsonb_agg(to_jsonb(x) order by id) from public.aliments_perso x), (select jsonb_agg(to_jsonb(x) order by jour) from public.creatine_jours x),
    (select jsonb_agg(to_jsonb(x) order by jour) from public.menus_jours x), (select jsonb_agg(to_jsonb(x) order by recette) from public.menus_recettes x),
    (select jsonb_agg(to_jsonb(x) order by aliment_id) from public.menus_aliments x), (select jsonb_agg(to_jsonb(x) order by lundi, aliment_id) from public.courses x),
    (select jsonb_agg(to_jsonb(x) order by id) from public.seances_sport x), (select jsonb_agg(to_jsonb(x) order by lundi) from public.semaines_sport x),
    (select jsonb_agg(to_jsonb(x) order by cle) from public.references_sport x), (select jsonb_agg(to_jsonb(x)) from public.seance_en_cours x),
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
select is(tests.j('ajuster', (current_date + 1)::text, 'deux', 0), 'ignoree', 'menus : B n''ajuste pas le jour de A');
select is(tests.j('creer', (current_date + 1)::text, 'deux', 0), 'faite', 'menus : B crée le même jour, chez lui');
select is(tests.envoyer(tests.m('menus_recettes', 'poser', 'porridge', '{"avis":1}'), tests.m('menus_aliments', 'poser', 'riz', '{"maison":false}'),
  tests.m('courses', 'poser', (select cle from lundi) || '|riz', '{"grammes":9}')), 'faite,faite,faite', 'menus : B écrit les siens');
select is((select count(*)::int from public.menus_jours) + (select count(*)::int from public.menus_recettes) + (select count(*)::int from public.menus_aliments)
  + (select count(*)::int from public.courses), 4, 'menus : B ne voit que les siens');
select is(tests.envoyer(tests.m('semaines_sport', 'ajuster', '2026-01-05', '{"jours":{"n":9}}'), tests.m('seance_en_cours', 'supprimer', 'c4', null, 5)), 'ignoree,ignoree', 'sport : B ne change ni la semaine ni la séance en cours de A');
select is(tests.envoyer(tests.m('semaines_sport', 'creer', '2026-01-05', '{"jours":{}}'), tests.m('references_sport', 'poser', 'squat-barre', '{"saisie":{"kg":20}}'),
  tests.m('seance_en_cours', 'poser', 'c1', '{"n":1}')), 'faite,faite,faite', 'sport : B écrit les mêmes clés, chez lui');
select is((select count(*)::int from public.semaines_sport) + (select count(*)::int from public.references_sport) + (select count(*)::int from public.seance_en_cours), 3, 'sport : B ne voit que les siens');
select lives_ok($$ select public.recommencer_installation('{"theme":"ciel"}') $$, 'B recommence son installation');
select is((select count(*)::int from public.pesees) + (select count(*)::int from public.lignes_repas) + (select count(*)::int from public.creatine_jours), 0, 'recommencer : le suivi de B est effacé');
select is((select count(*)::int from public.menus_jours) + (select count(*)::int from public.menus_recettes) + (select count(*)::int from public.menus_aliments)
  + (select count(*)::int from public.courses), 0, 'recommencer : les menus et les courses de B sont effacés');
select is(tests.j('creer', (current_date + 1)::text, 'un', 5), 'ignoree', 'recommencer : des menus d''avant ne reviennent pas');
select is((select count(*)::int from public.seances_sport) + (select count(*)::int from public.semaines_sport) + (select count(*)::int from public.references_sport)
  + (select count(*)::int from public.seance_en_cours), 0, 'recommencer : le sport de B est effacé');
select is(tests.envoyer(tests.m('seances_sport', 'poser', 's5', '{"id":"s5","date":"2026-01-01"}', 5), tests.m('semaines_sport', 'creer', '2026-01-05', '{"jours":{}}', 5),
  tests.m('references_sport', 'poser', 'squat-barre', '{"seance":{"kg":20}}', 5), tests.m('seance_en_cours', 'poser', 'c5', '{}', 5)), 'ignoree,ignoree,ignoree,ignoree', 'recommencer : le sport d''avant ne revient pas');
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
