-- Traces: who called which tool, from which client, when.
-- client_id comes from the OAuth access token (Claude, ChatGPT, ...).
alter table public.tool_calls add column client_id text;

create or replace function public.log_tool_call(p_tool text, p_ok boolean, p_ms int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.tool_calls (user_id, tool, ok, ms, client_id)
  values (auth.uid(), left(p_tool, 40), p_ok, greatest(coalesce(p_ms, 0), 0), left(auth.jwt() ->> 'client_id', 64));
  delete from public.tool_calls where at < now() - interval '30 days';
end $$;
revoke all on function public.log_tool_call(text, boolean, int) from public, anon;
grant execute on function public.log_tool_call(text, boolean, int) to authenticated;

-- Read-only view for us, in a schema the API does not expose.
create schema if not exists ops;
revoke all on schema ops from public, anon, authenticated;

create or replace view ops.tool_traces as
with t as (
  select c.*,
    case when lag(c.at) over (partition by c.user_id order by c.at) is null
           or c.at - lag(c.at) over (partition by c.user_id order by c.at) > interval '30 minutes'
         then 1 else 0 end as new_session
  from public.tool_calls c
)
select
  t.at,
  u.email,
  coalesce(oc.client_name, t.client_id) as client,
  sum(t.new_session) over (partition by t.user_id order by t.at) as session,
  t.tool,
  t.ok,
  t.ms
from t
join auth.users u on u.id = t.user_id
left join auth.oauth_clients oc on oc.id::text = t.client_id;
revoke all on ops.tool_traces from public, anon, authenticated;
