-- TEST FIXTURE ONLY. "Today" is 2026-12-12. Two businesses, to check isolation.
insert into auth.users (id, raw_user_meta_data) values
 ('11111111-1111-1111-1111-111111111111', '{"business_name":"Alpha Stores"}'),
 ('22222222-2222-2222-2222-222222222222', '{"business_name":"Beta Ventures"}');
do $$
declare a uuid; b uuid; rice uuid; oil uuid; soap uuid; o uuid;
begin
  select id into a from businesses where owner_id = '11111111-1111-1111-1111-111111111111';
  select id into b from businesses where owner_id = '22222222-2222-2222-2222-222222222222';
  insert into products (business_id,name,price,cost_price,stock,reorder_at,created_at) values (a,'Rice',1000,700,10,5,'2026-08-01') returning id into rice;
  insert into products (business_id,name,price,cost_price,stock,reorder_at,created_at) values (a,'Oil',500,480,50,5,'2026-08-01') returning id into oil;
  insert into products (business_id,name,price,cost_price,stock,reorder_at,created_at) values (a,'Soap',200,0,30,5,'2026-08-01') returning id into soap;

  -- December: 3 rice orders (10 each) = 30,000 sales, 21,000 cost.
  for i in 1..3 loop
    insert into orders (business_id,customer_name,total,cost_total,created_at) values (a,'Ada',10000,7000,make_timestamptz(2026,12,i+1,12,0,0,'Africa/Lagos')) returning id into o;
    insert into order_items (business_id,order_id,product_id,name,qty,unit_price,unit_cost) values (a,o,rice,'Rice',10,1000,700);
    if i = 1 then insert into payments (business_id,order_id,amount,method,paid_at) values (a,o,10000,'cash','2026-12-02 13:00+01'); end if;
    if i = 2 then insert into payments (business_id,order_id,amount,method,paid_at) values (a,o,4000,'pos','2026-12-03 13:00+01'); end if;
  end loop;
  -- 00:30 Lagos on 1 Dec is still 30 Nov in UTC; it must count in December.
  insert into orders (business_id,customer_name,total,cost_total,created_at) values (a,'Bola',2000,0,'2026-11-30 23:30+00') returning id into o;
  insert into order_items (business_id,order_id,product_id,name,qty,unit_price,unit_cost) values (a,o,soap,'Soap',10,200,0);
  -- Cancelled order with a deposit: not a sale, not received cash, not owed.
  insert into orders (business_id,customer_name,status,total,cost_total,created_at) values (a,'Chi','cancelled',5000,3500,'2026-12-05 12:00+01') returning id into o;
  insert into payments (business_id,order_id,amount,method,paid_at) values (a,o,1500,'cash','2026-12-05 12:00+01');
  -- November (same days 1-12): rice 50 units = 50,000 sales, 35,000 cost, fully paid.
  insert into orders (business_id,customer_name,total,cost_total,created_at) values (a,'Dan',50000,35000,'2026-11-08 12:00+01') returning id into o;
  insert into order_items (business_id,order_id,product_id,name,qty,unit_price,unit_cost) values (a,o,rice,'Rice',50,1000,700);
  insert into payments (business_id,order_id,amount,method,paid_at) values (a,o,50000,'bank_transfer','2026-11-08 12:00+01');
  insert into expenses (business_id,label,amount,spent_on) values
   (a,'Rent',4000,'2026-12-01'), (a,'Transport',1000,'2026-12-04'), (a,'transport ',500,'2026-12-06'), (a,'Rent',3000,'2026-11-01');
  -- Other business: must never appear in Alpha's figures.
  insert into orders (business_id,customer_name,total,cost_total,created_at) values (b,'SECRET-BETA',999999,1,'2026-12-03 12:00+01');
  insert into expenses (business_id,label,amount,spent_on) values (b,'SECRET-BETA',888888,'2026-12-03');
end $$;
