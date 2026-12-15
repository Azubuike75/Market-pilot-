-- MarketPilot Phase 2: business intelligence.
-- Run AFTER schema.sql, in Supabase -> SQL Editor. Safe to run again.
-- Adds one read-only function. No new tables, no changes to existing data or policies.
--
-- Isolation: it is SECURITY INVOKER (Row Level Security applies) and also filter on
-- my_business_id(). Days, weeks and months are Nigerian time (Africa/Lagos).

-- Everything the insights pages, reports and assistant use, as one consistent snapshot.
create or replace function public.mp_insights(p_today date default ((now() at time zone 'Africa/Lagos')::date))
returns jsonb
language sql stable security invoker
set search_path = public
as $$
  with me as (select public.my_business_id() as biz),
  d as (
    select p_today as today,
           date_trunc('week', p_today)::date as week0,
           date_trunc('month', p_today)::date as month0
  ),
  -- Each period is compared with the same number of days immediately before it in the calendar.
  periods (key, f, t, pf, pt) as (
    select 'this_week', week0, today, week0 - 7, today - 7 from d
    union all
    select 'this_month', month0, today, (month0 - interval '1 month')::date,
           least((month0 - interval '1 month')::date + (today - month0), month0 - 1) from d
    union all
    select 'last_month', (month0 - interval '1 month')::date, month0 - 1,
           (month0 - interval '2 month')::date, (month0 - interval '1 month')::date - 1 from d
    union all
    select 'last_30', today - 29, today, today - 59, today - 30 from d
  ),
  ord as (
    select o.*, (o.created_at at time zone 'Africa/Lagos')::date as day
    from orders o, me where o.business_id = me.biz
  ),
  live as (select * from ord where status <> 'cancelled'),
  lines as materialized (
    select i.product_id, i.name, i.qty, i.qty * i.unit_price as revenue,
           case when i.unit_cost > 0 then i.qty * (i.unit_price - i.unit_cost) end as profit,
           l.id as order_id, l.day
    from order_items i join live l on l.id = i.order_id, me
    where i.business_id = me.biz
  ),
  exp as (select x.* from expenses x, me where x.business_id = me.biz),
  prod as (select p.* from products p, me where p.business_id = me.biz),
  -- Current products, plus anything sold that has since been deleted (matched by name).
  items as (
    select p.id::text as key, p.id, p.name, true as active, p.price, p.cost_price, p.stock, p.reorder_at,
           (p.created_at at time zone 'Africa/Lagos')::date as added
    from prod p
    union all
    select distinct 'deleted:' || name, null::uuid, name, false, null::numeric, null::numeric,
           null::int, null::int, null::date
    from lines where product_id is null
  ),
  item_lines as (
    select coalesce(product_id::text, 'deleted:' || name) as key, * from lines
  ),
  by_day as materialized (
    select key, day, sum(qty) as qty, sum(revenue) as revenue, sum(profit) as profit,
           sum(revenue) filter (where profit is null) as uncosted
    from item_lines group by key, day
  ),
  recent as (
    select l.key,
           sum(qty) filter (where day between d.today - 29 and d.today) as units_30,
           sum(qty) filter (where day between d.today - 59 and d.today - 30) as units_prev_30,
           min(day) as first_sold, max(day) as last_sold
    from by_day l, d group by l.key
  ),
  counts as (
    select l.key, count(distinct order_id) as sales_30
    from item_lines l, d where day between d.today - 29 and d.today group by l.key
  ),
  by_period as (
    select l.key, pr.key as period,
           coalesce(sum(qty) filter (where day between pr.f and pr.t), 0) as units,
           coalesce(sum(revenue) filter (where day between pr.f and pr.t), 0) as revenue,
           coalesce(sum(profit) filter (where day between pr.f and pr.t), 0) as profit,
           coalesce(sum(profit) filter (where day between pr.pf and pr.pt), 0) as prev_profit,
           coalesce(sum(uncosted) filter (where day between pr.f and pr.t), 0) as uncosted
    from by_day l cross join periods pr group by l.key, pr.key
  ),
  product_periods as (
    select i.key, jsonb_object_agg(pr.key, jsonb_build_object(
      'units', coalesce(c.units, 0), 'revenue', coalesce(c.revenue, 0), 'profit', coalesce(c.profit, 0),
      'prev_profit', coalesce(c.prev_profit, 0), 'uncosted', coalesce(c.uncosted, 0))) as periods
    from items i cross join periods pr
    left join by_period c on c.key = i.key and c.period = pr.key
    group by i.key
  ),
  stats as (
    select i.*, least(i.added, r.first_sold) as first_day,
           coalesce(r.units_30, 0) as units_30, coalesce(r.units_prev_30, 0) as units_prev_30,
           coalesce(c.sales_30, 0) as sales_30, r.last_sold
    from items i
    left join recent r on r.key = i.key
    left join counts c on c.key = i.key
  ),
  vel as (
    select s.*,
      (d.today - s.first_day + 1) as age_days,
      least(30, d.today - s.first_day + 1) as observed_days,
      s.units_30::numeric / nullif(least(30, d.today - s.first_day + 1), 0) as daily
    from stats s, d
  ),
  judged as (
    select v.*,
      (v.observed_days >= 14 and v.sales_30 >= 3) as enough_history,
      case when v.active and v.cost_price > 0 and v.price > 0
           then round((v.price - v.cost_price) * 100 / v.price, 1) end as margin_pct
    from vel v
  ),
  product_json as (
    select jsonb_agg(
      jsonb_build_object(
        'key', j.key, 'name', j.name, 'active', j.active,
        'price', j.price, 'cost_price', j.cost_price, 'stock', j.stock, 'reorder_at', j.reorder_at,
        'margin_pct', j.margin_pct, 'units_30', j.units_30, 'units_prev_30', j.units_prev_30,
        'sales_30', j.sales_30, 'last_sold', j.last_sold, 'observed_days', j.observed_days,
        'days_left', case when j.active and j.enough_history and j.daily > 0 then floor(j.stock / j.daily) end,
        'needs_restock', coalesce(j.active and (j.stock <= j.reorder_at
             or (j.enough_history and j.daily > 0 and j.stock / j.daily <= 14)), false),
        -- Target: 21 days of sales plus the owner's reorder level as a safety buffer.
        'suggested_qty', case when j.active and j.enough_history
             and (j.stock <= j.reorder_at or (j.daily > 0 and j.stock / j.daily <= 14))
             then greatest(ceil(j.daily * 21) + j.reorder_at - j.stock, 0) end,
        'declining', coalesce(j.active and j.age_days >= 60 and j.units_prev_30 >= 5
             and j.units_30 <= j.units_prev_30 * 0.7, false),
        'no_recent_sales', coalesce(j.active and j.age_days >= 30 and j.stock > 0 and j.units_30 = 0, false),
        'price_flag', case
             when not j.active then null
             when j.cost_price = 0 then 'no_cost'
             when j.price <= j.cost_price then 'loss'
             when j.margin_pct < 10 then 'thin' end,
        'periods', (select pp.periods from product_periods pp where pp.key = j.key)
      ) order by j.name
    ) as v
    from judged j
  ),
  paid as materialized (
    select p.order_id, p.amount, (p.paid_at at time zone 'Africa/Lagos')::date as day, o.status
    from payments p join ord o on o.id = p.order_id, me
    where p.business_id = me.biz
  ),
  -- One row per source record, reduced to one row per day.
  ledger as materialized (
    select day, sum(sales) as sales, sum(orders) as orders, sum(cogs) as cogs, sum(expenses) as expenses,
           sum(received) as received, sum(on_cancelled) as on_cancelled, sum(uncosted) as uncosted
    from (
      select day, total as sales, 1 as orders, cost_total as cogs, 0 as expenses, 0 as received, 0 as on_cancelled, 0 as uncosted from live
      union all
      select spent_on, 0, 0, 0, amount, 0, 0, 0 from exp
      union all
      select day, 0, 0, 0, 0, case when status <> 'cancelled' then amount else 0 end,
             case when status = 'cancelled' then amount else 0 end, 0 from paid
      union all
      select day, 0, 0, 0, 0, 0, 0, revenue from lines where profit is null
    ) x
    group by day
  ),
  -- Every date range that needs totals: periods, their comparisons, 8 weeks and 12 months.
  ranges (kind, key, f, t) as (
    select 'current', key, f, t from periods
    union all
    select 'previous', key, pf, pt from periods
    union all
    select 'week', n::text, week0 - 7 * n, least(week0 - 7 * n + 6, today) from d, generate_series(0, 7) n
    union all
    select 'month', n::text, (month0 - make_interval(months => n))::date,
           least((month0 - make_interval(months => n - 1))::date - 1, today)
    from d, generate_series(0, 11) n
  ),
  totals as (
    select r.kind, r.key, r.f, jsonb_build_object(
      'from', r.f, 'to', r.t,
      'sales', coalesce(sum(l.sales), 0), 'orders', coalesce(sum(l.orders), 0), 'cogs', coalesce(sum(l.cogs), 0),
      'gross_profit', coalesce(sum(l.sales - l.cogs), 0),
      'expenses', coalesce(sum(l.expenses), 0),
      'net_profit', coalesce(sum(l.sales - l.cogs - l.expenses), 0),
      'received', coalesce(sum(l.received), 0),
      'received_on_cancelled', coalesce(sum(l.on_cancelled), 0),
      'uncosted_sales', coalesce(sum(l.uncosted), 0)) as v
    from ranges r left join ledger l on l.day between r.f and r.t
    group by r.kind, r.key, r.f, r.t
  ),
  period_json as (
    select jsonb_object_agg(pr.key, jsonb_build_object(
      'current', (select v from totals x where x.kind = 'current' and x.key = pr.key),
      'previous', (select v from totals x where x.kind = 'previous' and x.key = pr.key),
      'expense_items', coalesce((
        select jsonb_agg(jsonb_build_object('label', g.label, 'amount', g.cur, 'previous', g.prev)
                         order by g.cur desc, g.prev desc)
        from (
          select min(trim(label)) as label,
                 coalesce(sum(amount) filter (where spent_on between pr.f and pr.t), 0) as cur,
                 coalesce(sum(amount) filter (where spent_on between pr.pf and pr.pt), 0) as prev
          from exp
          where spent_on between pr.f and pr.t or spent_on between pr.pf and pr.pt
          group by lower(trim(label))
        ) g), '[]'::jsonb)
    )) as v
    from periods pr
  ),
  trend_weeks as (select jsonb_agg(v order by f) as v from totals where kind = 'week'),
  trend_months as (select jsonb_agg(v order by f) as v from totals where kind = 'month'),
  balances as (
    select l.customer_name, l.customer_phone, l.day, l.total - coalesce(p.amount, 0) as balance
    from live l
    left join (select order_id, sum(amount) as amount from paid group by order_id) p on p.order_id = l.id
  ),
  debtors as (
    select min(trim(customer_name)) as name, sum(balance) as balance, count(*) as orders, min(day) as oldest
    from balances where balance > 0
    group by lower(trim(customer_name)), coalesce(customer_phone, '')
  )
  select jsonb_build_object(
    'today', d.today,
    'business', (select name from businesses b, me where b.id = me.biz),
    'first_record', least((select min(day) from ord), (select min(spent_on) from exp)),
    'periods', (select v from period_json),
    'weeks', (select v from trend_weeks),
    'months', (select v from trend_months),
    'products', coalesce((select v from product_json), '[]'::jsonb),
    'outstanding', jsonb_build_object(
      'total', coalesce((select sum(balance) from debtors), 0),
      'customers', coalesce((select jsonb_agg(to_jsonb(x) order by x.balance desc) from debtors x), '[]'::jsonb)),
    'cancelled_with_payments', coalesce((select sum(amount) from paid where status = 'cancelled'), 0)
  )
  from d
$$;

-- Remove the helper from an earlier draft, if present.
drop function if exists public.mp_totals(date, date);

revoke all on function public.mp_insights(date) from public, anon;
grant execute on function public.mp_insights(date) to authenticated;
