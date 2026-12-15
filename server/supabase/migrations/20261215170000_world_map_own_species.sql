-- world_map: the caller's own species come from all their plants, so test accounts also see their own map.
create or replace function public.world_map() returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() as uid),
  live as (
    select p.user_id, p.species_id, s.city, s.country, s.lat, s.lon
    from public.plants p left join public.user_settings s on s.user_id = p.user_id
    where p.archived_at is null and p.species_id is not null
      -- our own reviewer / eval accounts are not real growers
      and p.user_id not in (select id from auth.users where email like '%@yburlabs.com')
  ),
  -- the caller's own species, even for a test account (reviewers must see their own map)
  my_species as (
    select distinct p.species_id from public.plants p, me
    where p.user_id = me.uid and p.archived_at is null and p.species_id is not null
  ),
  sib_country as (
    select species_id, country, count(distinct user_id) as growers
    from live, me where species_id in (select species_id from my_species) and user_id <> me.uid and country is not null
    group by species_id, country
  ),
  sib_city as (
    select species_id, city, country, round(avg(lat), 1) as lat, round(avg(lon), 1) as lon, count(distinct user_id) as growers
    from live, me where species_id in (select species_id from my_species) and user_id <> me.uid and city is not null
    group by species_id, city, country having count(distinct user_id) >= 3
  ),
  world_country as (
    select country, count(distinct user_id) as growers, count(*) as plants
    from live where country is not null group by country
  ),
  top_species as (
    select species_id, count(distinct user_id) as growers from live group by species_id order by 2 desc, 1 limit 10
  )
  select jsonb_build_object(
    'me', (select jsonb_build_object('city', s.city, 'country', s.country, 'lat', s.lat, 'lon', s.lon)
           from public.user_settings s, me where s.user_id = me.uid),
    'my_species', coalesce((select jsonb_agg(jsonb_build_object(
        'species_id', m.species_id,
        'growers_elsewhere', (select count(distinct user_id) from live, me where live.species_id = m.species_id and user_id <> me.uid),
        'countries', coalesce((select jsonb_agg(jsonb_build_object('country', country, 'growers', growers) order by growers desc) from sib_country c where c.species_id = m.species_id), '[]'::jsonb),
        'cities', coalesce((select jsonb_agg(jsonb_build_object('city', city, 'country', country, 'lat', lat, 'lon', lon, 'growers', growers) order by growers desc) from sib_city c where c.species_id = m.species_id), '[]'::jsonb)
      )) from my_species m), '[]'::jsonb),
    'world', jsonb_build_object(
      'growers', (select count(distinct user_id) from live),
      'plants', (select count(*) from live),
      'countries', coalesce((select jsonb_agg(jsonb_build_object('country', country, 'growers', growers, 'plants', plants) order by growers desc) from world_country), '[]'::jsonb),
      'top_species', coalesce((select jsonb_agg(jsonb_build_object('species_id', species_id, 'growers', growers) order by growers desc) from top_species), '[]'::jsonb)
    )
  );
$$;
revoke all on function public.world_map() from public, anon;
grant execute on function public.world_map() to authenticated;
