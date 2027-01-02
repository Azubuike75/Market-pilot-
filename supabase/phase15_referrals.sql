-- MarketPilot Phase 15: referrals. A seller who brings 10 real shops gets 30 days of Starter, free.
-- Run once in a NEW empty SQL tab. Safe to run again. Nothing here moves money.
-- A referred shop counts only when it is real: confirmed email, at least 3 products and 3 orders.
-- To change the rules or switch it off, edit the single row in the table referral_settings (Table Editor).

create table if not exists public.referral_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default true,
  needed integer not null default 10 check (needed > 0),
  reward_days integer not null default 30 check (reward_days > 0),
  min_products integer not null default 3,
  min_orders integer not null default 3
);
insert into public.referral_settings (id) values (true) on conflict do nothing;

alter table public.businesses add column if not exists referral_code text;
update public.businesses set referral_code = substr(md5(random()::text || id::text), 1, 8) where referral_code is null;
alter table public.businesses alter column referral_code set default substr(md5(random()::text || clock_timestamp()::text), 1, 8);
create unique index if not exists businesses_referral_code_key on public.businesses (referral_code);

create table if not exists public.referrals (
  referred_business_id uuid primary key references public.businesses (id) on delete cascade,
  referrer_business_id uuid not null references public.businesses (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (referred_business_id <> referrer_business_id)
);
create index if not exists referrals_referrer_idx on public.referrals (referrer_business_id);
create table if not exists public.referral_rewards (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  days integer not null,
  granted_at timestamptz not null default now()
);
alter table public.referral_settings enable row level security;
alter table public.referrals enable row level security;
alter table public.referral_rewards enable row level security;
revoke all on public.referral_settings, public.referrals, public.referral_rewards from anon, authenticated;

-- A new seller opens the app after following a referral link. Counts once, never yourself, only for a new shop.
create or replace function public.claim_referral(p_code text)
returns boolean language plpgsql security definer set search_path = public as $$
declare me uuid; ref uuid;
begin
  select id into me from public.businesses where owner_id = auth.uid() and created_at > now() - interval '7 days';
  if me is null then return false; end if;
  select id into ref from public.businesses where referral_code = lower(trim(p_code));
  if ref is null or ref = me then return false; end if;
  insert into public.referrals (referred_business_id, referrer_business_id) values (me, ref) on conflict do nothing;
  return found;
end;
$$;

-- The seller's own referral page. Also grants any reward that is due (Free or Starter shops only).
create or replace function public.my_referrals()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  me uuid; s public.referral_settings; code text; qualified int := 0; given int; due int; granted_now int := 0;
  rows jsonb := '[]'::jsonb; r record; ok_email boolean; np int; no int; missing jsonb; v_plan text; cur timestamptz;
begin
  select id, referral_code into me, code from public.businesses where owner_id = auth.uid();
  if me is null then return null; end if;
  select * into s from public.referral_settings where id;
  for r in select f.referred_business_id as bid, f.created_at from public.referrals f where f.referrer_business_id = me order by f.created_at loop
    select (u.email_confirmed_at is not null) into ok_email from public.businesses b join auth.users u on u.id = b.owner_id where b.id = r.bid;
    select count(*) into np from public.products where business_id = r.bid;
    select count(*) into no from public.orders where business_id = r.bid and status <> 'cancelled';
    missing := '[]'::jsonb;
    if not coalesce(ok_email, false) then missing := missing || '"confirm email"'; end if;
    if np < s.min_products then missing := missing || to_jsonb('add ' || (s.min_products - np) || ' more product(s)'); end if;
    if no < s.min_orders then missing := missing || to_jsonb('record ' || (s.min_orders - no) || ' more order(s)'); end if;
    if jsonb_array_length(missing) = 0 then qualified := qualified + 1; end if;
    rows := rows || jsonb_build_object('joined', r.created_at, 'qualified', jsonb_array_length(missing) = 0, 'missing', missing);
  end loop;

  if s.enabled then
    select count(*) into given from public.referral_rewards where business_id = me;
    due := (qualified / s.needed) - given;
    v_plan := public.effective_plan(me);
    while due > 0 and v_plan in ('free', 'starter') loop
      select current_period_end into cur from public.subscriptions where business_id = me;
      insert into public.subscriptions (business_id, plan, current_period_end)
        values (me, 'starter', now() + make_interval(days => s.reward_days))
        on conflict (business_id) do update
          set plan = 'starter', updated_at = now(),
              current_period_end = greatest(now(), case when public.subscriptions.plan = 'starter' then coalesce(public.subscriptions.current_period_end, now()) else now() end) + make_interval(days => s.reward_days);
      insert into public.referral_rewards (business_id, days) values (me, s.reward_days);
      due := due - 1; granted_now := granted_now + 1;
    end loop;
  end if;

  select count(*) into given from public.referral_rewards where business_id = me;
  return jsonb_build_object(
    'code', code, 'enabled', s.enabled, 'needed', s.needed, 'reward_days', s.reward_days,
    'joined', jsonb_array_length(rows), 'qualified', qualified, 'rewards', given, 'granted_now', granted_now,
    'toward_next', qualified - given * s.needed, 'referrals', rows,
    'waiting', s.enabled and (qualified / s.needed) > given);
end;
$$;

revoke all on function public.claim_referral(text), public.my_referrals() from public, anon;
grant execute on function public.claim_referral(text), public.my_referrals() to authenticated;
