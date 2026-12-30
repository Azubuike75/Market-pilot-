# Phase 4: online store and rider link

## What it does
- **Online store.** Settings > Online store. Pick a link name, add bank details, tick "Store is open". Customers open `/store?s=<link name>`, choose products, send an order. It appears in Orders with an "Online store" badge, stock goes down, and a draft delivery is created from the address they typed.
- **Payment.** The customer pays the seller directly by bank transfer. The seller records it under Payments as usual. MarketPilot never receives or holds the money.
- **Rider link.** After "Confirm for delivery", the order shows a Rider link. The rider opens it with no sign-in and taps Picked up, On the way, Delivered or Could not deliver (reason required). Status, history and the customer's tracking page update. The rider sees address, phone and items, never prices. "New link" kills an old link.

## Safety
- Public functions return only: name, price, quantity left (never cost). Bank details appear only after an order is sent.
- Guards: 30 store orders per hour per store, 3 per phone number per hour, quantity 1 to 50, up to 30 lines, plan limits still apply (customer sees a polite message).
- Rider and tracking links are 32 random characters. Delivered or returned jobs cannot be changed by the rider.
- Store and rider pages are `noindex`.

## Not included (on purpose)
- Card payment inside the store (Paystack split to each seller). Needs each seller's own Paystack account.
- Courier booking (GIG, Kwik, Sendbox). Needs real provider accounts.

## Setup
1. Supabase > SQL Editor: run the 4 pieces of `supabase/phase4_store_rider.sql`, each in a new empty tab.
2. Upload the zip to GitHub, run Unzip, make a small commit so Cloudflare builds.
3. Settings > Online store: fill in and save, then open the store link.

# Phase 5: shop look, photos and the Market
Run `supabase/phase5_market.sql` (3 pieces) after phase 4.
- Products get a photo, category and short description (Products > Add/Edit). Photos are shrunk on the phone to about 100 KB and stored in the public `shop-images` bucket, in a folder only the owner can write to.
- The shop page has a banner, search, category chips, "Hot this week" (units sold in the last 30 days) and a product grid with a cart bar.
- `/market` lists shops that tick "List my shop in the Market" (Settings > Online store): Hot ranking, Shops, Popular products, category filter, search. Customers still check out inside each seller's own shop and pay that seller directly.
- Sellers are not vetted. The page says so and links to Contact for reports. Review reports and unlist bad shops in Supabase (set `market_listed` to false).
