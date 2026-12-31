-- MarketPilot Phase 11: buyer email and automatic tracking email, report a shop, Verified badge.
-- Run after phase 8 (and phases 9 and 10 if you ran them), in 3 pieces (PIECE 1 to 3), each in a NEW empty SQL tab. Safe to run again.
-- It changes your CURRENT store functions in place, so the phase 8 order-safety rules and the phase 10 lock stay as they are.
-- Reports and verification requests are reviewed by you in Supabase (Table Editor): tables shop_reports and businesses.

-- ===== PIECE 1: columns, reports table, Verified guard ======================
alter table public.orders add column if not exists customer_email text;
alter table public.orders add column if not exists tracking_notified_at timestamptz;
alter table public.orders drop constraint if exists orders_customer_email_len;
alter table public.orders add constraint orders_customer_email_len check (customer_email is null or length(customer_email) <= 120);

alter table public.businesses add column if not exists verified boolean not null default false;
alter table public.businesses add column if not exists verify_photo_url text;
alter table public.businesses add column if not exists verify_address text;
alter table public.businesses add column if not exists verify_lat numeric;
alter table public.businesses add column if not exists verify_lng numeric;
alter table public.businesses add column if not exists verify_requested_at timestamptz;
alter table public.businesses drop constraint if exists businesses_verify_ranges;
alter table public.businesses add constraint businesses_verify_ranges
  check ((verify_lat is null or verify_lat between -90 and 90) and (verify_lng is null or verify_lng between -180 and 180)
         and length(coalesce(verify_address, '')) <= 200 and length(coalesce(verify_photo_url, '')) <= 500);

-- Only you (in the Supabase dashboard) can set verified. A signed-in seller can never turn it on for themselves.
create or replace function public.guard_verified()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then
      new.verified := false;
    else
      new.verified := old.verified;
      -- A verified shop that changes its name or checked details must be checked again.
      if old.verified and (new.name, new.verify_photo_url, new.verify_address, new.verify_lat, new.verify_lng)
         is distinct from (old.name, old.verify_photo_url, old.verify_address, old.verify_lat, old.verify_lng) then
        new.verified := false;
        new.verify_requested_at := null;
      end if;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists businesses_guard_verified on public.businesses;
create trigger businesses_guard_verified before insert or update on public.businesses
  for each row execute function public.guard_verified();

