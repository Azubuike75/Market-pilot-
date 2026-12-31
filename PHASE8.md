# Phase 8: order safety, Promos, featured adverts, WhatsApp messages

## Set up, in this order
1. Supabase > SQL Editor: run `supabase/phase8_safety_promos.sql` in 5 pieces (PIECE 1 to 5), each in a new empty tab.
2. Make yourself admin (your login email):
       insert into public.platform_admins select id from auth.users where email = 'YOUR-EMAIL';
3. Supabase > Edge Functions: redeploy `paystack-billing` (Verify JWT as before) and `paystack-webhook` (Verify JWT OFF) with the new code.
4. Upload the project, run Unzip, make a small commit so it builds.

Do not run schema.sql or phases 4 to 7 again afterwards: they put the old rules back. If you must, run phase 8 again after.

## Check
- Place a store order: it shows "Waiting for you". Tap Accept.
- Post an advert, approve it under Promos, feature it with a Paystack TEST key first.
- Open an order with a phone number: WhatsApp receipt and Debt reminder.

## What changed
- Store orders take stock only when accepted (or paid, packed, delivery confirmed). Waiting orders do not count towards the monthly limit.
- Orders and order items can no longer be edited or deleted directly.
- Promos: adverts need your approval and last 30 days.
- Featured: N1,000 for 7 days. Enterprise gets 10 free every 30 days (`free_feature_cap` in the SQL; also the text in `src/data/content.js`).

## Not done yet
- No CAPTCHA on the store or adverts.
- Plan locks on analytics and low-stock alerts.
- Waiting orders still show in sales figures until accepted or cancelled.
- Manual stock edits are not logged.
- Check with ARCON about advert approval.

## Also in this update (no SQL needed)
- Customers page: history, amounts owed, call and WhatsApp. Built from the latest 1,000 orders.
- Installable app: open the site in Chrome > menu > Add to Home screen / Install app. It does not record sales offline.
