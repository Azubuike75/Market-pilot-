-- Database checks for phase 13 (courier booking record, part payments). Any failed assert stops the run.
\set ON_ERROR_STOP 1
do $$
declare alpha uuid; o uuid; d uuid; d2 uuid;
begin
  select id into alpha from public.businesses where name = 'Alpha';
  insert into public.orders (business_id, customer_name, total, status) values (alpha, 'Transport Test', 5000, 'new') returning id into o;
  insert into public.deliveries (business_id, order_id, recipient_name, recipient_phone, address, delivery_fee, courier_name, rider_cost, status)
    values (alpha, o, 'Ada', '08030000000', '1 Road', 3000, 'GIG', 2000, 'awaiting_dispatch') returning id into d;
  assert (select booking_ref = '' and booked_at is null and rider_paid_amount is null and driver_phone = '' from public.deliveries where id = d), 'defaults';

  -- record booking, driver and courier contact
  update public.deliveries set booking_ref = 'GIG-778', booked_at = now(), driver_name = 'Musa', driver_phone = '0801', courier_phone = '0802', pickup_address = 'Shop 4', courier_tracking_url = 'https://gig.example/t/778' where id = d;
  assert (select booked_at is not null and status = 'awaiting_dispatch' and not rider_paid from public.deliveries where id = d), 'booking recorded without changing delivery status or payment';

  -- part payment: rider_paid stays false until the whole cost is paid
  update public.deliveries set rider_paid_amount = 500 where id = d;
  assert (select not rider_paid from public.deliveries where id = d), 'part paid is not paid';
  update public.deliveries set rider_paid_amount = 2000 where id = d;
  assert (select rider_paid from public.deliveries where id = d), 'full amount sets rider_paid';
  -- the old checkbox still works both ways
  update public.deliveries set rider_paid = false where id = d;
  assert (select rider_paid_amount is null and not rider_paid from public.deliveries where id = d), 'unticking clears the amount';
  update public.deliveries set rider_paid = true where id = d;
  assert (select rider_paid_amount = 2000 from public.deliveries where id = d), 'ticking paid sets the full amount';
  -- marking delivered does not pay the courier
  update public.deliveries set rider_paid = false where id = d;
  update public.deliveries set status = 'delivered' where id = d;
  assert (select not rider_paid and booked_at is not null from public.deliveries where id = d), 'delivered is not paid';

  -- bad values are refused
  begin update public.deliveries set rider_paid_amount = -1 where id = d; assert false, 'negative payment accepted'; exception when check_violation then null; end;
  begin update public.deliveries set courier_tracking_url = 'javascript:alert(1)' where id = d; assert false, 'unsafe link accepted'; exception when check_violation then null; end;
  begin update public.deliveries set booking_ref = repeat('x', 61) where id = d; assert false, 'long ref accepted'; exception when check_violation then null; end;

  -- failed delivery handed to another courier: the earlier attempt keeps its payment, booking resets
  update public.deliveries set status = 'failed', rider_paid_amount = 700 where id = d;
  update public.deliveries set courier_name = 'DHL' where id = d;
  assert (select jsonb_array_length(past_attempts) = 1 and (past_attempts->0->>'reference') = 'GIG-778' and (past_attempts->0->>'paid_amount')::numeric = 700 and (past_attempts->0->>'cost')::numeric = 2000 from public.deliveries where id = d), 'earlier attempt archived with reference and part payment';
  assert (select rider_paid_amount is null and booked_at is null and booking_ref = '' and not rider_paid from public.deliveries where id = d), 'new courier starts unbooked and unpaid';

  -- storage bucket is private with a size and type limit, and has three policies
  assert (select not public and file_size_limit = 3145728 from storage.buckets where id = 'delivery-files'), 'bucket private and limited';
  assert (select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'delivery files%') = 3, 'three file policies';
end $$;
\echo PHASE13 OK

-- phase 14: daily price-check limits
do $$
declare u uuid := gen_random_uuid(); v uuid := gen_random_uuid();
begin
  assert public.take_quote_slot(u, 2, 3) = 'ok', 'first';
  assert public.take_quote_slot(u, 2, 3) = 'ok', 'second';
  assert public.take_quote_slot(u, 2, 3) = 'user_limit', 'seller limit';
  assert (select n from public.quote_usage where who = 'all' and day = (now() at time zone 'Africa/Lagos')::date) = 2, 'refused check gives back the shared slot';
  assert public.take_quote_slot(v, 2, 3) = 'ok', 'other seller still served';
  assert public.take_quote_slot(v, 2, 3) = 'global_limit', 'shared daily limit';
  assert not has_function_privilege('authenticated', 'public.take_quote_slot(uuid,integer,integer)', 'execute'), 'sellers cannot call it';
  assert has_function_privilege('service_role', 'public.take_quote_slot(uuid,integer,integer)', 'execute'), 'worker can';
end $$;
\echo PHASE14 OK
