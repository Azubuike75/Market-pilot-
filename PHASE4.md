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
