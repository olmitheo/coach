-- ============================================================
-- Les rappels : programmer_rappels et la tâche planifiée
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
grant usage on schema tests to authenticated;
create function tests.moi(p_nom text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', '00000000-0000-4000-8000-00000000000' || p_nom)::text, true);
end
$$;
create function tests.rappel(p_cle text, p_plus jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('cle', p_cle, 'type', 'diner', 'quand', now() + interval '1 hour', 'expire', now() + interval '3 hours',
    'fuseau', 'Europe/Paris', 'titre', 'Dîner', 'texte', 'Tu n’as pas noté ton dîner.', 'lien', '/repas') || p_plus $$;
create function tests.cles() returns text language sql as $$ select coalesce(string_agg(cle, ' ' order by cle), '') from public.notif_prevues $$;

-- B a ses rappels ; A programme les siens
select tests.moi('b');
select public.programmer_rappels(jsonb_build_array(tests.rappel('b1')));
select tests.moi('a');
select public.programmer_rappels(jsonb_build_array(tests.rappel('a1'), tests.rappel('a2')));
select is(tests.cles(), 'a1 a2', 'A programme deux rappels, et ne voit pas celui de B');

select public.programmer_rappels(jsonb_build_array(tests.rappel('a2', '{"texte":"Nouveau"}'), tests.rappel('a3')));
select is(tests.cles(), 'a2 a3', 'un rappel qui n''est plus dans la liste est retiré');
select is((select texte from public.notif_prevues where cle = 'a2'), 'Nouveau', 'un rappel prévu peut changer');

-- Une félicitation : ajoutée une fois, jamais retirée ni changée
select public.programmer_rappels(jsonb_build_array(tests.rappel('record-1', '{"type":"felicitation"}')));
select is(tests.cles(), 'record-1', 'la félicitation est là');
select public.programmer_rappels(jsonb_build_array(tests.rappel('record-1', '{"type":"felicitation","texte":"Autre"}')));
select is((select texte from public.notif_prevues where cle = 'record-1'), 'Tu n’as pas noté ton dîner.', 'elle ne change plus');
select public.programmer_rappels('[]');
select is(tests.cles(), 'record-1', 'une liste vide ne retire pas la félicitation');

-- Déjà envoyé : gardé tel quel, il compte pour le maximum de la journée
select public.programmer_rappels(jsonb_build_array(tests.rappel('a4')));
reset role;
update public.notif_prevues set envoyee = now(), jour_envoi = current_date where cle = 'a4';
select tests.moi('a');
select public.programmer_rappels(jsonb_build_array(tests.rappel('a4', '{"texte":"Encore"}')));
select is((select texte from public.notif_prevues where cle = 'a4'), 'Tu n’as pas noté ton dîner.', 'un rappel envoyé ne change plus');
select public.programmer_rappels('[]');
select is(tests.cles(), 'a4 record-1', 'un rappel envoyé reste');

-- Refusés
select throws_ok(format('select public.programmer_rappels(%L)', jsonb_build_array(tests.rappel('x', plus))), '22023', null, 'refusé : ' || plus::text)
  from unnest(array['{"type":"pub"}', '{"lien":"https://autre.test"}', '{"lien":"//autre.test"}', '{"lien":null}', '{"titre":""}',
                    '{"expire":"2020-01-01"}', '{"quand":"2099-01-01","expire":"2099-01-02"}']::jsonb[]) plus;
select throws_ok(format('select public.programmer_rappels(%L)', (select jsonb_agg(tests.rappel('n' || i)) from generate_series(1, 61) i)), '54000', null, 'pas plus de 60 rappels');
select throws_ok($$select public.programmer_rappels('{}')$$, '22023', null, 'une liste est attendue');
select is(tests.cles(), 'a4 record-1', 'un envoi refusé ne change rien');

reset role;
select is((select count(*)::int from public.notif_prevues where user_id::text like '%b'), 1, 'B a toujours son rappel');
set local role anon;
select throws_ok($$select public.programmer_rappels('[]')$$, '42501', null, 'sans compte : refusé');
reset role;

-- ------------------------------------------------------------
-- La tâche planifiée
-- ------------------------------------------------------------
select results_eq('select jobname::text, schedule::text, active from cron.job order by jobname',
  $$values ('menage-notifications', '17 3 * * *', true), ('notifications', '*/5 * * * *', true)$$, 'les deux tâches existent');
select is((select count(*)::int from public.notif_cle_cron where char_length(secret) = 64 and adresse is null), 1, 'un mot de passe au hasard, et aucune adresse');
select is((select command ~ 'secret' and command !~ (select secret from public.notif_cle_cron) from cron.job where jobname = 'notifications'), true, 'le mot de passe n''est pas écrit dans la tâche');

create function tests.lancer(p_tache text) returns integer language plpgsql as $$
declare
  avant integer := (select count(*) from net.http_request_queue);
begin
  execute (select command from cron.job where jobname = p_tache);
  return (select count(*) from net.http_request_queue) - avant;
end
$$;
update public.notif_prevues set envoyee = now();
insert into public.notif_prevues (user_id, cle, type, quand, expire, fuseau, titre, texte, lien)
  values ('00000000-0000-4000-8000-00000000000a', 'maintenant', 'diner', now() - interval '1 minute', now() + interval '1 hour', 'Europe/Paris', 'x', 'x', '/');
select is(tests.lancer('notifications'), 0, 'sans adresse : aucun appel');
update public.notif_cle_cron set adresse = 'http://127.0.0.1:1/functions/v1/notifications';
select is(tests.lancer('notifications'), 1, 'un rappel à envoyer : un appel');
update public.notif_prevues set envoyee = now();
select is(tests.lancer('notifications'), 0, 'rien à envoyer : aucun appel');
select throws_ok($$update public.notif_cle_cron set adresse = 'https://autre.test/voler'$$, '23514', null, 'une autre adresse est refusée');

update public.notif_prevues set expire = now() - interval '15 days' where cle = 'maintenant';
select tests.lancer('menage-notifications');
select is((select count(*)::int from public.notif_prevues where cle = 'maintenant'), 0, 'le ménage enlève les vieux rappels');

select * from finish();
rollback;
