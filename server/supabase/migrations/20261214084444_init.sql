-- Windowsill: user data only. Species knowledge is versioned in code (functions/_shared/kb.ts).
-- No photos are stored. Every table is owner-only via RLS.

create table public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  hemisphere text not null default 'north' check (hemisphere in ('north', 'south')),
  created_at timestamptz not null default now()
);

create table public.plants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 60),
  room text check (char_length(room) <= 60),
  species_id text,
  species_guess text check (char_length(species_guess) <= 120),
  window_dir text check (window_dir in ('N', 'E', 'S', 'W', 'none')),
  distance text check (distance in ('sill', 'near', 'far', 'deep')),
  obstruction text check (obstruction in ('none', 'sheer', 'tree_or_building')),
  shadow text check (shadow in ('sharp', 'fuzzy', 'faint')),
  pot_material text check (pot_material in ('plastic', 'terracotta', 'glazed', 'other')),
  pot_size text check (pot_size in ('small', 'medium', 'large')),
  has_drainage boolean,
  notes text check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
create index plants_user_idx on public.plants (user_id) where archived_at is null;

create table public.care_events (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plant_id uuid not null references public.plants (id) on delete cascade,
  kind text not null check (kind in ('watered', 'checked', 'fertilized', 'repotted', 'moved', 'symptom')),
  soil text check (soil in ('dry', 'moist', 'wet')),
  note text check (char_length(note) <= 300),
  occurred_at timestamptz not null default now()
);
create index care_events_plant_idx on public.care_events (plant_id, occurred_at desc);

-- Hard caps against abuse and runaway costs.
create or replace function public.enforce_caps() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'plants' and (select count(*) from public.plants where user_id = new.user_id and archived_at is null) >= 100 then
    raise exception 'plant limit reached (100)';
  end if;
  if tg_table_name = 'care_events' and (select count(*) from public.care_events where user_id = new.user_id) >= 20000 then
    raise exception 'journal limit reached';
  end if;
  return new;
end $$;
create trigger plants_cap before insert on public.plants for each row execute function public.enforce_caps();
create trigger care_events_cap before insert on public.care_events for each row execute function public.enforce_caps();

create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger plants_touch before update on public.plants for each row execute function public.touch_updated_at();

alter table public.user_settings enable row level security;
alter table public.plants enable row level security;
alter table public.care_events enable row level security;

create policy "own settings" on public.user_settings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own plants" on public.plants for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own events" on public.care_events for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.plants p where p.id = plant_id and p.user_id = (select auth.uid())));

-- Per-user rate limit: fixed 1-minute windows.
create table public.rate_limits (
  user_id uuid not null references auth.users (id) on delete cascade,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (user_id, window_start)
);
alter table public.rate_limits enable row level security; -- no policies: only the function below touches it

create or replace function public.consume_rate_limit(p_limit int default 60) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_hits int;
begin
  if auth.uid() is null then return false; end if;
  insert into public.rate_limits (user_id, window_start, hits)
  values (auth.uid(), date_trunc('minute', now()), 1)
  on conflict (user_id, window_start) do update set hits = public.rate_limits.hits + 1
  returning hits into v_hits;
  delete from public.rate_limits where user_id = auth.uid() and window_start < now() - interval '1 hour';
  return v_hits <= p_limit;
end $$;
revoke all on function public.consume_rate_limit(int) from public, anon;
grant execute on function public.consume_rate_limit(int) to authenticated;

-- Account deletion from inside Claude ("delete my data").
create or replace function public.delete_my_data() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from public.care_events where user_id = auth.uid();
  delete from public.plants where user_id = auth.uid();
  delete from public.user_settings where user_id = auth.uid();
  delete from public.rate_limits where user_id = auth.uid();
end $$;
revoke all on function public.delete_my_data() from public, anon;
grant execute on function public.delete_my_data() to authenticated;
