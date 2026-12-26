# MarketPilot Phase 2.5: Delivery and waybills

## Turn it on

1. **Database (required).** Supabase -> SQL Editor -> New query -> paste `supabase/phase2_5_delivery.sql` -> Run.
   It adds `phone` and `address` to `businesses` and one new table, `deliveries`. Orders, payments, expenses and
   Insights are not touched. Safe to run twice. Until it is run, the app works as before and delivery screens show a setup note.
2. **Publish the site** as before. `pdf-lib` is a new dependency and is installed by `npm install` in the build.
3. **Settings -> Business**: add your phone and address. They print on the waybill as the sender.

## How it works

1. Orders -> open an order -> **Add delivery details** (name, phone, address, state, city, delivery fee, rider or company,
   tracking number, expected date, instructions). Name and phone start from the order.
2. **Confirm for delivery** creates a unique waybill number (`WB-YYMMDD-XXXXX`) and sets the status to *Awaiting dispatch*.
3. **Download waybill** or **Print** gives an A4 PDF: MarketPilot branding, seller, receiver, order reference, items and
   quantities, delivery fee, dispatch company, date of dispatch, instructions, receiver signature space. Made in the browser.
4. Update the status: Awaiting dispatch, Ready for pickup, Dispatched, In transit, Delivered, Failed delivery, Returned.
5. **Copy link** gives a customer tracking page (`/track?code=...`). No sign-in. It shows the business name, first name,
   city and state, status, courier, tracking number, dates. It never shows the phone number, street address, prices or items.
   The code is a long random value, so links cannot be guessed. Anyone holding a link can see that page.

## Money rules

| Figure | Meaning |
|---|---|
| Product sales | `orders.total`. Never includes delivery. |
| Delivery charge | What the customer pays for delivery. |
| Total customer payment | Product sales + delivery charge. |
| Rider payment | What you pay the rider or company. A delivery expense. |
| Delivery margin | Delivery charge - rider payment. Shown only once a rider payment is entered. |

- Insights, product profit and net profit are unchanged. Delivery money lives only in the `deliveries` table.
- Enter the rider payment on the delivery, **not** under Expenses, or it would be counted twice.
- Record the customer's payment for the products under Payments as usual. The delivery fee is tracked with the
  "Delivery fee received" tick on the delivery.
- Deliveries page totals are by the day the delivery was confirmed (Lagos time) and leave out cancelled orders.

## Not included

Courier booking and live tracking from GIG Logistics, Kwik or Sendbox. Nothing in the app claims otherwise.
