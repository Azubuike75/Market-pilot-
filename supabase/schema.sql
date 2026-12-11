-- MarketPilot database schema for Supabase.
-- Run once: Supabase dashboard -> SQL Editor -> New query -> paste all of this -> Run.
-- Every table is locked to the signed-in owner with Row Level Security.

-- 1. Business (one per account) ------------------------------------------------
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null default 'My business',
  owner_name text,
  created_at timestamptz not null default now()
);

create or replace function public.my_business_id()
returns uuid
language sql stable security definer
set search_path = public
as $$
  select id from public.businesses where owner_id = auth.uid() limit 1
$$;

-- 2. Tables --------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null default public.my_business_id() references public.businesses (id) on delete cascade,
  name text not null,
  price numeric(14,2) not null check (price >= 0),
  cost_price numeric(14,2) not null default 0 check (cost_price >= 0),
  stock integer not null default 0 check (stock >= 0),
  reorder_at integer not null default 5 check (reorder_at >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null default public.my_business_id() references public.businesses (id) on delete cascade,
  customer_name text not null,
  customer_phone text,
  status text not null default 'new' check (status in ('new', 'packed', 'delivered', 'cancelled')),
  total numeric(14,2) not null default 0,
  cost_total numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null default public.my_business_id() references public.businesses (id) on delete cascade,
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  name text not null,
  qty integer not null check (qty > 0),
  unit_price numeric(14,2) not null,
  unit_cost numeric(14,2) not null default 0
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null default public.my_business_id() references public.businesses (id) on delete cascade,
  order_id uuid not null references public.orders (id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  method text not null check (method in ('cash', 'bank_transfer', 'pos', 'card')),
  note text,
  paid_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null default public.my_business_id() references public.businesses (id) on delete cascade,
  label text not null,
  amount numeric(14,2) not null check (amount > 0),
  spent_on date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists orders_business_created_idx on public.orders (business_id, created_at desc);
create index if not exists order_items_order_idx on public.order_items (order_id);
create index if not exists payments_business_paid_idx on public.payments (business_id, paid_at desc);
create index if not exists products_business_idx on public.products (business_id);

-- 3. Row Level Security: each owner sees and changes only their own rows ------------
alter table public.businesses enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;

drop policy if exists "own business" on public.businesses;
create policy "own business" on public.businesses
  for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "own products" on public.products;
create policy "own products" on public.products
  for all to authenticated
  using (business_id = public.my_business_id()) with check (business_id = public.my_business_id());

drop policy if exists "own orders" on public.orders;
create policy "own orders" on public.orders
  for all to authenticated
  using (business_id = public.my_business_id()) with check (business_id = public.my_business_id());

drop policy if exists "own order items" on public.order_items;
create policy "own order items" on public.order_items
  for all to authenticated
  using (business_id = public.my_business_id()) with check (business_id = public.my_business_id());

drop policy if exists "own payments" on public.payments;
create policy "own payments" on public.payments
  for all to authenticated
  using (business_id = public.my_business_id()) with check (business_id = public.my_business_id());

drop policy if exists "own expenses" on public.expenses;
create policy "own expenses" on public.expenses
  for all to authenticated
  using (business_id = public.my_business_id()) with check (business_id = public.my_business_id());

-- 4. Create a business automatically when someone signs up --------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.businesses (owner_id, name, owner_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'business_name'), ''), 'My business'),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), '')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5. Create an order and reduce stock in one safe step -------------------------------
create or replace function public.create_order(p_customer_name text, p_customer_phone text, p_items jsonb)
returns uuid
language plpgsql
as $$
declare
  v_order uuid;
  v_item jsonb;
  v_prod public.products;
  v_qty integer;
  v_total numeric := 0;
  v_cost numeric := 0;
begin
  if public.my_business_id() is null then
    raise exception 'No business found for this account';
  end if;
  if coalesce(trim(p_customer_name), '') = '' then
    raise exception 'Customer name is required';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one product to the order';
  end if;

  insert into public.orders (customer_name, customer_phone)
  values (trim(p_customer_name), nullif(trim(coalesce(p_customer_phone, '')), ''))
  returning id into v_order;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'qty')::integer;
    if v_qty is null or v_qty <= 0 then
      raise exception 'Quantity must be at least 1';
    end if;

    select * into v_prod from public.products where id = (v_item ->> 'product_id')::uuid for update;
    if not found then
      raise exception 'Product not found';
    end if;
    if v_prod.stock < v_qty then
      raise exception 'Not enough stock for % (only % left)', v_prod.name, v_prod.stock;
    end if;

    insert into public.order_items (order_id, product_id, name, qty, unit_price, unit_cost)
    values (v_order, v_prod.id, v_prod.name, v_qty, v_prod.price, v_prod.cost_price);

    update public.products set stock = stock - v_qty where id = v_prod.id;
    v_total := v_total + v_qty * v_prod.price;
    v_cost := v_cost + v_qty * v_prod.cost_price;
  end loop;

  update public.orders set total = v_total, cost_total = v_cost where id = v_order;
  return v_order;
end;
$$;

-- 6. Change order status; cancelling puts the stock back ------------------------------
create or replace function public.set_order_status(p_order uuid, p_status text)
returns void
language plpgsql
as $$
declare
  v_old text;
  v_item record;
begin
  if p_status not in ('new', 'packed', 'delivered', 'cancelled') then
    raise exception 'Invalid status';
  end if;

  select status into v_old from public.orders where id = p_order for update;
  if not found then
    raise exception 'Order not found';
  end if;
  if v_old = p_status then
    return;
  end if;
  if v_old = 'cancelled' then
    raise exception 'A cancelled order cannot be reopened. Create a new order instead.';
  end if;

  if p_status = 'cancelled' then
    for v_item in select product_id, qty from public.order_items where order_id = p_order loop
      if v_item.product_id is not null then
        update public.products set stock = stock + v_item.qty where id = v_item.product_id;
      end if;
    end loop;
  end if;

  update public.orders set status = p_status where id = p_order;
end;
$$;

revoke all on function public.create_order(text, text, jsonb) from public, anon;
revoke all on function public.set_order_status(uuid, text) from public, anon;
grant execute on function public.create_order(text, text, jsonb) to authenticated;
grant execute on function public.set_order_status(uuid, text) to authenticated;
