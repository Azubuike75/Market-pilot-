-- MarketPilot Phase 13: Transportation Centre, booking records.
-- Run after phase 12, in 2 pieces (PIECE 1, PIECE 2), each in a NEW empty SQL tab. Safe to run again.
-- MarketPilot does NOT book or pay couriers. The seller books directly, then records it here.
-- Booking recorded, courier paid and delivery completed are three separate facts and are kept apart.

-- ===== PIECE 1: the booking record, part-payments to the courier ============
alter table public.deliveries add column if not exists booking_ref text not null default '';
alter table public.deliveries add column if not exists booked_at timestamptz;
alter table public.deliveries add column if not exists driver_name text not null default '';
alter table public.deliveries add column if not exists driver_phone text not null default '';
alter table public.deliveries add column if not exists courier_phone text not null default '';
alter table public.deliveries add column if not exists pickup_address text not null default '';
alter table public.deliveries add column if not exists courier_tracking_url text not null default '';
alter table public.deliveries add column if not exists rider_paid_amount numeric(12, 2);
alter table public.deliveries add column if not exists waybill_file text not null default '';

alter table public.deliveries drop constraint if exists deliveries_booking_fields;
alter table public.deliveries add constraint deliveries_booking_fields check (
  length(booking_ref) <= 60 and length(driver_name) <= 80 and length(driver_phone) <= 30 and length(courier_phone) <= 30
  and length(pickup_address) <= 200 and length(waybill_file) <= 200
  and (courier_tracking_url = '' or (length(courier_tracking_url) <= 300 and courier_tracking_url ~* '^https?://'))
  and (rider_paid_amount is null or rider_paid_amount >= 0)
);

-- Keeps "paid" (yes or no) and "paid so far" (amount) saying the same thing.
create or replace function public.courier_pay_sync() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.rider_paid_amount is not distinct from old.rider_paid_amount and new.rider_paid is distinct from old.rider_paid then
    new.rider_paid_amount := case when new.rider_paid then coalesce(new.rider_cost, 0) else null end;
  elsif new.rider_paid_amount is not null then
    new.rider_paid := coalesce(new.rider_cost, 0) > 0 and new.rider_paid_amount >= new.rider_cost;
  end if;
  return new;
end;
$$;
drop trigger if exists deliveries_pay_sync on public.deliveries;
create trigger deliveries_pay_sync before insert or update on public.deliveries for each row execute function public.courier_pay_sync();

-- A failed delivery that is given to another courier keeps the earlier attempt, including what was paid.
create or replace function public.keep_attempt() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null then new.past_attempts := old.past_attempts; end if;
  if old.status in ('failed', 'returned') and old.courier_name <> '' and new.courier_name is distinct from old.courier_name then
    new.past_attempts := old.past_attempts || jsonb_build_object(
      'courier', old.courier_name, 'reference', coalesce(nullif(old.booking_ref, ''), old.tracking_number),
      'cost', old.rider_cost, 'paid', old.rider_paid,
      'paid_amount', case when old.rider_paid then old.rider_cost else old.rider_paid_amount end,
      'replaced_at', now());
    new.rider_paid := false;
    new.rider_paid_amount := null;
    new.booked_at := null;
    new.booking_ref := '';
  end if;
  return new;
end;
$$;

-- ===== PIECE 2: private place for the courier's waybill (photo or PDF) ======
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('delivery-files', 'delivery-files', false, 3145728, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = false, file_size_limit = 3145728, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

drop policy if exists "delivery files read" on storage.objects;
create policy "delivery files read" on storage.objects for select to authenticated
  using (bucket_id = 'delivery-files' and (storage.foldername(name))[1] = public.my_business_id()::text);
drop policy if exists "delivery files insert" on storage.objects;
create policy "delivery files insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'delivery-files' and (storage.foldername(name))[1] = public.my_business_id()::text);
drop policy if exists "delivery files delete" on storage.objects;
create policy "delivery files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'delivery-files' and (storage.foldername(name))[1] = public.my_business_id()::text);
