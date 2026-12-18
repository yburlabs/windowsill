-- Usage log: which tool was called, whether it worked and how long it took.
-- No arguments, no results, no plant data. Kept 30 days; removed by "delete my data"
-- and with the account. Read only by us through the dashboard (no policies).
create table public.tool_calls (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now(),
  tool text not null check (length(tool) <= 40),
  ok boolean not null,
  ms int not null check (ms >= 0)
);
create index tool_calls_at_idx on public.tool_calls (at);
create index tool_calls_user_at_idx on public.tool_calls (user_id, at);
alter table public.tool_calls enable row level security; -- no policies: only the function below touches it

create or replace function public.log_tool_call(p_tool text, p_ok boolean, p_ms int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.tool_calls (user_id, tool, ok, ms)
  values (auth.uid(), left(p_tool, 40), p_ok, greatest(coalesce(p_ms, 0), 0));
  delete from public.tool_calls where at < now() - interval '30 days';
end $$;
revoke all on function public.log_tool_call(text, boolean, int) from public, anon;
grant execute on function public.log_tool_call(text, boolean, int) to authenticated;

-- "Delete my data" also removes the usage log.
create or replace function public.delete_my_data() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from public.tool_calls where user_id = auth.uid();
  delete from public.feedback where user_id = auth.uid();
  delete from public.care_events where user_id = auth.uid();
  delete from public.plants where user_id = auth.uid();
  delete from public.user_settings where user_id = auth.uid();
  delete from public.rate_limits where user_id = auth.uid();
end $$;
revoke all on function public.delete_my_data() from public, anon;
grant execute on function public.delete_my_data() to authenticated;
