// Delivery rules and money maths. Pure functions, no database or browser access, so they are easy to test.
//
// MONEY RULE: product sales (orders.total) and the Insights product profit never include delivery.
//   Delivery charge  = what the customer pays for delivery (income that belongs to the delivery, not the product).
//   Rider cost       = what the seller pays the rider or courier (a delivery expense).
//   Delivery margin  = delivery charge - rider cost.
// Rider cost is tracked here only. Do not also enter it under Expenses, or it is counted twice.

export const DELIVERY_STATUSES = [
  { id: 'awaiting_dispatch', label: 'Awaiting dispatch', tone: 'amber' },
  { id: 'ready_for_pickup', label: 'Ready for pickup', tone: 'purple' },
  { id: 'dispatched', label: 'Dispatched', tone: 'purple' },
  { id: 'in_transit', label: 'In transit', tone: 'purple' },
  { id: 'delivered', label: 'Delivered', tone: 'green' },
  { id: 'failed', label: 'Failed delivery', tone: 'red' },
  { id: 'returned', label: 'Returned', tone: 'red' },
];

const byId = Object.fromEntries(DELIVERY_STATUSES.map((s) => [s.id, s]));
export const statusLabel = (id) => (id === 'draft' ? 'Not confirmed' : byId[id]?.label ?? id);
export const statusTone = (id) => (id === 'draft' ? 'neutral' : byId[id]?.tone ?? 'neutral');

// The happy path shown on the customer's tracking page.
export const PROGRESS_STEPS = [
  { id: 'awaiting_dispatch', label: 'Order confirmed' },
  { id: 'dispatched', label: 'Dispatched' },
  { id: 'in_transit', label: 'In transit' },
  { id: 'delivered', label: 'Delivered' },
];

export const DELIVERY_METHODS = [
  { id: 'own', label: 'My rider' },
  { id: 'company', label: 'Transport company' },
  { id: 'courier', label: 'Courier' },
];
export const methodLabel = (id) => DELIVERY_METHODS.find((m) => m.id === id)?.label ?? 'Method not set';

// The views in the Transport Centre.
export const TRANSPORT_VIEWS = [
  { id: 'all', label: 'All', match: () => true },
  { id: 'draft', label: 'Not confirmed', match: (d) => d.status === 'draft' },
  { id: 'waiting', label: 'Waiting', match: (d) => ['awaiting_dispatch', 'ready_for_pickup'].includes(d.status) },
  { id: 'moving', label: 'On the way', match: (d) => ['dispatched', 'in_transit'].includes(d.status) },
  { id: 'delivered', label: 'Delivered', match: (d) => d.status === 'delivered' },
  { id: 'problem', label: 'Failed or returned', match: (d) => ['failed', 'returned'].includes(d.status) },
  { id: 'unbooked', label: 'Not booked yet', match: (d) => d.status !== 'draft' && !d.booked_at && d.method !== 'own' && !['delivered', 'failed', 'returned'].includes(d.status) },
  { id: 'unpaid', label: 'Courier unpaid', match: (d) => d.status !== 'draft' && courierBalance(d) > 0 },
];

// Three separate facts, never merged: booking recorded, courier paid, delivery completed.
//   Booking recorded  = the seller booked the courier directly and wrote it down here.
//   Courier paid      = money the seller has paid to the courier so far (can be part paid).
//   Delivery status   = where the parcel is (d.status).
// MarketPilot books nothing and pays nothing. It only keeps the records.
export const courierPaidAmount = (d) => {
  const cost = Number(d?.rider_cost) || 0;
  if (d?.rider_paid_amount !== null && d?.rider_paid_amount !== undefined) return Number(d.rider_paid_amount) || 0;
  return d?.rider_paid ? cost : 0; // rows from before part payments
};
export const courierBalance = (d) => Math.max(0, (Number(d?.rider_cost) || 0) - courierPaidAmount(d));
export function courierPayState(d) {
  const cost = Number(d?.rider_cost) || 0;
  if (cost <= 0) return 'none';
  const paid = courierPaidAmount(d);
  if (paid >= cost) return 'paid';
  return paid > 0 ? 'part' : 'unpaid';
}
export const PAY_STATE_LABEL = { none: 'No courier cost', unpaid: 'Courier not paid', part: 'Courier part paid', paid: 'Courier paid' };
export const PAY_STATE_TONE = { none: 'neutral', unpaid: 'amber', part: 'amber', paid: 'green' };
export const bookingLabel = (d) => (d?.booked_at ? 'Booking recorded' : 'Not booked yet');
export const bookingTone = (d) => (d?.booked_at ? 'green' : 'neutral');

export const NIGERIA_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta',
  'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT (Abuja)', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina',
  'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers',
  'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
];

