-- ============================================================
-- Phase 8 : l'accord donné ou retiré, avec sa date
-- ============================================================
-- Cette migration ajoute seulement : aucune table, colonne ni donnée existante ne change.
-- Un journal : une ligne par décision, la dernière compte. Rien ne se corrige ni ne s'efface,
-- sauf avec le compte. La date vient de la base, jamais du téléphone.

create table public.consentements (
  id       bigint generated always as identity primary key,
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type     text not null check (type in ('sante', 'whoop')),
  version  text not null check (char_length(version) between 1 and 20), -- le texte qui a été lu
  accorde  boolean not null,
  le       timestamptz not null default now()
);
create index consentements_dernier on public.consentements (user_id, type, id desc);

alter table public.consentements enable row level security;
revoke all on public.consentements from public, anon, authenticated, service_role;
create policy "consentements : lire les siens" on public.consentements
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "consentements : ajouter les siens" on public.consentements
  for insert to authenticated with check ((select auth.uid()) = user_id);
grant select on public.consentements to authenticated;
-- Ni la personne ni la date ne se choisissent : elles viennent de la session et de la base
grant insert (type, version, accorde) on public.consentements to authenticated;
