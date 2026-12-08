create or replace function public.my_year_pioneer_species(p_year int)
returns table(animal_name text, rank int)
language sql stable security definer set search_path = public as $$
  with mine as (
    select lower(btrim(c.animal_name)) k, min(c.animal_name) nm, min(c.created_at) first_at
    from captures c
    where c.user_id = auth.uid() and c.status = 'approved'
    group by 1
    having extract(year from min(c.created_at) at time zone 'Europe/Paris') = p_year
  )
  select m.nm, (1 + (
    select count(distinct o.user_id) from captures o
    where o.status = 'approved' and lower(btrim(o.animal_name)) = m.k
      and o.user_id <> auth.uid() and o.created_at < m.first_at
  ))::int r
  from mine m
  where auth.uid() is not null
  order by r, m.first_at
  limit 200
$$;
revoke execute on function public.my_year_pioneer_species(int) from public, anon;
grant execute on function public.my_year_pioneer_species(int) to authenticated;