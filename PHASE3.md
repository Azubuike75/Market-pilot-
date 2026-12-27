# MarketPilot Phase 3: Paystack subscriptions and plan limits

Pay once per month. Each payment gives 30 days of a paid plan, then the account returns to Free. There is no automatic renewal.

## Turn it on (test mode)

1. **Database.** Supabase -> SQL Editor -> new empty query -> paste `supabase/phase3_billing.sql` -> Run.
   Adds `subscriptions`, `billing_payments`, `my_billing()`, the plan-limit checks and `activate_paid()`.
   Nothing existing is changed. Safe to run twice.
2. **Edge Function.** Supabase -> Edge Functions -> Deploy a new function -> name it exactly `paystack-billing`
   -> paste `supabase/functions/paystack-billing/index.ts` -> Deploy. Leave "Verify JWT" on.
3. **Secrets.** Edge Functions -> Secrets:
   - `PAYSTACK_SECRET_KEY` = your `sk_test_...` key
   - `SITE_URL` = `https://market-pilot.myth-e07.workers.dev` (no slash at the end)
   Supabase adds the other keys by itself. You never paste a Supabase secret key anywhere.
4. **Remove the Paystack keys from Cloudflare.** Nothing there uses them.
5. Publish the site. Open **Billing**.

## Going live later
Replace `PAYSTACK_SECRET_KEY` with the `sk_live_...` key. The page drops its "Test mode" notice by itself.

## How a payment works
1. **Billing** -> Pay. The browser asks the function to start a payment. The function sets the price (never the browser), saves a pending record and opens Paystack.
2. The customer pays on Paystack and comes back to Billing.
3. The function asks Paystack whether the payment succeeded and whether the amount and currency match what was saved. Only then does it activate the plan.
4. If the customer closes the page too early, the next visit to Billing confirms any payment from the last 3 days. A **Check my payment** button appears while one is pending.

## Limits (enforced in the database, not only on screen)
| Plan | Products | Orders per month |
|---|---|---|
| Free | 25 | 50 |
| Starter (₦3,000) | 200 | unlimited |
| Business (₦7,500) | unlimited | unlimited |
| Professional (₦15,000) | unlimited | unlimited |

- Existing data is never deleted. Over the limit, only adding new items is refused, with a message pointing to Billing.
- Cancelled orders do not count towards the monthly limit. The month follows Lagos time.
- Changing plan starts 30 days from the new payment. Days left on the old plan are not carried over.
- Team logins and branches are not built, so "users" and "branches" in the plan lists are not enforced. The Billing page says so.

## Giving an account a plan by hand (for example, your own)
In the SQL Editor, replace the email:
```sql
insert into public.subscriptions (business_id, plan, current_period_end)
select b.id, 'professional', now() + interval '365 days'
from public.businesses b join auth.users u on u.id = b.owner_id where u.email = 'you@example.com'
on conflict (business_id) do update set plan = excluded.plan, current_period_end = excluded.current_period_end;
```

## Not included
Automatic monthly card renewal, Paystack webhooks, invoices and receipts by email, refunds. Refunds are done in the Paystack dashboard.