const num = (v) => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(String(v).replace(/,/g, ''));
  return Number.isFinite(n) ? n : NaN;
};

const BOOKING_KEYS = ['booking_ref', 'courier_phone', 'driver_name', 'driver_phone', 'pickup_address', 'courier_tracking_url'];
const blankBooking = Object.fromEntries(BOOKING_KEYS.map((k) => [k, '']));

// A form starts from the order's customer details, or from the saved delivery.
export function blankDelivery(order) {
  return {
    recipient_name: order?.customer_name || '',
    recipient_phone: order?.customer_phone || '',
    address: '',
    state: '',
    city: '',
    delivery_fee: '',
    method: '',
    courier_name: '',
    rider_cost: '',
    tracking_number: '',
    expected_date: '',
    instructions: '',
    ...blankBooking,
  };
}

export function toForm(delivery, order) {
  if (!delivery) return blankDelivery(order);
  return {
    recipient_name: delivery.recipient_name || '',
    recipient_phone: delivery.recipient_phone || '',
    address: delivery.address || '',
    state: delivery.state || '',
    city: delivery.city || '',
    delivery_fee: delivery.delivery_fee ? String(Number(delivery.delivery_fee)) : '',
    method: delivery.method || '',
    courier_name: delivery.courier_name || '',
    rider_cost: delivery.rider_cost === null || delivery.rider_cost === undefined ? '' : String(Number(delivery.rider_cost)),
    tracking_number: delivery.tracking_number || '',
    expected_date: delivery.expected_date || '',
    instructions: delivery.instructions || '',
    ...Object.fromEntries(BOOKING_KEYS.map((k) => [k, delivery[k] || ''])),
  };
}

// Returns { field: message } for each problem. Empty object means valid.
export function validateDelivery(form) {
  const e = {};
  if (!form.recipient_name.trim()) e.recipient_name = 'Enter the customer’s full name.';
  if (!form.recipient_phone.trim()) e.recipient_phone = 'Enter the customer’s phone number.';
  else if (form.recipient_phone.replace(/\D/g, '').length < 7) e.recipient_phone = 'That phone number looks too short.';
  if (!form.address.trim()) e.address = 'Enter the delivery address.';
  const fee = num(form.delivery_fee);
  if (Number.isNaN(fee) || (fee !== null && fee < 0)) e.delivery_fee = 'Enter an amount of 0 or more.';
  const rider = num(form.rider_cost);
  if (Number.isNaN(rider) || (rider !== null && rider < 0)) e.rider_cost = 'Enter an amount of 0 or more.';
  const link = (form.courier_tracking_url || '').trim();
  if (link && !/^https?:\/\/\S+$/i.test(link)) e.courier_tracking_url = 'Start the link with http:// or https://';
  return e;
}

// Booking fields are sent only when filled in, or when the delivery already has them,
// so saving still works before phase 13 is run.
export function toPayload(form, existing) {
  const rider = num(form.rider_cost);
  const booking = {};
  for (const k of BOOKING_KEYS) {
    const v = String(form[k] ?? '').trim();
    if (v || (existing && k in existing)) booking[k] = v;
  }
  return {
    ...booking,
    recipient_name: form.recipient_name.trim(),
    recipient_phone: form.recipient_phone.trim(),
    address: form.address.trim(),
    state: form.state.trim(),
    city: form.city.trim(),
    delivery_fee: num(form.delivery_fee) ?? 0,
    // Left out when not chosen, so saving still works before phase 12 is run.
    ...(form.method && { method: form.method }),
    courier_name: form.courier_name.trim(),
    rider_cost: rider,
    tracking_number: form.tracking_number.trim(),
    expected_date: form.expected_date || null,
    instructions: form.instructions.trim(),
  };
}

// The money for one delivery. Product sales are never changed by delivery.
export function deliveryFinancials(delivery, order) {
  const productSales = Number(order?.total) || 0;
  const charge = Number(delivery?.delivery_fee) || 0;
  const rider = delivery?.rider_cost === null || delivery?.rider_cost === undefined ? null : Number(delivery.rider_cost);
  return {
    product_sales: productSales,
    delivery_charge: charge,
    total_customer_payment: productSales + charge,
    rider_cost: rider,
    delivery_margin: rider === null ? null : charge - rider,
    fee_collected: Boolean(delivery?.fee_collected),
    rider_paid: Boolean(delivery?.rider_paid),
    courier_paid: courierPaidAmount(delivery),
    courier_balance: rider === null ? null : courierBalance(delivery),
  };
}

// ---- Period summaries (Africa/Lagos is UTC+1 all year, no daylight saving) ----
const LAGOS_MS = 3600000;
const lagosParts = (iso) => {
  const d = new Date(new Date(iso).getTime() + LAGOS_MS);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), day: d.getUTCDate() };
};

