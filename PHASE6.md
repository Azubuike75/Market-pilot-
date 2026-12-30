# Phase 6: seller alerts, team logins, activity, webhook

Run `supabase/phase6_team_audit.sql` (4 pieces, each in a new empty tab) after phase 5.

## Seller alerts for store orders
- In the app (works with no setup): Overview shows "N new online-store order(s)". Orders from the store carry an "Online store" badge.
- By email (optional): deploy `supabase/functions/notify-order` with **Verify JWT OFF**. Secrets: `BREVO_API_KEY`, `MAIL_FROM` (a sender you verified in Brevo), optional `MAIL_FROM_NAME`, and `SITE_URL`. One email per order, only for orders from the last 15 minutes. Without the secrets nothing breaks, the order just shows in the app.

## Team logins
- Settings > Team (owner only). Invite by email. Seats: Free 1, Starter 2, Business 5, Professional 15, counting the owner and pending invites.
- The invited person signs up or logs in with that email and confirms it. They then work inside the owner's business. They are never merged into a business that already has products or orders.
- Staff can use orders, products, payments, deliveries and the activity log. Only the owner can change settings, store, billing and the team (enforced in the database too).
- "Multiple branches" was removed from the Professional plan text because it is not built.

## Activity and Needs attention
- Activity page: who created orders, changed statuses, added or deleted payments, changed prices, deleted products or expenses, and changed delivery status. Written by database triggers. Nobody can edit it from the app, and a logging error never blocks a sale.
- Needs attention (Overview and Activity): overpaid orders, delivered but unpaid, online orders waiting a day or unpaid after two days, failed deliveries, rider says delivered but the order is not, on the way for over 3 days.

## Paystack webhook
- Deploy `supabase/functions/paystack-webhook` with **Verify JWT OFF**. In Paystack > Settings > API Keys & Webhooks, set the Webhook URL to `https://<project-ref>.supabase.co/functions/v1/paystack-webhook`.
- A plan activates even if the customer closes the page after paying. The signature is checked, then the payment is verified again with Paystack (status, amount, NGN) before activating. Safe to receive twice.
