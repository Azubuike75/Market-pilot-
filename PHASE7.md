# Phase 7: Enterprise plan, branches, data export

Run `supabase/phase7_enterprise_branches.sql` (4 pieces, each in a new empty tab) after phase 6.
Then **redeploy the `paystack-billing` function** with the new code (it now knows the Enterprise price, 25,000).

## Enterprise
- New paid plan, N25,000 for 30 days: unlimited logins, unlimited branches, everything in Professional. Price is decided on the server, same as the other plans.
- Logins: Free 1, Starter 2, Business 5, Professional 15, Enterprise unlimited. Branches: Professional 3, Enterprise unlimited, other plans none.

## Branches (Settings > Branches, report under Branches)
- Owner adds branches. Orders can be assigned to a branch when created or later from the order. Payments and deliveries follow their order.
- Invite staff "Branch only": they see only that branch's orders, payments, items and deliveries. They cannot see company expenses, Insights, Assistant, Billing, settings or the team.
- The Branches page shows orders, sales, received and owed per branch (last 30 days or all time). Cancelled orders are ignored.
- **Stock is shared across all branches** (one stock count per product). Per-branch stock is not included.
- Online-store orders start with no branch. The owner assigns them.
- Deleting a branch is blocked while staff are assigned to it. Its orders stay, as "No branch".

## Data export (Professional and Enterprise)
- Settings > Export your data: Orders, Products, Payments, Expenses as CSV, made in the browser. Latest 1,000 orders and payments.
- Cells starting with = + - @ are prefixed with a quote so spreadsheets never run them as formulas.

## If something breaks after piece 2 (rollback of the order access rules)
```sql
drop policy if exists "own orders" on public.orders;
create policy "own orders" on public.orders for all to authenticated
  using (business_id = public.my_business_id()) with check (business_id = public.my_business_id());
drop policy if exists "own order items" on public.order_items;
create policy "own order items" on public.order_items for all to authenticated
  using (business_id = public.my_business_id()) with check (business_id = public.my_business_id());
drop policy if exists "own payments" on public.payments;
create policy "own payments" on public.payments for all to authenticated
  using (business_id = public.my_business_id()) with check (business_id = public.my_business_id());
drop policy if exists "own deliveries" on public.deliveries;
create policy "own deliveries" on public.deliveries for all to authenticated
  using (business_id = public.my_business_id()) with check (business_id = public.my_business_id());
drop policy if exists "own expenses" on public.expenses;
create policy "own expenses" on public.expenses for all to authenticated
  using (business_id = public.my_business_id()) with check (business_id = public.my_business_id());
```
