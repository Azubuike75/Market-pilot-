-- MarketPilot Phase 2.5: Delivery & Waybill management.
-- Run once: Supabase dashboard -> SQL Editor -> New query -> paste all of this -> Run.
-- Safe to run again. It adds two columns to businesses and one new table. It does not change
-- orders, payments, expenses or any figure used by Insights, so product profit is unaffected.

-- 1. Seller details printed on the waybill -------------------------------------
alter table public.businesses add column if not exists phone text;
alter table public.businesses add column if not exists address text;

-- 2. Deliveries: one per order -------------------------------------------------
create table if not exists public.deliveries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null default public.my_business_id() references public.businesses (id) on delete cascade,
  order_id uuid not null unique references public.orders (id) on delete cascade,
  recipient_name text not null,
  recipient_phone text not null default '',
  address text not null default '',
  state text not null default '',
  city text not null default '',
  -- Money. delivery_fee is what the customer is charged for delivery.
  -- rider_cost is what the seller actually pays the rider or courier. They are kept apart on purpose.
  delivery_fee numeric(12, 2) not null default 0 check (delivery_fee >= 0),
  fee_collected boolean not null default false,
  courier_name text not null default '',
  rider_cost numeric(12, 2) check (rider_cost is null or rider_cost >= 0),
  rider_paid boolean not null default false,
  tracking_number text not null default '',
  expected_date date,
  instructions text not null default '',
  status text not null default 'draft'
    check (status in ('draft', 'awaiting_dispatch', 'ready_for_pickup', 'dispatched', 'in_transit', 'delivered', 'failed', 'returned')),
  status_log jsonb not null default '[]'::jsonb,
  waybill_no text unique,
  tracking_token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  confirmed_at timestamptz,
  dispatched_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists deliveries_business_idx on public.deliveries (business_id, created_at desc);

alter table public.deliveries enable row level security;
drop policy if exists "own deliveries" on public.deliveries;
create policy "own deliveries" on public.deliveries
  for all to authenticated
  using (business_id = public.my_business_id()) with check (business_id = public.my_business_id());

grant select, insert, update, delete on public.deliveries to authenticated;

-- Keep updated_at fresh.
create or replace function public.deliveries_touch()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists deliveries_touch on public.deliveries;
create trigger deliveries_touch before update on public.deliveries
  for each row execute function public.deliveries_touch();

-- 3. Confirm an order for delivery: creates the waybill number ------------------
-- Runs as the signed-in user, so Row Level Security still applies.
create or replace function public.confirm_delivery(p_order uuid)
returns public.deliveries
language plpgsql
as $$
declare
  v_order public.orders;
  v_row public.deliveries;
  v_no text;
  v_try int := 0;
begin
  select * into v_order from public.orders where id = p_order;
  if not found then
    raise exception 'Order not found';
  end if;
  if v_order.status = 'cancelled' then
    raise exception 'A cancelled order cannot be sent for delivery.';
  end if;

  select * into v_row from public.deliveries where order_id = p_order for update;
  if not found then
    raise exception 'Save the delivery details first.';
  end if;
  if v_row.waybill_no is not null then
    return v_row; -- already confirmed: keep the same waybill number
  end if;
  if btrim(v_row.address) = '' or btrim(v_row.recipient_phone) = '' then
    raise exception 'Add the delivery address and the customer phone before confirming.';
  end if;

  loop
    v_try := v_try + 1;
    v_no := 'WB-' || to_char(now() at time zone 'Africa/Lagos', 'YYMMDD') || '-'
            || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5));
    begin
      update public.deliveries
         set waybill_no = v_no,
             status = 'awaiting_dispatch',
             confirmed_at = now(),
             status_log = status_log || jsonb_build_array(jsonb_build_object('status', 'awaiting_dispatch', 'at', now(), 'note', 'Confirmed for delivery'))
       where id = v_row.id
       returning * into v_row;
      return v_row;
    exception when unique_violation then
      if v_try >= 5 then
        raise;
      end if;
    end;
  end loop;
end;
$$;

-- 4. Change delivery status ------------------------------------------------------
create or replace function public.set_delivery_status(p_delivery uuid, p_status text, p_note text default '')
returns public.deliveries
language plpgsql
as $$
declare
  v_row public.deliveries;
begin
  if p_status not in ('awaiting_dispatch', 'ready_for_pickup', 'dispatched', 'in_transit', 'delivered', 'failed', 'returned') then
    raise exception 'Invalid delivery status';
  end if;

  select * into v_row from public.deliveries where id = p_delivery for update;
  if not found then
    raise exception 'Delivery not found';
  end if;
  if v_row.waybill_no is null then
    raise exception 'Confirm the order for delivery first.';
  end if;
  if v_row.status = p_status then
    return v_row;
  end if;

  update public.deliveries
     set status = p_status,
         dispatched_at = case when p_status in ('dispatched', 'in_transit') and dispatched_at is null then now() else dispatched_at end,
         delivered_at = case when p_status = 'delivered' then now() else delivered_at end,
         status_log = status_log || jsonb_build_array(jsonb_build_object('status', p_status, 'at', now(), 'note', coalesce(p_note, '')))
   where id = p_delivery
   returning * into v_row;
  return v_row;
end;
$$;

-- 5. Public tracking: what a customer is allowed to see --------------------------
-- Anyone with the secret link can call this. It returns only the fields below:
-- no phone number, street address, prices or items.
create or replace function public.track_delivery(p_code text)
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select jsonb_build_object(
    'business', b.name,
    'waybill_no', d.waybill_no,
    'order_ref', 'MP-' || upper(substr(replace(d.order_id::text, '-', ''), 1, 6)),
    'status', d.status,
    'first_name', split_part(btrim(d.recipient_name), ' ', 1),
    'city', d.city,
    'state', d.state,
    'courier', d.courier_name,
    'tracking_number', d.tracking_number,
    'expected_date', d.expected_date,
    'dispatched_at', d.dispatched_at,
    'delivered_at', d.delivered_at,
    'log', d.status_log
  )
  from public.deliveries d
  join public.businesses b on b.id = d.business_id
  where d.tracking_token = p_code
    and d.waybill_no is not null
    and length(coalesce(p_code, '')) >= 16
$$;

revoke all on function public.confirm_delivery(uuid) from public, anon;
revoke all on function public.set_delivery_status(uuid, text, text) from public, anon;
revoke all on function public.track_delivery(text) from public;
grant execute on function public.confirm_delivery(uuid) to authenticated;
grant execute on function public.set_delivery_status(uuid, text, text) to authenticated;
grant execute on function public.track_delivery(text) to anon, authenticated;
