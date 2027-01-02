# Phase 13: Transportation Centre (booking records) and sitemap

MarketPilot does not book or pay couriers. You book the courier yourself, then record it here.
Booking recorded, courier paid and delivery completed are three separate statuses.

Run `supabase/phase13_transport_booking.sql` in 2 pieces (new SQL tab for each). Safe to run again.

Added to each delivery: booking reference, booking recorded, courier phone, rider/driver name and phone, pickup address,
courier tracking link, courier waybill file (private, photo or PDF up to 3 MB), part payments with a balance.
Not built on purpose: in-app booking, MarketPilot-funded shipments, automatic courier payments, courier wallets, courier APIs.

Sitemap: `scripts/postbuild.mjs` now always writes `sitemap.xml` and `robots.txt` (default address
https://market-pilot.myth-e07.workers.dev, or `SITE_URL` if set).

Tests: `node --test tests/*.test.mjs`, `bash tests/run-db13.sh` (and `LOCK=1 bash tests/run-db13.sh`).

## Clear money labels and records check
- "Total sales" is now "Order value" (what customers agreed to pay, paid or not). "Cash received" is payments actually recorded.
  The dashboard shows both. No SQL needed for this part.
- Payments page warns when records do not agree (overpaid order, cash on a cancelled order, payment with no order).
- Tests: `tests/delivery.test.mjs` checks order value = cash received + owed, delivery fees received + not received = charged,
  courier paid + owed = courier cost, and that delivery never changes order value.

## Phase 14: price-check limits
Run `supabase/phase14_quote_limits.sql` once, then redeploy the Worker with the new `worker/share.js`.
Each seller gets 20 courier price checks a day and all sellers together 300 (change with Worker settings QUOTE_DAILY_LIMIT and QUOTE_GLOBAL_LIMIT).
The same route (same addresses, weight and declared value) asked within 30 minutes is answered from a cache and costs nothing.
The Worker reads the destination and declared value from the seller's own delivery and order (using their login), so sellers can only quote for their own business.

## Phase 15: referrals
Run `supabase/phase15_referrals.sql` once. Every 10 real shops a seller brings earns 30 days of Starter, free (Settings, "Refer and earn").
A shop counts when its owner confirmed their email and it has 3+ products and 3+ orders. Rewards wait while the seller is on a plan above Starter.
Change the rules or switch it off in the Supabase table `referral_settings` (enabled, needed, reward_days, min_products, min_orders).
Test: `bash tests/run-db13.sh`.
