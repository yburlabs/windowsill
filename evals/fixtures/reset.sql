-- Empty state for the eval account. Replace {{USER_ID}} with the eval account's auth.users.id.
delete from public.care_events where user_id = '{{USER_ID}}';
delete from public.plants      where user_id = '{{USER_ID}}';
delete from public.feedback    where user_id = '{{USER_ID}}';
insert into public.user_settings (user_id, hemisphere) values ('{{USER_ID}}', 'north')
  on conflict (user_id) do update set hemisphere = 'north';
update public.user_settings set city = null, country = null, lat = null, lon = null, location_updated_at = null
  where user_id = '{{USER_ID}}';
