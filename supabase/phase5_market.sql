-- MarketPilot Phase 5: product photos, categories, richer shop page, and the Market.
-- Run after phase4_store_rider.sql, in 3 pieces (PIECE 1 to 3), each in a NEW empty SQL tab. Safe to run again.

-- ===== PIECE 1: columns =====================================================
alter table public.products add column if not exists image_url text;
alter table public.products add column if not exists category text;
alter table public.products add column if not exists description text;
alter table public.products drop constraint if exists products_extra_len;
alter table public.products add constraint products_extra_len
  check (length(coalesce(category, '')) <= 30 and length(coalesce(description, '')) <= 400 and length(coalesce(image_url, '')) <= 500);
alter table public.businesses add column if not exists store_banner_url text;
alter table public.businesses add column if not exists market_listed boolean not null default false;

-- ===== PIECE 2: photo storage ===============================================
-- Public bucket (anyone can view a photo by its link). Only the owner can upload to their own folder. Max 1 MB each.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shop-images', 'shop-images', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "shop images insert" on storage.objects;
create policy "shop images insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'shop-images' and (storage.foldername(name))[1] = public.my_business_id()::text);
drop policy if exists "shop images update" on storage.objects;
create policy "shop images update" on storage.objects for update to authenticated
  using (bucket_id = 'shop-images' and (storage.foldername(name))[1] = public.my_business_id()::text);
drop policy if exists "shop images delete" on storage.objects;
create policy "shop images delete" on storage.objects for delete to authenticated
  using (bucket_id = 'shop-images' and (storage.foldername(name))[1] = public.my_business_id()::text);

-- ===== PIECE 3: public shop and Market (read only) ==========================
-- "sold" = units sold in the last 30 days (cancelled orders ignored). Used for the Hot ranking.
-- Never returns cost price, stock counts above 50, customers or bank details.
create or replace function public.get_store(p_slug text)
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select jsonb_build_object(
    'name', b.name,
    'phone', b.phone,
    'note', b.store_note,
    'banner', b.store_banner_url,
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'price', p.price, 'left', least(p.stock, 50),
        'image', p.image_url, 'category', p.category, 'description', p.description,
        'sold', coalesce((select sum(i.qty) from public.order_items i join public.orders o on o.id = i.order_id
                           where i.product_id = p.id and o.status <> 'cancelled' and o.created_at > now() - interval '30 days'), 0)
      ) order by p.name)
      from public.products p where p.business_id = b.id and p.stock > 0
    ), '[]'::jsonb)
  )
  from public.businesses b
  where b.store_enabled and b.store_slug = lower(btrim(coalesce(p_slug, '')))
$$;

create or replace function public.get_market(p_q text default '', p_category text default '')
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select jsonb_build_object(
    'stores', coalesce((
      select jsonb_agg(x.s) from (
        select jsonb_build_object('slug', b.store_slug, 'name', b.name, 'banner', b.store_banner_url,
                 'count', (select count(*) from public.products p where p.business_id = b.id and p.stock > 0)) as s
        from public.businesses b
        where b.store_enabled and b.market_listed and b.store_slug is not null
          and exists (select 1 from public.products p where p.business_id = b.id and p.stock > 0)
        order by b.name limit 30
      ) x), '[]'::jsonb),
    'products', coalesce((
      select jsonb_agg(y.j order by y.sold desc, y.created_at desc) from (
        select jsonb_build_object('id', p.id, 'name', p.name, 'price', p.price, 'image', p.image_url, 'category', p.category,
                 'store_slug', b.store_slug, 'store_name', b.name, 'sold', sold.n) as j,
               sold.n as sold, p.created_at
        from public.products p
        join public.businesses b on b.id = p.business_id
        cross join lateral (select coalesce(sum(i.qty), 0) as n from public.order_items i join public.orders o on o.id = i.order_id
                             where i.product_id = p.id and o.status <> 'cancelled' and o.created_at > now() - interval '30 days') sold
        where b.store_enabled and b.market_listed and b.store_slug is not null and p.stock > 0
          and (coalesce(p_category, '') = '' or p.category = p_category)
          and (coalesce(btrim(p_q), '') = '' or position(lower(left(btrim(p_q), 40)) in lower(p.name)) > 0)
        order by sold.n desc, p.created_at desc limit 60
      ) y), '[]'::jsonb)
  )
$$;
revoke all on function public.get_store(text) from public;
revoke all on function public.get_market(text, text) from public;
grant execute on function public.get_store(text) to anon, authenticated;
grant execute on function public.get_market(text, text) to anon, authenticated;
