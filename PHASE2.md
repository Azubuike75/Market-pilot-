# MarketPilot Phase 2: AI Business Intelligence

## Turn it on

1. **Database (required).** Supabase -> SQL Editor -> paste `supabase/phase2_analytics.sql` -> Run.
   It adds one read-only function. No tables, policies or records change.
2. **Publish the site** as before. Insights and Assistant now work, with no AI account or cost.
3. **AI writing (optional, paid).** This uses Anthropic's API, billed per use and separate from any chat subscription.
   It is only needed for free-form questions and AI-written reports. Set a spend limit first.
   - Supabase -> Edge Functions -> create `ai-assistant` -> paste `supabase/functions/ai-assistant/index.ts` -> Deploy.
   - Edge Functions -> Secrets: `ANTHROPIC_API_KEY`, and `AI_ALLOWED_EMAILS` (your account email, or a list, or `*`).
     `*` lets anyone who signs up spend your AI credit. `AI_MODEL` is optional.
   - Add the **build** variable `VITE_AI_ENABLED=true` and publish again. On Cloudflare set it in Cloudflare's build
     settings; on GitHub Pages use repository Actions variables.

Never put the API key in a `VITE_` variable: those are visible in the browser.

## Calculations and data sources

All figures come from `mp_insights()`. Days, weeks and months use Lagos time; weeks start on Monday.

| Figure | How it is worked out | Source |
|---|---|---|
| Total sales | Totals of orders that are not cancelled, by order date, paid or not | `orders.total` |
| Cost of goods sold | Cost recorded at the time of each sale | `orders.cost_total` |
| Gross profit | Sales - cost of goods sold | |
| Operating expenses | Expenses by the date spent | `expenses` |
| Estimated net profit | Gross profit - expenses | |
| Payments received | Payments by payment date, excluding those on cancelled orders (shown separately) | `payments` |
| Outstanding | For each live order, total - payments, when above zero; all dates | `orders`, `payments` |
| Product revenue and profit | Quantity x price, and quantity x (price - cost) where a cost exists | `order_items` |

**Periods:** this week and this month are compared with the same number of days of the previous week or month.
Last month is compared with the month before. Last 30 days is compared with the 30 before.

**Product rules**
- Best sellers: most units. Top profit: most gross profit.
- Poor performer: in stock, at least 30 days old, no sales in 30 days.
- Declining: at least 60 days old, at least 5 units in the earlier 30 days, now 70% of that or less.
- Price review: at or below cost, margin under 10%, or no cost price.

**Restock rules**
- Flagged when stock is at or below the reorder level, or will last 14 days or less at the recent rate.
- Daily rate = units sold in the last 30 days / days observed (up to 30).
- Suggested quantity = 21 days of sales (rounded up) + reorder level - stock.
- A quantity needs at least 14 days of history and 3 separate orders. Otherwise none is suggested.

## How the assistant works
- **Built-in (default):** recognises common questions about profit, sales, expenses, payments, debtors, products,
  price and restocking, for this week, this month, last month or the last 30 days. Reports are rule-based, not AI.
- **With AI on:** the server reads your figures under your own login and sends them with the question to Anthropic.
  Customer names become codes; phone numbers are not sent. Product names, expense labels, figures and whatever you
  type are sent, so avoid personal details in them, and mention this in your privacy policy.
  A reply containing an amount or percentage not found in the figures is discarded. This check cannot tell whether a
  real figure has been attached to the wrong label, so AI text still needs checking.

## Testing

| Check | Result |
|---|---|
| Schema + Phase 2 SQL on PostgreSQL 16, run twice | Passed |
| Totals against a hand-worked example, including a cancelled order and a midnight Lagos order | Matched |
| Two businesses plus an account with none, under Row Level Security | No data crossed over |
| Signed-out (anonymous) call | Refused |
| 10,000 orders, 20,000 lines, 500 products | About 1.7 s on the test machine |
| Report, assistant and AI function tests (`node --test tests/*.test.mjs`) | 9 passed |
| Insights, Assistant and Overview at 380 px and 1280 px | No errors or sideways scroll |

**Not tested:** a real Supabase project, real Supabase login, a real AI call (the AI service was mocked), Deno
deployment, and the Vite production build. Screen checks used esbuild and a stand-in Supabase client.
The database test uses a minimal imitation of Supabase's login layer.

## Limitations
- Profit is an estimate. Sales of products without a cost price inflate it; the app says so when this happens.
  Adding a cost later does not correct past orders.
- Expenses are grouped by the words typed, so "Fuel" and "Diesel" are separate.
- Debtors are grouped by name and phone; different spellings appear as different people.
- Products have no stock history, so days out of stock can lower the restock rate. No seasonal forecasting.
- A deleted product's past sales are grouped by its name.
- The AI request limit (10 a minute per user) is only approximate. Use the allow-list and a spend limit.
- The older Overview and Payments pages still load at most 1,000 records, and still count payments on cancelled
  orders, so they can differ from Insights.
- Public marketing text still calls the assistant "Planned". Update it once you have checked the live version.
- No WhatsApp or payment-provider integration, as requested.
