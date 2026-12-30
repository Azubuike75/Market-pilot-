-- MarketPilot Phase 3: subscriptions (Paystack, pay once per month) and plan limits.
-- Run in Supabase -> SQL Editor. Safe to run again. Changes no existing data.
-- Everyone starts on Free. A paid plan lasts 30 days from payment, then the account is Free again.
-- Browsers can only READ billing tables. Writes happen in the paystack-billing Edge Function.

create table if not exists public.subscriptions (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'starter', 'business', 'professional', 'enterprise')),
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.billing_payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  reference text not null unique,
  plan text not null check (plan in ('starter', 'business', 'professional', 'enterprise')),
  amount_kobo bigint not null check (amount_kobo > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

alter table public.subscriptions enable row level security;
alter table public.billing_payments enable row level security;
drop policy if exists "own subscription" on public.subscriptions;
create policy "own subscription" on public.subscriptions for select to authenticated using (business_id = public.my_business_id());
drop policy if exists "own billing payments" on public.billing_payments;
create policy "own billing payments" on public.billing_payments for select to authenticated using (business_id = public.my_business_id());
revoke all on public.subscriptions from anon, authenticated;
revoke all on public.billing_payments from anon, authenticated;
grant select on public.subscriptions to authenticated;
grant select on public.billing_payments to authenticated;

create or replace function public.plan_limits(p text)
returns jsonb language sql immutable as $$
  select case p
    when 'starter' then '{"products": 200, "orders": null}'::jsonb
    when 'business' then '{"products": null, "orders": null}'::jsonb
    when 'professional' then '{"products": null, "orders": null}'::jsonb
    else '{"products": 25, "orders": 50}'::jsonb
  end
$$;

create or replace function public.effective_plan(biz uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(
    (select plan from public.subscriptions where business_id = biz and plan <> 'free' and current_period_end > now()),
    'free')
$$;
revoke all on function public.effective_plan(uuid) from public, anon, authenticated;

create or replace function public.my_billing()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  biz uuid := public.my_business_id();
  p text;
  sub public.subscriptions;
  month_start timestamptz;
begin
  if biz is null then
    return null;
  end if;
  p := public.effective_plan(biz);
  select * into sub from public.subscriptions where business_id = biz;
  month_start := date_trunc('month', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos';
  return jsonb_build_object(
    'plan', p,
    'period_end', case when p <> 'free' then sub.current_period_end end,
    'limits', public.plan_limits(p),
    'products_used', (select count(*) from public.products where business_id = biz),
    'orders_used', (select count(*) from public.orders where business_id = biz and status <> 'cancelled' and created_at >= month_start),
    'pending', (select count(*) from public.billing_payments where business_id = biz and status = 'pending' and created_at > now() - interval '3 days')
  );
end;
$$;
revoke all on function public.my_billing() from public, anon;
grant execute on function public.my_billing() to authenticated;

create or replace function public.enforce_plan_limits()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  p text;
  lim jsonb;
  cap int;
  used int;
  month_start timestamptz;
begin
  p := public.effective_plan(new.business_id);
  lim := public.plan_limits(p);
  if tg_table_name = 'products' then
    cap := (lim ->> 'products')::int;
    if cap is not null then
      select count(*) into used from public.products where business_id = new.business_id;
      if used >= cap then
        raise exception 'Plan limit reached: your % plan allows up to % products. Open Billing to upgrade.', initcap(p), cap;
      end if;
    end if;
  else
    cap := (lim ->> 'orders')::int;
    if cap is not null then
      month_start := date_trunc('month', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos';
      select count(*) into used from public.orders
        where business_id = new.business_id and status <> 'cancelled' and created_at >= month_start;
      if used >= cap then
        raise exception 'Plan limit reached: your % plan allows up to % orders a month. Open Billing to upgrade.', initcap(p), cap;
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists products_plan_limit on public.products;
create trigger products_plan_limit before insert on public.products
  for each row execute function public.enforce_plan_limits();
drop trigger if exists orders_plan_limit on public.orders;
create trigger orders_plan_limit before insert on public.orders
  for each row execute function public.enforce_plan_limits();

-- Called only by the Edge Function (service role), after Paystack confirms the payment.
-- Safe to call twice for the same reference: the second call does nothing.
create or replace function public.activate_paid(p_reference text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  pay public.billing_payments;
  sub public.subscriptions;
  new_end timestamptz;
begin
  update public.billing_payments set status = 'paid', paid_at = now()
   where reference = p_reference and status <> 'paid'
   returning * into pay;
  if not found then
    return jsonb_build_object('activated', false);
  end if;
  select * into sub from public.subscriptions where business_id = pay.business_id for update;
  if found and sub.plan = pay.plan and sub.current_period_end > now() then
    new_end := sub.current_period_end + interval '30 days';
  else
    new_end := now() + interval '30 days';
  end if;
  insert into public.subscriptions (business_id, plan, current_period_end)
  values (pay.business_id, pay.plan, new_end)
  on conflict (business_id) do update
    set plan = excluded.plan, current_period_end = excluded.current_period_end, updated_at = now();
  return jsonb_build_object('activated', true, 'plan', pay.plan, 'period_end', new_end);
end;
$$;
revoke all on function public.activate_paid(text) from public, anon, authenticated;
grant execute on function public.activate_paid(text) to service_role;

-- The payment function runs as service_role. Some projects do not give that role access to tables created
-- by hand, so grant exactly what the function needs.
grant select on public.businesses to service_role;
grant select, insert, update on public.billing_payments to service_role;
