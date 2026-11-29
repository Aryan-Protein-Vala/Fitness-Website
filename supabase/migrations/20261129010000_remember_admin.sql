alter table public.ap_admin_sessions add column last_seen_at timestamptz not null default now();

create function public.ap_admin_allow_attempt(p_client_key text, p_limit integer) returns boolean
language sql set search_path = '' as $$
  insert into public.ap_admin_login_attempts as hits (client_key, window_start, attempts)
    values (p_client_key, now(), 1)
  on conflict (client_key) do update set
    window_start = case when hits.window_start <= now() - interval '10 minutes' then now() else hits.window_start end,
    attempts = case when hits.window_start <= now() - interval '10 minutes' then 1 else least(hits.attempts + 1, p_limit + 1) end
  returning attempts <= p_limit;
$$;

revoke all on function public.ap_admin_allow_attempt(text, integer) from public, anon, authenticated;
grant execute on function public.ap_admin_allow_attempt(text, integer) to service_role;
