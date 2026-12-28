-- MarketPilot Phase 4: online store per seller + rider link.
-- Safe to run again. Run it in 4 pieces (PIECE 1 to PIECE 4), each in a NEW empty SQL tab.
-- It adds columns to businesses, orders and deliveries and creates functions.
-- No existing table is replaced. Existing orders, payments and Insights figures are unchanged.
-- Customers pay the seller directly (bank transfer). MarketPilot never holds seller money.

-- ===== PIECE 1: columns =====================================================
alter table public.businesses add column if not exists store_slug text;
alter table public.businesses add column if not exists store_enabled boolean not null default false;
alter table public.businesses add column if not exists store_note text;
alter table public.businesses add column if not exists bank_name text;
alter table public.businesses add column if not exists bank_account_name text;
alter table public.businesses add column if not exists bank_account_no text;
create unique index if not exists businesses_store_slug_key on public.businesses (store_slug);
alter table public.businesses drop constraint if exists businesses_store_slug_fmt;
alter table public.businesses add constraint businesses_store_slug_fmt
  check (store_slug is null or store_slug ~ '^[a-z0-9][a-z0-9-]{2,29}$');
alter table public.orders add column if not exists source text not null default 'manual';
alter table public.deliveries add column if not exists rider_token text not null default replace(gen_random_uuid()::text, '-', '');
create unique index if not exists deliveries_rider_token_key on public.deliveries (rider_token);

-- ===== PIECE 2: public store (read) =========================================
-- Anyone with the store link can read this. It returns only name, price and how many are left.
-- Never cost price. Bank details are NOT included here, only after an order is placed.
create or replace function public.get_store(p_slug text)
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select jsonb_build_object(
    'name', b.name,
    'phone', b.phone,
    'note', b.store_note,
    'products', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'price', p.price, 'left', least(p.stock, 50)) order by p.name)
      from public.products p where p.business_id = b.id and p.stock > 0
    ), '[]'::jsonb)
  )
  from public.businesses b
  where b.store_enabled and b.store_slug = lower(btrim(coalesce(p_slug, '')))
$$;
revoke all on function public.get_store(text) from public;
grant execute on function public.get_store(text) to anon, authenticated;

-- ===== PIECE 3: public store (place an order) ===============================
create or replace function public.place_store_order(
  p_slug text, p_name text, p_phone text, p_address text, p_state text, p_city text, p_note text, p_items jsonb)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_biz public.businesses;
  v_order uuid;
  v_item jsonb;
  v_prod public.products;
  v_qty integer;
  v_total numeric := 0;
  v_cost numeric := 0;
  v_digits text;