export function monthRange(now = new Date(), monthsBack = 0) {
  const p = lagosParts(now.toISOString());
  const start = Date.UTC(p.y, p.m - monthsBack, 1) - LAGOS_MS;
  const end = Date.UTC(p.y, p.m - monthsBack + 1, 1) - LAGOS_MS;
  return { start, end };
}

export const DELIVERY_PERIODS = [
  { id: 'this_month', label: 'This month' },
  { id: 'last_month', label: 'Last month' },
  { id: 'all', label: 'All time' },
];

export function periodRange(id, now = new Date()) {
  if (id === 'this_month') return monthRange(now, 0);
  if (id === 'last_month') return monthRange(now, 1);
  return { start: -Infinity, end: Infinity };
}

// Totals across confirmed deliveries on orders that are not cancelled, by the date of confirmation.
export function summarizeDeliveries(deliveries, orders, range = { start: -Infinity, end: Infinity }) {
  const orderById = new Map(orders.map((o) => [o.id, o]));
  const s = {
    count: 0,
    charged: 0, // delivery charges billed to customers
    collected: 0, // of which the customer has actually paid
    not_collected: 0,
    rider_cost: 0, // rider costs entered
    rider_unpaid: 0, // still owed to couriers (cost minus what was paid, part payments counted)
    rider_paid: 0, // paid to couriers so far
    unbooked: 0, // confirmed, not delivered, courier chosen but no booking recorded
    margin: 0, // charge - rider cost, only for deliveries where rider cost is known
    margin_incomplete_count: 0, // deliveries with no rider cost entered yet
    failed_or_returned: 0,
    by_status: {},
  };
  for (const d of deliveries) {
    if (!d.confirmed_at || d.status === 'draft') continue;
    const order = orderById.get(d.order_id);
    if (!order || order.status === 'cancelled') continue;
    const t = new Date(d.confirmed_at).getTime();
    if (t < range.start || t >= range.end) continue;
    const f = deliveryFinancials(d, order);
    s.count += 1;
    s.charged += f.delivery_charge;
    if (f.fee_collected) s.collected += f.delivery_charge;
    else s.not_collected += f.delivery_charge;
    if (f.rider_cost === null) s.margin_incomplete_count += 1;
    else {
      s.rider_cost += f.rider_cost;
      s.margin += f.delivery_margin;
      s.rider_unpaid += f.courier_balance;
      s.rider_paid += Math.min(f.courier_paid, f.rider_cost);
    }
    if (d.status === 'failed' || d.status === 'returned') s.failed_or_returned += 1;
    if (!d.booked_at && d.method && d.method !== 'own' && !['delivered', 'failed', 'returned'].includes(d.status)) s.unbooked += 1;
    s.by_status[d.status] = (s.by_status[d.status] || 0) + 1;
  }
  return s;
}

export const ordersWithoutDelivery = (orders, deliveries) => {
  const have = new Set(deliveries.map((d) => d.order_id));
  return orders.filter((o) => o.status !== 'cancelled' && !have.has(o.id));
};

// Newest last. Tolerates a missing or malformed log.
export function timelineFromLog(log) {
  if (!Array.isArray(log)) return [];
  return log
    .filter((x) => x && x.status && x.at)
    .map((x) => ({ status: x.status, at: x.at, note: x.note || '' }))
    .sort((a, b) => new Date(a.at) - new Date(b.at));
}

export const trackingUrl = (token, origin = '', base = '') => `${origin}${base}/track?code=${token}`;

// Jobs and money per rider or company, including earlier attempts. Biggest debt first.
export function providerTotals(deliveries, orders) {
  const live = new Set(orders.filter((o) => o.status !== 'cancelled').map((o) => o.id));
  const map = new Map();
  const add = (name, cost, paidAmount) => {
    const key = String(name || '').trim().toLowerCase();
    if (!key) return;
    const p = map.get(key) ?? { name: name.trim(), jobs: 0, cost: 0, owed: 0 };
    p.jobs += 1;
    p.cost += Number(cost) || 0;
    p.owed += Math.max(0, (Number(cost) || 0) - paidAmount);
    map.set(key, p);
  };
  for (const d of deliveries) {
    if (d.status === 'draft' || !live.has(d.order_id)) continue;
    add(d.courier_name, d.rider_cost, courierPaidAmount(d));
    for (const a of d.past_attempts ?? []) add(a.courier, a.cost, a.paid_amount != null ? Number(a.paid_amount) || 0 : a.paid ? Number(a.cost) || 0 : 0);
  }
  return [...map.values()].sort((a, b) => b.owed - a.owed || b.jobs - a.jobs);
}
