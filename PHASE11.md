# Phase 11: buyer email and automatic tracking email, report a shop, Verified badge

## Set up, in this order
1. Supabase > SQL Editor: run `supabase/phase11_trust_tracking.sql` in 3 pieces (PIECE 1 to 3), each in a new empty tab.
   It changes your current store functions in place, so the phase 8 order-safety rules and the phase 10 lock stay.
2. Supabase > Edge Functions > `notify-order`: paste the new code (Verify JWT stays OFF).
   Optional secret `ADMIN_EMAIL`: where shop reports are emailed. If missing, they go to `MAIL_FROM`.
3. Upload the project, run Unzip, make a small commit so it builds.

## Check
- Shop page: an optional Email field. After the seller confirms a delivery, that buyer gets the tracking link by email, once.
- Every shop page has "Report this shop". Reports are saved in Supabase > Table Editor > `shop_reports`, and emailed to you.
- Settings > Get verified: the seller sends a photo, address and location. You review it, then in Supabase run:
      update public.businesses set verified = true where store_slug = 'THE-SHOP-LINK-NAME';
  Verified shops show a badge and appear first in the Market. A seller can never switch it on for themselves.
  To remove it: set `verified = false`. To hide a bad shop from the Market: set `market_listed = false`, or `store_enabled = false`.

## Not done
- Pay on delivery, live rider location, reviews and ratings.
- Reports have no screen in the app yet: you read them in the Supabase Table Editor.

## Fix
Run `supabase/phase11_fix.sql` once. A verified shop that changes its name or checked details loses the badge until you check it again. Check `shop_reports` in Supabase too: after 10 in an hour they are saved without an email.
