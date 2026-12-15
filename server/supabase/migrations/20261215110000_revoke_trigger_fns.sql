-- Trigger functions are never meant to be called over the API (Supabase advisor 0028/0029).
revoke execute on function public.enforce_caps() from public, anon, authenticated;
revoke execute on function public.enforce_feedback_cap() from public, anon, authenticated;
-- delete_my_data / consume_rate_limit stay callable by signed-in users on purpose: they only touch auth.uid()'s rows.
