-- Database checks for phase 8. Any failed assert stops the run.
\set ON_ERROR_STOP 1
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
 ('a0000000-0000-0000-0000-000000000001','a@x.co',now(),'{"business_name":"Alpha"}'),
 ('b0000000-0000-0000-0000-000000000002','b@x.co',now(),'{"business_name":"Beta"}');
update public.businesses set store_slug='alpha', store_enabled=true where name='Alpha';
insert into public.products (business_id,name,price,cost_price,stock) select id,'Rice',1000,700,10 from public.businesses where name='Alpha';
set app.uid = 'a0000000-0000-0000-0000-000000000001';
set role authenticated;
do $$
declare p uuid; o uuid; w uuid; ad uuid;
  procedure_ok boolean;
begin
  select id into p from products;
  -- manual order takes stock at once; cancel returns it
  o := create_order('Ada','', jsonb_build_array(jsonb_build_object('product_id',p,'qty',2)));
  assert (select stock from products) = 8, 'manual stock';
  perform set_order_status(o,'cancelled'); assert (select stock from products) = 10, 'manual cancel';
  -- store order waits
  perform place_store_order('alpha','Bola Ade','08031234567','12 Main Road','Delta','Asaba','', jsonb_build_array(jsonb_build_object('product_id',p,'qty',3)));
  select id into w from orders where source='store';
  assert (select stock from products) = 10, 'store order must not take stock';
  assert not (select stock_held from orders where id=w), 'unheld';
  perform set_order_status(w,'cancelled'); assert (select stock from products) = 10, 'cancel waiting adds nothing';
  perform place_store_order('alpha','Chi Obi','08039999999','12 Main Road','Delta','Asaba','', jsonb_build_array(jsonb_build_object('product_id',p,'qty',3)));
  select id into w from orders where source='store' and status='new';
  insert into payments (order_id,amount,method) values (w,500,'cash');
  assert (select stock from products) = 7 and (select stock_held from orders where id=w), 'payment holds';
  perform accept_store_order(w); assert (select stock from products) = 7, 'no double hold';
  perform set_order_status(w,'cancelled'); assert (select stock from products) = 10, 'held cancel returns';
  assert (my_billing()->>'orders_used')::int = 0, 'cancelled and waiting not counted';
  perform place_store_order('alpha','Dan Eze','08037777777','12 Main Road','Delta','Asaba','', jsonb_build_array(jsonb_build_object('product_id',p,'qty',1)));
  assert (my_billing()->>'orders_used')::int = 0, 'waiting not counted';
  -- direct edits are blocked
  begin update orders set total = 1; assert false, 'update allowed'; exception when insufficient_privilege then null; end;
  begin delete from orders; assert false, 'delete allowed'; exception when insufficient_privilege then null; end;
  begin delete from order_items; assert false, 'item delete allowed'; exception when insufficient_privilege then null; end;
  begin perform hold_stock(w); assert false, 'hold_stock exposed'; exception when insufficient_privilege then null; end;
  -- promos
  ad := submit_promo('Fresh rice','Clean local rice, 50kg bags.',45000,'','https://youtu.be/abc','08031234567','Asaba');
  assert jsonb_array_length(get_promos()->'adverts') = 0, 'pending must be hidden';
  begin perform submit_promo('Bad link','Some long description here',null,'','https://evil.example/x','08031234567',''); assert false, 'bad video';
  exception when raise_exception then null; end;
  begin perform admin_review(ad,true); assert false, 'non-admin approve'; exception when raise_exception then null; end;
  begin insert into platform_admins values (auth.uid()); assert false, 'self admin'; exception when insufficient_privilege then null; end;
end $$;
set app.uid = 'b0000000-0000-0000-0000-000000000002';
do $$ begin
  assert my_promos() = '[]'::jsonb, 'isolation';
end $$;
reset role;
insert into public.platform_admins values ('b0000000-0000-0000-0000-000000000002');
set role authenticated;
do $$ declare ad uuid; begin
  ad := (admin_promos()->0->>'id')::uuid;
  perform admin_review(ad,true);
  assert jsonb_array_length(get_promos()->'adverts') = 1, 'approved shows';
  assert get_promos()->'adverts'->0->>'whatsapp' = '2348031234567', 'number format';
  perform report_promo(ad,'fake item');
  assert jsonb_array_length(admin_promos()) = 1, 'report listed';
  perform admin_post_news('Welcome','Promos is now open to sellers.');
  assert jsonb_array_length(get_promos()->'news') = 1, 'news';
end $$;
\echo PHASE8 OK
reset role;
set app.uid = 'a0000000-0000-0000-0000-000000000001';
set role authenticated;
do $$ declare ad uuid; begin
  ad := (my_promos()->0->>'id')::uuid;
  assert my_free_features() = 0, 'free plan has none';
  begin perform feature_free(ad); assert false, 'free plan featured'; exception when raise_exception then null; end;
  begin perform activate_feature('x'); assert false, 'browser activation'; exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into public.subscriptions (business_id, plan, current_period_end) select id,'enterprise', now() + interval '30 days' from public.businesses where name='Alpha';
set role authenticated;
do $$ declare ad uuid; begin
  ad := (my_promos()->0->>'id')::uuid;
  assert my_free_features() = 10, 'ten free';
  for i in 1..10 loop perform feature_free(ad); end loop;
  assert my_free_features() = 0, 'used up';
  begin perform feature_free(ad); assert false, 'eleventh'; exception when raise_exception then null; end;
  assert (get_promos()->'adverts'->0->>'featured')::boolean, 'featured flag';
end $$;
reset role;
insert into public.promo_payments (business_id, promo_id, reference, amount_kobo) select business_id, id, 'pf_test', 100000 from public.promos limit 1;
set role service_role;
do $$ begin
  assert (activate_feature('pf_test')->>'activated')::boolean, 'paid';
  assert not (activate_feature('pf_test')->>'activated')::boolean, 'only once';
end $$;
reset role;
\echo PHASE8 FEATURE OK
