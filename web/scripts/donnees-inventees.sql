-- Deux comptes et des données entièrement inventées, pour essayer la copie.
-- Les textes contiennent exprès des accents, des guillemets et des retours à la ligne.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email,
  extensions.crypt(motdepasse, extensions.gen_salt('bf')), '2026-01-02 03:04:05.678901+00', '', '', '', '',
  '{"provider":"email","providers":["email"]}', '{}', '2026-01-02 03:04:05.678901+00', now()
from (values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, 'a@exemple.test', 'invente-A-123'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid, 'b@exemple.test', 'invente-B-123')
) as c (id, email, motdepasse);

insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id, 'email', email), 'email', created_at, now() from auth.users;

insert into public.profils (user_id, donnees)
select id, jsonb_build_object('prenom', E'TEMOIN-SECRET « été » \\ "x" ''y''\nligne 2', 'vide', null, 'n', 1.10,
  'profil', '{"sportReglages":{"seances":4,"references":{"course":{"temps5":1500.5,"date5":"2026-02-01"},"muscu":{"squat-barre":{"kg":62.5,"reps":8,"rir":2,"date":"2026-02-20","source":"seance"},"developpe-couche":{"kg":50,"reps":10,"source":"profil"}}}}}'::jsonb,
  'creatine', jsonb_build_object('suivie', true, 'jours', jsonb_build_array('2026-02-28', '2026-03-01')),
  'menus', '{"mode":"variete","coursesVues":"2026-02-23","avis":{"porridge":1,"dahl":-1},"mange":{"porridge":"2026-02-27","skyr-muesli":"2026-02-26"},
    "ajust":{"c9104":{"f":1.25,"date":"2026-02-22"},"c13005":{"f":0.8,"date":"2026-02-15"}},"placard":["c9104","c31008","c31008"],
    "courses":{"2026-02-23":{"c9104":300,"c13005":120.5},"2026-02-16":{}},
    "semaines":{"2026-02-23":{"2026-02-27":{"cible":2100,"repas":{"diner":{"k":700,"r":"dahl","lignes":[{"a":"c9104","g":80}],"fixe":true}}},"2026-02-28":{"cible":2100,"repas":{}}},
      "2026-03-02":{"2026-03-02":{"cible":2100,"repas":{"petitdej":{"r":"porridge","sans":["c13005"],"lignes":[]}}}}}}'::jsonb) from auth.users;
insert into public.lignes_repas (user_id, id, jour, repas, ordre, aliment_id, mange, portion)
select u.id, 'l' || n, date '2026-01-01' + n / 10, 'diner', n, 'pomme', n + 0.125, case when n % 2 = 0 then E'1\tpart, {a}' end
from auth.users u, generate_series(1, 1234) n;
insert into public.pesees (user_id, jour, kg) select id, '2026-02-03', 71.50 from auth.users;
insert into public.plats (user_id, id, nom, lignes) select id, 'p1', 'Pâtes "maison"', '[{"id":"riz","g":80.0}]' from auth.users;
insert into public.favoris (user_id, aliment_id) select id, 'pomme' from auth.users;
insert into public.aliments_perso (user_id, id, donnees) select id, 'x1', '{"nom":"NULL"}' from auth.users;
insert into public.seances_sport (user_id, id, jour, donnees) select id, 's1', '2026-02-03', '{"series":[1,2]}' from auth.users;
insert into public.semaines_sport (user_id, lundi, donnees) select id, '2026-02-02', '{}' from auth.users;
insert into public.coach_messages (user_id, id, auteur, texte) select id, 'm1', 'moi', E'Salut 💪\n\\.\nfin' from auth.users;
insert into public.whoop_donnees (user_id, type, whoop_id, jour, donnees) select id, 'sommeil', 'w1', '2026-02-03', '{}' from auth.users;

-- Celles-ci ne doivent pas être copiées
insert into public.notif_abonnements (user_id, endpoint, p256dh, auth) select id, 'https://exemple.test', 'x', 'x' from auth.users;
insert into public.notif_prevues (user_id, cle, type, quand, expire, fuseau, titre, texte, lien)
select id, 'r1', 'repas', now(), now(), 'Europe/Paris', 't', 't', '/' from auth.users;
insert into public.whoop_connexions (user_id, access_token, expire_le) select id, 'invente', now() from auth.users;
insert into public.whoop_etats (etat, user_id, retour) select 'e' || id, id, '/' from auth.users;
insert into public.photos_compteur (user_id, jour, nombre) select id, '2026-02-03', 1 from auth.users;
insert into public.coach_compteur (user_id, jour, nombre) select id, '2026-02-03', 1 from auth.users;
