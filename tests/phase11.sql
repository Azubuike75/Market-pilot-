-- Database checks for phase 11 (buyer email, reports, Verified). Any failed assert stops the run.
\set ON_ERROR_STOP 1
do $$
declare
  p uuid; o uuid; r uuid; locked boolean; alpha uuid; beta uuid;
  sig regprocedure := 'public.place_store_order(text,text,text,text,text,text,text,jsonb,text)'::regprocedure;
begin
  select id into alpha from public.businesses where name = 'Alpha';
  select id into p from public.products where business_id = alpha limit 1;
  locked := not has_function_privilege('anon', sig, 'execute');
  assert has_function_privilege('service_role', sig, 'execute'), 'service_role can place orders';
  assert not has_function_privilege('authenticated', sig, 'execute') = locked, 'ACL carried over from the old function';
  assert to_regprocedure('public.place_store_order(text,text,text,text,text,text,text,jsonb)') is null, 'old signature dropped';
  -- place orders as the caller the Worker would use (service_role) when locked, otherwise as anon
  execute case when locked then 'set local role service_role' else 'set local role anon' end;
  assert (public.place_store_order('alpha','Tolu Bello','08033334444','12 Ring Rd, Asaba','','','', jsonb_build_array(jsonb_build_object('product_id',p,'qty',1)), 'Tolu@Mail.com')->>'order_ref') is not null, 'order with email placed';
  begin perform public.place_store_order('alpha','Bad Mail','08037778888','3 Rd, Asaba','','','', jsonb_build_array(jsonb_build_object('product_id',p,'qty',1)), 'not-an-email'); assert false, 'bad email accepted'; exception when raise_exception then assert sqlerrm like 'Enter a valid email%', 'bad email message: ' || sqlerrm; end;
  perform public.place_store_order('alpha','Ngozi Eze','08035556666','3 Rd, Asaba','','','', jsonb_build_array(jsonb_build_object('product_id',p,'qty',1)));
  reset role;
  assert (select customer_email from public.orders where customer_name = 'Tolu Bello') = 'tolu@mail.com', 'email stored lowercase';
  assert (select customer_email from public.orders where customer_name = 'Ngozi Eze') is null, 'email optional';
  assert (select not stock_held from public.orders where customer_name = 'Tolu Bello'), 'phase 8 rule kept: store order waits, no stock taken';
  -- reports
  execute 'set local role anon';
  r := public.report_shop('alpha','not_delivered','I paid but nothing came','08033334444','mp-abc123');
  assert r is not null, 'report saved';
  begin perform public.report_shop('alpha','bogus','hello there',''); assert false; exception when raise_exception then null; end;
  begin perform public.report_shop('alpha','scam','hi',''); assert false; exception when raise_exception then null; end;
  begin perform public.report_shop('nope','scam','this is a scam shop',''); assert false; exception when raise_exception then null; end;
  begin perform count(*) from public.shop_reports; assert false, 'anon read reports'; exception when insufficient_privilege then null; end;
  begin perform public.report_shop('alpha','other','another report','0803'); perform public.report_shop('alpha','other','another report','0803'); perform public.report_shop('alpha','other','another report','0803'); perform public.report_shop('alpha','other','another report','0803'); assert false, 'contact limit'; exception when raise_exception then assert sqlerrm like 'You have already%', 'contact limit message'; end;
  reset role;
  assert (select order_ref from public.shop_reports where id = r) = 'MP-ABC123', 'order ref saved uppercase';
  -- Verified guard
  perform set_config('app.uid', 'a0000000-0000-0000-0000-000000000001', false);
  execute 'set local role authenticated';
  update public.businesses set verified = true, verify_address = '1 Main St', verify_lat = 6.2, verify_lng = 6.7, verify_requested_at = now() where id = alpha;
  assert not (select verified from public.businesses where id = alpha), 'seller cannot verify themselves';
  assert (select verify_requested_at is not null from public.businesses where id = alpha), 'seller can request';
  begin update public.businesses set verify_lat = 999 where id = alpha; assert false, 'lat'; exception when check_violation then null; end;
  reset role;
  perform set_config('app.uid', '', false);
  update public.businesses set verified = true where id = alpha;
  assert (select verified from public.businesses where id = alpha), 'platform owner can verify';
  -- public functions show it
  update public.businesses set market_listed = true where id = alpha;
  update public.products set stock = 5 where id = p;
  execute 'set local role anon';
  assert (public.get_store('alpha')->>'verified')::boolean, 'get_store verified';
  assert jsonb_array_length(public.get_store('alpha')->'products') > 0, 'get_store still has products';
  assert (public.get_market('','') -> 'stores' -> 0 ->> 'verified')::boolean, 'market store verified';
  assert (public.get_market('','') -> 'products' -> 0 ->> 'verified')::boolean, 'market product verified';
  reset role;
  raise notice 'locked=%', locked;
end $$;
\echo PHASE11 OK
