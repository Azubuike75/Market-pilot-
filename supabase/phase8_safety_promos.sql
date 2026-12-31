-- MarketPilot Phase 8: order safety, and Promos (adverts + news).
-- Run after phase7, in 5 pieces (PIECE 1 to 5), each in a NEW empty SQL tab. Safe to run again.

-- ===== PIECE 1: store orders take stock only when the seller accepts =========
alter table public.orders add column if not exists stock_held boolean not null default true;

create or replace function public.order_store_unheld()
returns trigger language plpgsql as $$
begin
  if new.source = 'store' then new.stock_held := false; end if;
  return new;
end;
$$;
drop trigger if exists orders_store_unheld on public.orders;
create trigger orders_store_unheld before insert on public.orders for each row execute function public.order_store_unheld();

-- Takes the stock for a waiting store order. Internal: not callable from the browser.
create or replace function public.hold_stock(p_order uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_order public.orders;
  v_item record;
  v_prod public.products;
  v_cap int;
begin
  select * into v_order from public.orders where id = p_order for update;
  if not found or v_order.stock_held then return; end if;
  if v_order.status = 'cancelled' then raise exception 'This order is cancelled.'; end if;
  -- The monthly order limit applies when the seller accepts, so fake orders cannot use it up.
  v_cap := (public.plan_limits(public.effective_plan(v_order.business_id)) ->> 'orders')::int;
  if v_cap is not null and (select count(*) from public.orders where business_id = v_order.business_id and stock_held and status <> 'cancelled'
       and created_at >= date_trunc('month', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos') >= v_cap then
    raise exception 'Plan limit reached: % orders a month. Open Billing to upgrade.', v_cap;
  end if;
  for v_item in select product_id, qty, name from public.order_items where order_id = p_order order by product_id loop
    select * into v_prod from public.products where id = v_item.product_id and business_id = v_order.business_id for update;
    if not found then raise exception '% is no longer in your products. Cancel this order.', v_item.name; end if;
    if v_prod.stock < v_item.qty then raise exception 'Not enough stock for % (only % left)', v_prod.name, v_prod.stock; end if;
    update public.products set stock = stock - v_item.qty where id = v_prod.id;
  end loop;
  update public.orders set stock_held = true where id = p_order;
end;
$$;
revoke all on function public.hold_stock(uuid) from public, anon, authenticated;

create or replace function public.my_order(p_order uuid)
returns public.orders language plpgsql security definer set search_path = public as $$
declare v_order public.orders;
begin
  select * into v_order from public.orders
   where id = p_order and business_id = public.my_business_id()
     and (public.my_branch_id() is null or branch_id = public.my_branch_id())
   for update;
  if not found then raise exception 'Order not found'; end if;
  return v_order;
end;
$$;
revoke all on function public.my_order(uuid) from public, anon, authenticated;

create or replace function public.accept_store_order(p_order uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.my_order(p_order);
  perform public.hold_stock(p_order);
end;
$$;
revoke all on function public.accept_store_order(uuid) from public, anon;
grant execute on function public.accept_store_order(uuid) to authenticated;

-- Recording a payment or confirming a delivery accepts the order first.
create or replace function public.hold_on_activity()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'payments' then
    perform public.hold_stock(new.order_id);
  elsif new.waybill_no is not null and old.waybill_no is null then
    perform public.hold_stock(new.order_id);
  end if;
  return new;
end;
$$;
drop trigger if exists payments_hold_stock on public.payments;
create trigger payments_hold_stock after insert on public.payments for each row execute function public.hold_on_activity();
drop trigger if exists deliveries_hold_stock on public.deliveries;
create trigger deliveries_hold_stock after update on public.deliveries for each row execute function public.hold_on_activity();

-- The public shop no longer takes stock while the order is waiting.
do $$
declare v_def text;
begin
  select pg_get_functiondef('public.place_store_order(text,text,text,text,text,text,text,jsonb)'::regprocedure) into v_def;
  v_def := replace(v_def, 'update public.products set stock = stock - v_qty where id = v_prod.id;', '');
  execute v_def;
  -- "Hot" ranking ignores orders the seller has not accepted.
  select pg_get_functiondef('public.get_store(text)'::regprocedure) into v_def;
  if v_def not like '%o.stock_held%' then
    execute replace(v_def, 'o.status <> ''cancelled''', 'o.status <> ''cancelled'' and o.stock_held');
  end if;
  select pg_get_functiondef('public.get_market(text,text)'::regprocedure) into v_def;
  if v_def not like '%o.stock_held%' then
    execute replace(v_def, 'o.status <> ''cancelled''', 'o.status <> ''cancelled'' and o.stock_held');
  end if;
end $$;

-- Waiting store orders do not count towards the monthly limit.
do $$
declare v_fn text; v_def text;
begin
  foreach v_fn in array array['public.enforce_plan_limits()', 'public.my_billing()'] loop
    select pg_get_functiondef(v_fn::regprocedure) into v_def;
    if v_def not like '%stock_held%' then
      execute replace(v_def, 'status <> ''cancelled'' and created_at', 'status <> ''cancelled'' and stock_held and created_at');
    end if;
  end loop;
end $$;

-- ===== PIECE 2: orders can only be changed through the app's own functions ====
create or replace function public.set_order_status(p_order uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_order public.orders;
  v_item record;
begin
  if p_status not in ('new', 'packed', 'delivered', 'cancelled') then raise exception 'Invalid status'; end if;
  v_order := public.my_order(p_order);
  if v_order.status = p_status then return; end if;
  if v_order.status = 'cancelled' then raise exception 'A cancelled order cannot be reopened. Create a new order instead.'; end if;
  if p_status = 'cancelled' then
    if v_order.stock_held then
      for v_item in select product_id, qty from public.order_items where order_id = p_order loop
        update public.products set stock = stock + v_item.qty where id = v_item.product_id and business_id = v_order.business_id;
      end loop;
    end if;
  elsif p_status in ('packed', 'delivered') then
    perform public.hold_stock(p_order);
  end if;
  update public.orders set status = p_status where id = p_order;
end;
$$;

create or replace function public.create_order(p_customer_name text, p_customer_phone text, p_items jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_biz uuid := public.my_business_id();
  v_order uuid;
  v_item jsonb;
  v_prod public.products;
  v_qty integer;
  v_total numeric := 0;
  v_cost numeric := 0;
begin
  if v_biz is null then raise exception 'No business found for this account'; end if;
  if coalesce(trim(p_customer_name), '') = '' then raise exception 'Customer name is required'; end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then raise exception 'Add at least one product to the order'; end if;
  insert into public.orders (business_id, customer_name, customer_phone)
  values (v_biz, trim(p_customer_name), nullif(trim(coalesce(p_customer_phone, '')), ''))
  returning id into v_order;
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'qty')::integer;
    if v_qty is null or v_qty <= 0 then raise exception 'Quantity must be at least 1'; end if;
    select * into v_prod from public.products where id = (v_item ->> 'product_id')::uuid and business_id = v_biz for update;
    if not found then raise exception 'Product not found'; end if;
    if v_prod.stock < v_qty then raise exception 'Not enough stock for % (only % left)', v_prod.name, v_prod.stock; end if;
    insert into public.order_items (business_id, order_id, product_id, name, qty, unit_price, unit_cost)
    values (v_biz, v_order, v_prod.id, v_prod.name, v_qty, v_prod.price, v_prod.cost_price);
    update public.products set stock = stock - v_qty where id = v_prod.id;
    v_total := v_total + v_qty * v_prod.price;
    v_cost := v_cost + v_qty * v_prod.cost_price;
  end loop;
  update public.orders set total = v_total, cost_total = v_cost where id = v_order;
  return v_order;
end;
$$;
revoke all on function public.create_order(text, text, jsonb) from public, anon;
revoke all on function public.set_order_status(uuid, text) from public, anon;
grant execute on function public.create_order(text, text, jsonb) to authenticated;
grant execute on function public.set_order_status(uuid, text) to authenticated;
revoke insert, update, delete, truncate on public.orders, public.order_items from anon, authenticated;

-- ===== PIECE 3: Promos tables ================================================
-- No direct table access from the browser: everything goes through the functions in PIECE 4.
create table if not exists public.platform_admins (user_id uuid primary key references auth.users (id) on delete cascade);
create table if not exists public.promos (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  title text not null,
  body text not null,
  price numeric(14,2) check (price is null or price >= 0),
  image_url text,
  video_url text,
  whatsapp text not null,
  location text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reason text,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);
create index if not exists promos_live_idx on public.promos (status, created_at desc);
create table if not exists public.promo_reports (
  id bigint generated always as identity primary key,
  promo_id uuid not null references public.promos (id) on delete cascade,
  reason text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.news (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
alter table public.promos enable row level security;
alter table public.promo_reports enable row level security;
alter table public.news enable row level security;
revoke all on public.platform_admins, public.promos, public.promo_reports, public.news from anon, authenticated;

-- ===== PIECE 4: Promos functions =============================================
create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid())
$$;

create or replace function public.get_promos()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'adverts', coalesce((select jsonb_agg(x.j) from (
        select jsonb_build_object('id', p.id, 'title', p.title, 'body', p.body, 'price', p.price, 'image', p.image_url,
          'video', p.video_url, 'whatsapp', p.whatsapp, 'location', p.location, 'seller', b.name) as j
        from public.promos p join public.businesses b on b.id = p.business_id
        where p.status = 'approved' and p.expires_at > now()
        order by p.created_at desc limit 60) x), '[]'::jsonb),
    'news', coalesce((select jsonb_agg(y.j) from (
        select jsonb_build_object('id', n.id, 'title', n.title, 'body', n.body, 'at', n.created_at) as j
        from public.news n order by n.created_at desc limit 20) y), '[]'::jsonb))
$$;

create or replace function public.submit_promo(p_title text, p_body text, p_price numeric, p_image text, p_video text, p_whatsapp text, p_location text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_biz uuid;
  v_id uuid;
  v_wa text := regexp_replace(coalesce(p_whatsapp, ''), '[^0-9]', '', 'g');
  v_video text := nullif(btrim(coalesce(p_video, '')), '');
  v_image text := nullif(btrim(coalesce(p_image, '')), '');
begin
  select id into v_biz from public.businesses where owner_id = auth.uid() and id = public.my_business_id();
  if v_biz is null then raise exception 'Only the business owner can post adverts.'; end if;
  perform 1 from public.businesses where id = v_biz for update;
  if (select count(*) from public.promos where business_id = v_biz and (status = 'pending' or (status = 'approved' and expires_at > now()))) >= 5 then
    raise exception 'You can have 5 adverts waiting or live. Delete one first.';
  end if;
  if (select count(*) from public.promos where business_id = v_biz and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Too many adverts today. Try again tomorrow.';
  end if;
  if length(btrim(coalesce(p_title, ''))) not between 4 and 80 then raise exception 'Title: 4 to 80 characters.'; end if;
  if length(btrim(coalesce(p_body, ''))) not between 10 and 1000 then raise exception 'Description: 10 to 1000 characters.'; end if;
  if v_wa ~ '^0[789][0-9]{9}$' then v_wa := '234' || substr(v_wa, 2); end if;
  if v_wa !~ '^[1-9][0-9]{9,14}$' then raise exception 'Enter a valid WhatsApp number.'; end if;
  if v_video is not null and (length(v_video) > 300 or v_video !~* '^https://(www\.|m\.|vm\.|vt\.)?(youtube\.com|youtu\.be|tiktok\.com|facebook\.com|fb\.watch|instagram\.com)/[^\s]+$') then
    raise exception 'Video link must be from YouTube, TikTok, Facebook or Instagram (start with https://).';
  end if;
  if v_image is not null and (length(v_image) > 500 or v_image !~ ('^https://[^/]+/storage/v1/object/public/shop-images/' || v_biz::text || '/[A-Za-z0-9._-]+$')) then
    raise exception 'Upload the photo again.';
  end if;
  insert into public.promos (business_id, title, body, price, image_url, video_url, whatsapp, location)
  values (v_biz, btrim(p_title), btrim(p_body), p_price, v_image, v_video, v_wa, nullif(left(btrim(coalesce(p_location, '')), 60), ''))
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.my_promos()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'status', p.status, 'reason', p.reason,
           'expired', coalesce(p.expires_at <= now(), false), 'at', p.created_at) order by p.created_at desc), '[]'::jsonb)
  from public.promos p join public.businesses b on b.id = p.business_id
  where b.owner_id = auth.uid()
$$;

-- Owners remove their own advert; the admin can remove any.
create or replace function public.delete_promo(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.promos p where p.id = p_id and (public.is_platform_admin()
    or exists (select 1 from public.businesses b where b.id = p.business_id and b.owner_id = auth.uid()));
  if not found then raise exception 'Advert not found.'; end if;
end;
$$;

create or replace function public.report_promo(p_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'Say what is wrong.'; end if;
  if not exists (select 1 from public.promos where id = p_id and status = 'approved') then return; end if;
  if (select count(*) from public.promo_reports where promo_id = p_id and created_at > now() - interval '1 hour') >= 5 then return; end if;
  insert into public.promo_reports (promo_id, reason) values (p_id, left(btrim(p_reason), 200));
end;
$$;

-- Waiting adverts first, then reported ones.
create or replace function public.admin_promos()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'Admins only.'; end if;
  return coalesce((select jsonb_agg(x.j) from (
    select jsonb_build_object('id', p.id, 'title', p.title, 'body', p.body, 'price', p.price, 'image', p.image_url, 'video', p.video_url,
      'whatsapp', p.whatsapp, 'seller', b.name, 'status', p.status,
      'reports', coalesce((select jsonb_agg(r.reason) from public.promo_reports r where r.promo_id = p.id), '[]'::jsonb)) as j
    from public.promos p join public.businesses b on b.id = p.business_id
    where p.status = 'pending' or exists (select 1 from public.promo_reports r where r.promo_id = p.id and p.status = 'approved')
    order by (p.status = 'pending') desc, p.created_at limit 50) x), '[]'::jsonb);
end;
$$;

create or replace function public.admin_review(p_id uuid, p_approve boolean, p_reason text default '')
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'Admins only.'; end if;
  update public.promos set status = case when p_approve then 'approved' else 'rejected' end,
         reason = case when p_approve then null else nullif(left(btrim(coalesce(p_reason, '')), 200), '') end,
         expires_at = case when p_approve then coalesce(expires_at, now() + interval '30 days') end
   where id = p_id;
  if not found then raise exception 'Advert not found.'; end if;
  delete from public.promo_reports where promo_id = p_id;
end;
$$;

create or replace function public.admin_post_news(p_title text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'Admins only.'; end if;
  if length(btrim(coalesce(p_title, ''))) not between 4 and 100 or length(btrim(coalesce(p_body, ''))) not between 10 and 2000 then
    raise exception 'Add a title and a message.';
  end if;
  insert into public.news (title, body) values (btrim(p_title), btrim(p_body));
end;
$$;

revoke all on function public.is_platform_admin() from public, anon;
revoke all on function public.get_promos() from public;
revoke all on function public.submit_promo(text, text, numeric, text, text, text, text) from public, anon;
revoke all on function public.my_promos() from public, anon;
revoke all on function public.delete_promo(uuid) from public, anon;
revoke all on function public.report_promo(uuid, text) from public;
revoke all on function public.admin_promos() from public, anon;
revoke all on function public.admin_review(uuid, boolean, text) from public, anon;
revoke all on function public.admin_post_news(text, text) from public, anon;
grant execute on function public.get_promos() to anon, authenticated;
grant execute on function public.report_promo(uuid, text) to anon, authenticated;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.submit_promo(text, text, numeric, text, text, text, text) to authenticated;
grant execute on function public.my_promos() to authenticated;
grant execute on function public.delete_promo(uuid) to authenticated;
grant execute on function public.admin_promos() to authenticated;
grant execute on function public.admin_review(uuid, boolean, text) to authenticated;
grant execute on function public.admin_post_news(text, text) to authenticated;

-- ===== PIECE 5: featured adverts =============================================
-- Paid: NGN 1,000 for 7 days (price set in the paystack-billing function).
-- Enterprise: 10 free features every 30 days. To change the number, edit free_feature_cap.
alter table public.promos add column if not exists featured_until timestamptz;
create table if not exists public.promo_payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  promo_id uuid references public.promos (id) on delete set null,
  reference text not null unique,
  amount_kobo bigint not null check (amount_kobo > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
-- Kept apart from promos, so deleting an advert does not give the free chance back.
create table if not exists public.promo_free_uses (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses (id) on delete cascade,
  used_at timestamptz not null default now()
);
alter table public.promo_payments enable row level security;
alter table public.promo_free_uses enable row level security;
revoke all on public.promo_payments, public.promo_free_uses from anon, authenticated;
grant select, insert, update on public.promo_payments to service_role;
grant select on public.promos to service_role;

create or replace function public.free_feature_cap(p text)
returns int language sql immutable as $$ select case p when 'enterprise' then 10 else 0 end $$;

create or replace function public.apply_feature(p_promo uuid)
returns void language sql security definer set search_path = public as $$
  update public.promos
     set featured_until = greatest(now(), coalesce(featured_until, now())) + interval '7 days',
         expires_at = greatest(expires_at, greatest(now(), coalesce(featured_until, now())) + interval '7 days')
   where id = p_promo
$$;
revoke all on function public.apply_feature(uuid) from public, anon, authenticated;

create or replace function public.my_free_features()
returns int language plpgsql stable security definer set search_path = public as $$
declare v_biz uuid;
begin
  select id into v_biz from public.businesses where owner_id = auth.uid();
  if v_biz is null then return 0; end if;
  return greatest(0, public.free_feature_cap(public.effective_plan(v_biz))
    - (select count(*) from public.promo_free_uses where business_id = v_biz and used_at > now() - interval '30 days')::int);
end;
$$;

create or replace function public.feature_free(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_biz uuid;
begin
  select id into v_biz from public.businesses where owner_id = auth.uid() for update;
  if not exists (select 1 from public.promos where id = p_id and business_id = v_biz and status = 'approved' and expires_at > now()) then
    raise exception 'Only your live, approved adverts can be featured.';
  end if;
  if public.my_free_features() < 1 then raise exception 'No free features left. They come with the Enterprise plan.'; end if;
  insert into public.promo_free_uses (business_id) values (v_biz);
  perform public.apply_feature(p_id);
end;
$$;

-- Called only by the Edge Functions after Paystack confirms. Safe to call twice.
create or replace function public.activate_feature(p_reference text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_pay public.promo_payments;
begin
  update public.promo_payments set status = 'paid', paid_at = now()
   where reference = p_reference and status <> 'paid' returning * into v_pay;
  if not found then return jsonb_build_object('activated', false); end if;
  perform public.apply_feature(v_pay.promo_id);
  return jsonb_build_object('activated', true);
end;
$$;

create or replace function public.get_promos()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'adverts', coalesce((select jsonb_agg(x.j order by x.featured desc, x.created_at desc) from (
        select jsonb_build_object('id', p.id, 'title', p.title, 'body', p.body, 'price', p.price, 'image', p.image_url,
          'video', p.video_url, 'whatsapp', p.whatsapp, 'location', p.location, 'seller', b.name,
          'featured', coalesce(p.featured_until > now(), false)) as j,
          coalesce(p.featured_until > now(), false) as featured, p.created_at
        from public.promos p join public.businesses b on b.id = p.business_id
        where p.status = 'approved' and p.expires_at > now()
        order by 2 desc, p.created_at desc limit 60) x), '[]'::jsonb),
    'news', coalesce((select jsonb_agg(y.j) from (
        select jsonb_build_object('id', n.id, 'title', n.title, 'body', n.body, 'at', n.created_at) as j
        from public.news n order by n.created_at desc limit 20) y), '[]'::jsonb))
$$;

create or replace function public.my_promos()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'status', p.status, 'reason', p.reason,
           'expired', coalesce(p.expires_at <= now(), false), 'at', p.created_at,
           'featured_until', case when p.featured_until > now() then p.featured_until end) order by p.created_at desc), '[]'::jsonb)
  from public.promos p join public.businesses b on b.id = p.business_id
  where b.owner_id = auth.uid()
$$;

revoke all on function public.my_free_features() from public, anon;
revoke all on function public.feature_free(uuid) from public, anon;
revoke all on function public.activate_feature(text) from public, anon, authenticated;
grant execute on function public.my_free_features() to authenticated;
grant execute on function public.feature_free(uuid) to authenticated;
grant execute on function public.activate_feature(text) to service_role;