begin
  select * into v_biz from public.businesses where store_enabled and store_slug = lower(btrim(coalesce(p_slug, '')));
  if not found then
    raise exception 'This store is not open.';
  end if;
  v_digits := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  if length(btrim(coalesce(p_name, ''))) < 2 or length(p_name) > 80 then
    raise exception 'Enter your full name.';
  end if;
  if length(v_digits) < 10 or length(v_digits) > 15 then
    raise exception 'Enter a valid phone number.';
  end if;
  if length(btrim(coalesce(p_address, ''))) < 5 or length(p_address) > 200 then
    raise exception 'Enter your delivery address.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 30 then
    raise exception 'Add at least one product.';
  end if;
  -- Abuse guards: limits per hour for the whole store and per phone number.
  if (select count(*) from public.orders where business_id = v_biz.id and source = 'store' and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'This store is receiving many orders right now. Please try again later.';
  end if;
  if (select count(*) from public.orders where business_id = v_biz.id and source = 'store'
        and regexp_replace(coalesce(customer_phone, ''), '[^0-9]', '', 'g') = v_digits and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'Too many orders from this phone number. Please try again later.';
  end if;

  begin
    insert into public.orders (business_id, customer_name, customer_phone, source)
    values (v_biz.id, btrim(p_name), btrim(p_phone), 'store')
    returning id into v_order;
  exception when raise_exception then
    if sqlerrm like 'Plan limit%' then
      raise exception 'This store cannot take new orders right now. Please contact the seller.';
    end if;
    raise;
  end;

  for v_item in select * from jsonb_array_elements(p_items) loop
    begin
      v_qty := (v_item ->> 'qty')::integer;
    exception when others then
      raise exception 'Quantity must be a whole number.';
    end;
    if v_qty is null or v_qty < 1 or v_qty > 50 then
      raise exception 'Quantity must be between 1 and 50.';
    end if;
    select * into v_prod from public.products
     where id = (v_item ->> 'product_id')::uuid and business_id = v_biz.id for update;
    if not found then
      raise exception 'A product in your cart is no longer available.';
    end if;
    if v_prod.stock < v_qty then
      raise exception 'Only % of % left.', v_prod.stock, v_prod.name;
    end if;
    insert into public.order_items (business_id, order_id, product_id, name, qty, unit_price, unit_cost)
    values (v_biz.id, v_order, v_prod.id, v_prod.name, v_qty, v_prod.price, v_prod.cost_price);
    update public.products set stock = stock - v_qty where id = v_prod.id;
    v_total := v_total + v_qty * v_prod.price;
    v_cost := v_cost + v_qty * v_prod.cost_price;
  end loop;
  update public.orders set total = v_total, cost_total = v_cost where id = v_order;

  -- A draft delivery so the seller only has to set the fee and confirm.
  insert into public.deliveries (business_id, order_id, recipient_name, recipient_phone, address, state, city, instructions)
  values (v_biz.id, v_order, btrim(p_name), btrim(p_phone), btrim(p_address),
          left(btrim(coalesce(p_state, '')), 40), left(btrim(coalesce(p_city, '')), 60), left(btrim(coalesce(p_note, '')), 300));

  return jsonb_build_object(
    'order_ref', 'MP-' || upper(substr(replace(v_order::text, '-', ''), 1, 6)),
    'total', v_total,
    'business', v_biz.name,
    'phone', v_biz.phone,
    'bank_name', v_biz.bank_name,
    'bank_account_name', v_biz.bank_account_name,
    'bank_account_no', v_biz.bank_account_no
  );
end;
$$;
revoke all on function public.place_store_order(text, text, text, text, text, text, text, jsonb) from public;
grant execute on function public.place_store_order(text, text, text, text, text, text, text, jsonb) to anon, authenticated;

-- ===== PIECE 4: rider link ==================================================
-- The rider opens a secret link (no sign-in). Sees only what is needed to deliver. No prices.
create or replace function public.rider_view(p_token text)
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select jsonb_build_object(
    'business', b.name,
    'business_phone', b.phone,
    'waybill_no', d.waybill_no,
    'status', d.status,
    'recipient_name', d.recipient_name,
    'recipient_phone', d.recipient_phone,
    'address', d.address,
    'city', d.city,
    'state', d.state,
    'instructions', d.instructions,
    'expected_date', d.expected_date,
    'items', coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'qty', i.qty) order by i.name)
                       from public.order_items i where i.order_id = d.order_id), '[]'::jsonb)
  )
  from public.deliveries d
  join public.businesses b on b.id = d.business_id
  where d.rider_token = p_token and d.waybill_no is not null and length(coalesce(p_token, '')) >= 16
$$;

create or replace function public.rider_update(p_token text, p_status text, p_note text default '')
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_row public.deliveries;
begin
  if p_status not in ('dispatched', 'in_transit', 'delivered', 'failed') then
    raise exception 'Invalid status';
  end if;
  select * into v_row from public.deliveries
   where rider_token = p_token and waybill_no is not null and length(coalesce(p_token, '')) >= 16 for update;
  if not found then
    raise exception 'This link is not valid.';
  end if;
  if v_row.status in ('delivered', 'returned') then
    raise exception 'This delivery is already closed.';
  end if;
  if v_row.status <> p_status then
    update public.deliveries
       set status = p_status,
           dispatched_at = case when p_status in ('dispatched', 'in_transit') and dispatched_at is null then now() else dispatched_at end,
           delivered_at = case when p_status = 'delivered' then now() else delivered_at end,
           status_log = status_log || jsonb_build_array(jsonb_build_object(
             'status', p_status, 'at', now(), 'note', left('Rider: ' || coalesce(p_note, ''), 200)))
     where id = v_row.id;
  end if;
  return public.rider_view(p_token);
end;
$$;

-- Seller can make an old rider link stop working.
create or replace function public.reset_rider_link(p_delivery uuid)
returns text
language plpgsql
as $$
declare
  v_new text := replace(gen_random_uuid()::text, '-', '');
begin
  update public.deliveries set rider_token = v_new where id = p_delivery;
  if not found then
    raise exception 'Delivery not found';
  end if;
  return v_new;
end;
$$;

revoke all on function public.rider_view(text) from public;
revoke all on function public.rider_update(text, text, text) from public;
revoke all on function public.reset_rider_link(uuid) from public, anon;
grant execute on function public.rider_view(text) to anon, authenticated;
grant execute on function public.rider_update(text, text, text) to anon, authenticated;
grant execute on function public.reset_rider_link(uuid) to authenticated;
