-- Comptes internes : ajouter le compte de test valentin_moulay@hotmail.com
-- (4478233f-7e57-496b-88d5-aae923dd3a3b) a toutes les listes d'exclusion.

do $mig$
declare
  r record;
  old_literal text := '''ac0df155-7422-4073-bfc1-14e2a71960bc''';
  new_literal text := '''ac0df155-7422-4073-bfc1-14e2a71960bc'',''4478233f-7e57-496b-88d5-aae923dd3a3b''';
  rewritten int := 0;
begin
  for r in
    select p.oid, pg_get_functiondef(p.oid) as def
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind = 'f'
      and p.prosrc like '%ac0df155-7422-4073-bfc1-14e2a71960bc%'
      and p.prosrc not like '%4478233f-7e57-496b-88d5-aae923dd3a3b%'
  loop
    execute rtrim(replace(r.def, old_literal, new_literal), ';');
    rewritten := rewritten + 1;
  end loop;
  raise notice 'listes de comptes internes mises a jour dans % fonctions', rewritten;
end
$mig$;

drop policy if exists "Winners are public" on public.photo_contest_winners;

create policy "Winners are public"
  on public.photo_contest_winners
  for select
  to anon, authenticated
  using (
    (user_id <> all (array[
      'f7910e92-39a6-4703-b31d-bf1e245e2a4e',
      'ac0df155-7422-4073-bfc1-14e2a71960bc',
      'c62717cb-255a-4491-a5a0-132880e703be',
      '4478233f-7e57-496b-88d5-aae923dd3a3b'
    ]::uuid[]))
    or (user_id = (select auth.uid()))
  );