create table if not exists public.shop_reports (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  reason text not null check (reason in ('not_delivered', 'wrong_item', 'scam', 'other')),
  message text not null check (length(btrim(message)) between 5 and 500),
  contact text check (length(coalesce(contact, '')) <= 80),
  order_ref text check (length(coalesce(order_ref, '')) <= 20),
  status text not null default 'new' check (status in ('new', 'reviewed', 'closed')),
  notified_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists shop_reports_business_idx on public.shop_reports (business_id, created_at desc);
alter table public.shop_reports enable row level security;
revoke all on public.shop_reports from anon, authenticated;

-- ===== PIECE 2: buyer email on store orders, and the report function ========
do $$
declare
  v_old regprocedure;
  v_def text;
  v_open boolean;
begin
  if to_regprocedure('public.place_store_order(text,text,text,text,text,text,text,jsonb,text)') is not null then
    return;
  end if;
  v_old := 'public.place_store_order(text,text,text,text,text,text,text,jsonb)'::regprocedure;
  v_open := has_function_privilege('anon', v_old, 'execute');
  select pg_get_functiondef(v_old) into v_def;
  v_def := replace(v_def, 'p_items jsonb)', 'p_items jsonb, p_email text DEFAULT NULL::text)');
  v_def := replace(v_def, 'v_digits text;', E'v_digits text;\n  v_email text := nullif(lower(btrim(coalesce(p_email, \'\'))), \'\');');
  v_def := replace(v_def, 'if p_items is null or jsonb_typeof(p_items)',
    E'if v_email is not null and (length(v_email) > 120 or v_email !~ \'^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$\') then\n    raise exception \'Enter a valid email address, or leave it empty.\';\n  end if;\n  if p_items is null or jsonb_typeof(p_items)');
  v_def := replace(v_def, 'insert into public.orders (business_id, customer_name, customer_phone, source)', 'insert into public.orders (business_id, customer_name, customer_phone, customer_email, source)');
  v_def := replace(v_def, 'values (v_biz.id, btrim(p_name), btrim(p_phone), ''store'')', 'values (v_biz.id, btrim(p_name), btrim(p_phone), v_email, ''store'')');
  if v_def not like '%v_email text :=%' or v_def not like '%customer_email, source%' or v_def not like '%v_biz.id, btrim(p_name), btrim(p_phone), v_email%' or v_def not like '%p_email text%' or v_def not like '%valid email address%' then
    raise exception 'phase 11 could not update place_store_order. Send the error to Claude.';
  end if;
  execute v_def;
  drop function public.place_store_order(text,text,text,text,text,text,text,jsonb);
  revoke all on function public.place_store_order(text,text,text,text,text,text,text,jsonb,text) from public, anon, authenticated;
  if v_open then
    grant execute on function public.place_store_order(text,text,text,text,text,text,text,jsonb,text) to anon, authenticated;
  end if;
  grant execute on function public.place_store_order(text,text,text,text,text,text,text,jsonb,text) to service_role;
end $$;

-- A buyer reports a shop. No sign-in. Limited per shop and per contact per hour.
create or replace function public.report_shop(p_slug text, p_reason text, p_message text, p_contact text default '', p_order_ref text default '')
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  v_biz uuid;
  v_contact text := nullif(btrim(coalesce(p_contact, '')), '');
  v_id uuid;
  v_recent int;
begin
  select id into v_biz from public.businesses where store_enabled and store_slug = lower(btrim(coalesce(p_slug, '')));
  if v_biz is null then
    raise exception 'This store is not open.';
  end if;
  if p_reason not in ('not_delivered', 'wrong_item', 'scam', 'other') then
    raise exception 'Choose what went wrong.';
  end if;
  if length(btrim(coalesce(p_message, ''))) < 5 or length(p_message) > 500 then
    raise exception 'Tell us what happened (5 to 500 letters).';
  end if;
  if length(coalesce(p_contact, '')) > 80 then
    raise exception 'Contact is too long.';
  end if;
  select count(*) into v_recent from public.shop_reports where business_id = v_biz and created_at > now() - interval '1 hour';
  if v_recent >= 200 then
    raise exception 'Too many reports right now. Please try again later.';
  end if;
  if v_contact is not null and (select count(*) from public.shop_reports where contact = v_contact and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'You have already sent a few reports. Please wait before sending another.';
  end if;
  -- After 10 in an hour, reports are still saved but no longer emailed.
  insert into public.shop_reports (business_id, reason, message, contact, order_ref, notified_at)
  values (v_biz, p_reason, btrim(p_message), v_contact, left(upper(btrim(coalesce(p_order_ref, ''))), 20),
          case when v_recent >= 10 then now() end)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.report_shop(text, text, text, text, text) from public;
grant execute on function public.report_shop(text, text, text, text, text) to anon, authenticated;


-- ===== PIECE 3: shop and Market show the Verified badge =====================
do $$
declare v_def text;
begin
  select pg_get_functiondef('public.get_store(text)'::regprocedure) into v_def;
  if v_def not like '%''verified'', b.verified%' then
    v_def := replace(v_def, '''banner'', b.store_banner_url,', '''banner'', b.store_banner_url, ''verified'', b.verified,');
    if v_def not like '%''verified'', b.verified%' then raise exception 'phase 11 could not update get_store. Send the error to Claude.'; end if;
    execute v_def;
  end if;
  select pg_get_functiondef('public.get_market(text,text)'::regprocedure) into v_def;
  if v_def not like '%''verified'', b.verified%' then
    v_def := replace(v_def, '''name'', b.name, ''banner'', b.store_banner_url,', '''name'', b.name, ''banner'', b.store_banner_url, ''verified'', b.verified,');
    v_def := replace(v_def, '''store_slug'', b.store_slug, ''store_name'', b.name,', '''store_slug'', b.store_slug, ''store_name'', b.name, ''verified'', b.verified,');
    v_def := replace(v_def, 'order by b.name limit 30', 'order by b.verified desc, b.name limit 30');
    if (length(v_def) - length(replace(v_def, '''verified'', b.verified', ''))) / length('''verified'', b.verified') < 2 or v_def not like '%b.verified desc%' then raise exception 'phase 11 could not update get_market. Send the error to Claude.'; end if;
    execute v_def;
  end if;
end $$;
