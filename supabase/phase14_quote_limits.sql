-- MarketPilot Phase 14: daily limits on courier price checks (protects your Shipbubble and Terminal accounts).
-- Run once in a NEW empty SQL tab. Safe to run again. Only the Worker (service key) can use it.
create table if not exists public.quote_usage (
  day date not null,
  who text not null,
  n integer not null default 0,
  primary key (day, who)
);
alter table public.quote_usage enable row level security;
revoke all on public.quote_usage from anon, authenticated;

-- Takes one price check for today (Lagos time): one shared daily total, and one daily total per seller.
-- Returns 'ok', 'user_limit' or 'global_limit'.
create or replace function public.take_quote_slot(p_user uuid, p_user_limit integer, p_global_limit integer)
returns text language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Africa/Lagos')::date; g integer; u integer;
begin
  if p_user is null then return 'user_limit'; end if;
  delete from public.quote_usage where day < d - 7;
  insert into public.quote_usage (day, who, n) values (d, 'all', 1)
    on conflict (day, who) do update set n = public.quote_usage.n + 1 where public.quote_usage.n < p_global_limit
    returning n into g;
  if g is null then return 'global_limit'; end if;
  insert into public.quote_usage (day, who, n) values (d, p_user::text, 1)
    on conflict (day, who) do update set n = public.quote_usage.n + 1 where public.quote_usage.n < p_user_limit
    returning n into u;
  if u is null then
    update public.quote_usage set n = n - 1 where day = d and who = 'all';
    return 'user_limit';
  end if;
  return 'ok';
end;
$$;
revoke all on function public.take_quote_slot(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.take_quote_slot(uuid, integer, integer) to service_role;
