# MarketPilot

Your Business. Under Control. An early-preview marketing site and demonstration dashboard
for an AI-assisted business management platform for small businesses in Nigeria.

**Honest-by-design:** no payment provider is connected, the AI assistant is labelled "Planned",
and the public dashboard preview is labelled demonstration data. The signed-in app at `/app` uses real data.

## Go live in 3 steps

### 1. Create the database (Supabase, free plan is fine)
1. supabase.com -> New project.
2. SQL Editor -> New query -> paste everything from `supabase/schema.sql` -> Run.
3. Authentication -> URL Configuration:
   - Site URL: your live address, e.g. `https://username.github.io/marketpilot`
   - Redirect URLs: add the same address followed by `/**`
4. Settings -> API: copy the **Project URL** and the **anon public** key.

### 2. Give the site the keys
On GitHub: repo Settings -> Secrets and variables -> Actions -> **Variables** -> New variable:

- `VITE_SUPABASE_URL` = the Project URL
- `VITE_SUPABASE_ANON_KEY` = the anon public key (it is meant to be public; the database rules protect the data)
- optional: `SITE_URL`, `VITE_BASE` (see below)

### 3. Publish
Upload this folder to a GitHub repo (branch `main`), then Settings -> Pages -> Source: **GitHub Actions**.
Every push builds and deploys through `.github/workflows/deploy.yml`.
If you use a custom domain, set the variable `VITE_BASE` to `/`.

Run locally instead: copy `.env.example` to `.env.local`, fill it in, then `npm install` and `npm run dev`.

## What works
- Sign up, log in, log out, forgot and reset password (Supabase Auth). Each account gets its own business automatically.
- Products with price, cost, stock and a low-stock level.
- Orders with several items; stock goes down automatically; cancelling returns the stock.
- Payments recorded against orders (cash, bank transfer, POS, card): paid, part-paid, unpaid and balances.
- Expenses; the overview shows real sales, orders, stock, estimated profit, chart, transactions and low-stock alerts.
- Every table is locked to its owner with Row Level Security.

- Insights, reports, restock suggestions and a question assistant: see `PHASE2.md`.

## What is not built (and is labelled as such on the site)
- Taking payments or billing subscriptions (no payment provider is connected).
- AI-written answers need the optional setup in `PHASE2.md`.
- The online store.

## Known limits
- The app loads the 1,000 most recent orders, payments and expenses. Fine for a small business; move totals into database views when you outgrow it.
- Supabase's default email sender is rate-limited. Add your own SMTP in Supabase before real launch.

## SEO notes

The app is client-rendered, but `scripts/postbuild.mjs` writes a real `index.html` for every
route (`/features/`, `/pricing/` ...) with its own title, description, canonical URL and
`noindex` on auth pages. Titles and descriptions live in `src/data/routeMeta.js`.
Full pre-rendering (page text in the HTML) is a good next step once the content settles.

## Structure

```
src/
  components/ui/         Button, Badge, Field, Notice, Faq, PricingCards, Icon, Logo
  components/layout/     Navbar, Footer, Layout, AuthLayout
  components/dashboard/  StatCards, SalesChart (SVG), TransactionsCard, LowStockCard ...
  components/home/       FeatureVisual (illustrative mock-ups)
  pages/                 public pages + pages/app/ (Overview, Orders, Products, Payments, Settings)
  lib/                   router (History API, base-path aware), format, validators, supabase
  services/              auth.js, data.js, dashboard.js   <- the only files that talk to Supabase
  hooks/                 useDashboardData, useMeasure, usePageMeta, useActiveSection
  data/                  content.js (features, plans, FAQ, roadmap), demo.js, routeMeta.js
  styles/                tokens.css (colours, radii, shadows) + per-area stylesheets
```

## Editing content

- Prices, plan features, FAQ, features and roadmap: `src/data/content.js`
- Colours and radii: `src/styles/tokens.css`
- Demonstration numbers: `src/data/demo.js`

## Phase 2.5: Delivery and waybills

See `PHASE2_5.md`. Run `supabase/phase2_5_delivery.sql` once in the Supabase SQL Editor.

## Phase 7: Enterprise plan, branches, data export

See `PHASE7.md`. Run `supabase/phase7_enterprise_branches.sql` in 4 pieces, and redeploy `paystack-billing`.

## Phase 6: seller alerts, team logins, activity, webhook

See `PHASE6.md`. Run `supabase/phase6_team_audit.sql` in 4 pieces.

## Phase 4: online store and rider link

See `PHASE4.md`. Run `supabase/phase4_store_rider.sql` in 4 pieces.

## Phase 3: Paystack subscriptions

See `PHASE3.md`. Run `supabase/phase3_billing.sql`, deploy the `paystack-billing` function and set its two secrets.

## Phase 8: order safety and Promos

See `PHASE8.md`. Phase 11 (buyer email, tracking email, report a shop, Verified badge): see `PHASE11.md`.

## Phase 9: news from people and groups

Run `supabase/phase9_news.sql` once in the Supabase SQL Editor (after phase 8).

## Phase 10: CAPTCHA and WhatsApp store previews

1. Create a separate Cloudflare Worker named `marketpilot-share` and paste in `worker/share.js`. `wrangler.jsonc` does not deploy it.
2. Worker variables: `SITE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and as Secrets `SUPABASE_SERVICE_KEY` and `TURNSTILE_SECRET`.
3. Put the Worker address and the Turnstile Site Key in `src/data/site.js`.
4. Upload, then place a test store order.
5. Only if it works, run `supabase/phase10_lock_orders.sql`. Running phase 4 again would undo the lock.

Supabase plans to retire the `anon` and `service_role` keys in early 2027. Move to publishable and secret keys before then.

## Lock money records

Run `supabase/lock_money_edits.sql` once. Run it again if you ever re-run older SQL files.

## Phase 12: Transport Centre

Run `supabase/phase12_transport.sql` once, before uploading.


