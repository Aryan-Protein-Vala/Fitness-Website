alter table public.ap_guide_readers add column blocked_at timestamptz;
create index ap_guide_readers_email on public.ap_guide_readers (email);

create table public.ap_guide_grants (
  id uuid primary key default gen_random_uuid(),
  reader_id uuid not null references public.ap_guide_readers(id) on delete cascade,
  program text not null check (program in ('fat-loss', 'body-recomp', 'muscle-gain', 'bundle')),
  created_at timestamptz not null default now(),
  unique (reader_id, program)
);

create table public.ap_guide_admin_events (
  id bigint generated always as identity primary key,
  reader_id uuid not null references public.ap_guide_readers(id) on delete cascade,
  actor text not null,
  action text not null,
  program text,
  created_at timestamptz not null default now()
);
create index ap_guide_admin_events_reader on public.ap_guide_admin_events (reader_id, id desc);

create table public.ap_admin_sessions (
  token_hash text primary key,
  expires_at timestamptz not null
);

create table public.ap_admin_login_attempts (
  client_key text primary key,
  window_start timestamptz not null,
  attempts integer not null
);

alter table public.ap_guide_grants enable row level security;
alter table public.ap_guide_admin_events enable row level security;
alter table public.ap_admin_sessions enable row level security;
alter table public.ap_admin_login_attempts enable row level security;

revoke all on public.ap_guide_grants, public.ap_guide_admin_events, public.ap_admin_sessions, public.ap_admin_login_attempts from public, anon, authenticated;
grant select, insert, update, delete on public.ap_guide_grants, public.ap_guide_admin_events, public.ap_admin_sessions, public.ap_admin_login_attempts to service_role;

create function public.ap_admin_allow_login(p_client_key text) returns boolean
language sql set search_path = '' as $$
  insert into public.ap_admin_login_attempts as hits (client_key, window_start, attempts)
    values (p_client_key, now(), 1)
  on conflict (client_key) do update set
    window_start = case when hits.window_start <= now() - interval '10 minutes' then now() else hits.window_start end,
    attempts = case when hits.window_start <= now() - interval '10 minutes' then 1 else least(hits.attempts + 1, 9) end
  returning attempts <= 8;
$$;

create function public.ap_admin_readers(p_search text, p_filter text, p_offset integer)
returns table (id uuid, email text, blocked_at timestamptz, paid bigint, pending bigint, refunded bigint, manual bigint, last_order timestamptz)
language sql stable set search_path = '' as $$
  select r.id, r.email, r.blocked_at, payments.paid, payments.pending, payments.refunded, grants.manual,
         greatest(payments.latest, grants.latest) as last_order
  from public.ap_guide_readers r
  cross join lateral (
    select count(*) filter (where o.status = 'captured') as paid,
           count(*) filter (where o.status = 'pending') as pending,
           count(*) filter (where o.status = 'refunded') as refunded,
           max(o.created_at) as latest
    from public.ap_guide_orders o where o.reader_id = r.id
  ) payments
  cross join lateral (
    select count(*) as manual, max(g.created_at) as latest
    from public.ap_guide_grants g where g.reader_id = r.id
  ) grants
  where (
    p_search = '' or strpos(lower(r.email), lower(p_search)) > 0 or exists (
      select 1 from public.ap_guide_orders o where o.reader_id = r.id
        and (strpos(lower(o.order_id), lower(p_search)) > 0 or strpos(lower(o.payment_id), lower(p_search)) > 0)
    )
  )
  and case p_filter
    when 'paid' then payments.paid > 0
    when 'pending' then payments.pending > 0
    when 'refunded' then payments.refunded > 0
    when 'manual' then grants.manual > 0
    when 'blocked' then r.blocked_at is not null
    else true
  end
  order by last_order desc nulls last, r.id
  limit 21 offset greatest(p_offset, 0);
$$;

create function public.ap_admin_update_reader(
  p_action text, p_reader_id uuid, p_email text, p_program text, p_recovery_hash text, p_actor text
) returns table (reader_id uuid, outcome text)
language plpgsql set search_path = '' as $$
declare
  target_id uuid := p_reader_id;
begin
  if p_action = 'create' then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_email, 0));
    if exists (select 1 from public.ap_guide_readers where email = p_email) then
      return query select null::uuid, 'email_exists'::text;
      return;
    end if;
    insert into public.ap_guide_readers (email, recovery_hash) values (p_email, p_recovery_hash)
      returning id into target_id;
  else
    perform 1 from public.ap_guide_readers where id = target_id for update;
    if not found then
      return query select null::uuid, 'reader_not_found'::text;
      return;
    end if;
  end if;

  case p_action
    when 'block' then
      update public.ap_guide_readers set blocked_at = coalesce(blocked_at, now()) where id = target_id;
    when 'unblock' then
      update public.ap_guide_readers set blocked_at = null where id = target_id;
    when 'recovery' then
      update public.ap_guide_readers set recovery_hash = p_recovery_hash where id = target_id;
    when 'revoke' then
      delete from public.ap_guide_grants g where g.reader_id = target_id and g.program = p_program;
    when 'grant', 'create' then
      insert into public.ap_guide_grants (reader_id, program) values (target_id, p_program)
        on conflict on constraint ap_guide_grants_reader_id_program_key do nothing;
    else
      raise exception 'Unknown library action';
  end case;

  insert into public.ap_guide_admin_events (reader_id, actor, action, program)
    values (target_id, p_actor, p_action, p_program);
  return query select target_id, 'ok'::text;
end;
$$;

revoke all on function public.ap_admin_allow_login(text), public.ap_admin_readers(text, text, integer),
  public.ap_admin_update_reader(text, uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.ap_admin_allow_login(text), public.ap_admin_readers(text, text, integer),
  public.ap_admin_update_reader(text, uuid, text, text, text, text) to service_role;
