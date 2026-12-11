# MarketPilot

Your Business. Under Control. An early-preview marketing site and demonstration dashboard
for an AI-assisted business management platform for small businesses in Nigeria.

**Honest-by-design:** no payment provider is connected, login/sign-up are not connected to a
backend, the AI assistant is labelled "Planned", and every dashboard figure is labelled
demonstration data.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # output in dist/
```

## Deploy on GitHub Pages (works from a phone)

1. Create a repo and upload the contents of this folder to the `main` branch.
2. Repo Settings → Pages → Source: **GitHub Actions**.
3. Every push to `main` builds and deploys via `.github/workflows/deploy.yml`.

Repo variables (Settings → Secrets and variables → Actions → Variables), all optional:

- `SITE_URL` e.g. `https://www.yourdomain.com`: adds canonical URLs and `sitemap.xml`.
- `VITE_BASE` set to `/` if you use a custom domain. By default the workflow uses `/<repo-name>/`
  (or `/` for a `username.github.io` repo).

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
  pages/                 Home, Features, Pricing, About, Login, Signup, ForgotPassword, Dashboard
  lib/                   router (History API, base-path aware), format, validators, supabase
  services/              auth.js, dashboard.js   <- the only files that will talk to Supabase
  hooks/                 useDashboardData, useMeasure, usePageMeta, useActiveSection
  data/                  content.js (features, plans, FAQ, roadmap), demo.js, routeMeta.js
  styles/                tokens.css (colours, radii, shadows) + per-area stylesheets
```

## Connecting Supabase later

1. `npm install @supabase/supabase-js`, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to `.env.local`.
2. In `src/lib/supabase.js`, create the client (instructions are in the file).
3. In `src/services/auth.js`, uncomment the `supabase.auth.*` calls. Pages already handle `{ data, error }`.
4. In `src/services/dashboard.js`, replace the demo data with real queries returning the same shape.

## Editing content

- Prices, plan features, FAQ, features and roadmap: `src/data/content.js`
- Colours and radii: `src/styles/tokens.css`
- Demonstration numbers: `src/data/demo.js`
