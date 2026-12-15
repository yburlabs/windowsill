-- Feedback and feature requests sent from inside Claude.
create table public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('bug', 'wrong_advice', 'praise', 'other', 'feature')),
  summary text not null check (char_length(summary) between 3 and 120),
  details text check (char_length(details) <= 1500),
  plant_id uuid references public.plants (id) on delete set null,
  species_id text check (char_length(species_id) <= 80),
  language text check (char_length(language) <= 20),
  status text not null default 'new' check (status in ('new', 'seen', 'planned', 'done', 'wont_do')),
  created_at timestamptz not null default now()
);
create index feedback_user_idx on public.feedback (user_id, created_at desc);

alter table public.feedback enable row level security;
-- Users can send and read back their own feedback; only we (service role) change status.
create policy "send own feedback" on public.feedback for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'new'
    and (plant_id is null or exists (select 1 from public.plants p where p.id = plant_id and p.user_id = (select auth.uid()))));
create policy "read own feedback" on public.feedback for select to authenticated
  using (user_id = (select auth.uid()));

-- Cap: 20 messages per user per day (abuse / runaway cost guard).
create or replace function public.enforce_feedback_cap() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.feedback where user_id = new.user_id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'feedback limit reached (20 per day), try again tomorrow';
  end if;
  return new;
end $$;
create trigger feedback_cap before insert on public.feedback for each row execute function public.enforce_feedback_cap();

-- "Delete my data" also removes feedback.
create or replace function public.delete_my_data() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from public.feedback where user_id = auth.uid();
  delete from public.care_events where user_id = auth.uid();
  delete from public.plants where user_id = auth.uid();
  delete from public.user_settings where user_id = auth.uid();
  delete from public.rate_limits where user_id = auth.uid();
end $$;
revoke all on function public.delete_my_data() from public, anon;
grant execute on function public.delete_my_data() to authenticated;
