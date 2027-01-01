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
