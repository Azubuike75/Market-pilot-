-- Database checks for phase 15 referrals. Any failed assert stops the run.
\set ON_ERROR_STOP 1
do $$
declare r uuid := gen_random_uuid(); a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid(); old uuid := gen_random_uuid();
  rb uuid; ab uuid; bb uuid; cb uuid; code text; res jsonb; i int;
begin
  insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
    (r, 'r@x.com', now(), '{"business_name":"Referrer"}'), (a, 'a@x.com', now(), '{"business_name":"A"}'),
    (b, 'b@x.com', now(), '{"business_name":"B"}'), (c, 'c@x.com', null, '{"business_name":"C"}'), (old, 'o@x.com', now(), '{"business_name":"Old"}');
  select id, referral_code into rb, code from public.businesses where owner_id = r;
  select id into ab from public.businesses where owner_id = a; select id into bb from public.businesses where owner_id = b;
  select id into cb from public.businesses where owner_id = c;
  update public.businesses set created_at = now() - interval '10 days' where owner_id = old;
  assert code ~ '^[a-f0-9]{8}$', 'code made';
  update public.referral_settings set needed = 2;

  perform set_config('app.uid', a::text, false); set local role authenticated;
  assert public.claim_referral(code), 'A joins by code';
  assert not public.claim_referral(code), 'only once';
  perform set_config('app.uid', r::text, false);
  assert not public.claim_referral(code), 'not yourself';
  perform set_config('app.uid', old::text, false);
  assert not public.claim_referral(code), 'only a new shop can be referred';
  perform set_config('app.uid', b::text, false); assert public.claim_referral(upper(code)), 'B joins (code not case sensitive)';
  perform set_config('app.uid', c::text, false); assert public.claim_referral(code), 'C joins';
  perform set_config('app.uid', a::text, false);
  assert not public.claim_referral('nonsense'), 'bad code';
  reset role;

  -- nobody is real yet
  perform set_config('app.uid', r::text, false); set local role authenticated;
  res := public.my_referrals();
  assert (res->>'joined')::int = 3 and (res->>'qualified')::int = 0 and (res->>'rewards')::int = 0, 'joined but not qualified: ' || res::text;
  reset role;
  assert (select count(*) from public.subscriptions where business_id = rb and plan = 'starter') = 0, 'no reward yet';

  -- A and B become real (C never confirmed its email)
  for i in 1..3 loop
    insert into public.products (business_id, name, price, cost_price, stock, reorder_at) values (ab, 'P'||i, 100, 50, 5, 1), (bb, 'P'||i, 100, 50, 5, 1), (cb, 'P'||i, 100, 50, 5, 1);
    insert into public.orders (business_id, customer_name, total, status) values (ab, 'x', 100, 'new'), (bb, 'x', 100, 'new'), (cb, 'x', 100, 'new');
  end loop;
  set local role authenticated;
  res := public.my_referrals();
  reset role;
  assert (res->>'qualified')::int = 2 and (res->>'granted_now')::int = 1 and (res->>'rewards')::int = 1, 'two real shops earn one reward: ' || res::text;
  assert (select plan = 'starter' and current_period_end > now() + interval '29 days' from public.subscriptions where business_id = rb), 'starter for 30 days';
  set local role authenticated; res := public.my_referrals(); reset role;
  assert (res->>'granted_now')::int = 0 and (select count(*) from public.referral_rewards where business_id = rb) = 1, 'no double reward';
  assert (res->'referrals'->2->>'qualified') = 'false' and (res->'referrals'->2->'missing') @> '"confirm email"', 'C told what is missing';

  -- someone on a paid plan above Starter keeps the reward waiting
  update public.subscriptions set plan = 'business', current_period_end = now() + interval '20 days' where business_id = rb;
  update auth.users set email_confirmed_at = now() where id = c;
  update public.referral_settings set needed = 1;
  set local role authenticated; res := public.my_referrals(); reset role;
  assert (res->>'granted_now')::int = 0 and (res->>'waiting')::boolean, 'waits while on a higher plan';
  assert (select plan from public.subscriptions where business_id = rb) = 'business', 'higher plan untouched';

  -- switched off
  update public.subscriptions set plan = 'free', current_period_end = null where business_id = rb;
  update public.referral_settings set enabled = false;
  set local role authenticated; res := public.my_referrals(); reset role;
  assert (res->>'granted_now')::int = 0, 'switch off stops rewards';

  -- not readable or callable by the public
  assert not has_function_privilege('anon', 'public.my_referrals()', 'execute'), 'anon cannot call';
  update public.referral_settings set enabled = true, needed = 10;
end $$;
\echo PHASE15 OK
