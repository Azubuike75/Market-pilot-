// Online store rules. Pure functions, no browser or database access, so they are easy to test.

export const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,29}$/;

// "Mama Ngozi Foods!" -> "mama-ngozi-foods"
export const slugify = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
    .replace(/-+$/g, '');

export const slugProblem = (slug) => {
  const s = String(slug || '').trim();
  if (!s) return 'Choose a store link name.';
  if (!SLUG_RE.test(s)) return 'Use 3 to 30 letters, numbers or dashes. Start with a letter or number.';
  return '';
};

export const storeUrl = (slug, origin = '', base = '') => `${origin}${base}/store?s=${slug}`;
export const riderUrl = (token, origin = '', base = '') => `${origin}${base}/rider?t=${token}`;

// Cart: { [productId]: qty }. Quantity is capped at the stock left and at 50.
export const maxQty = (product) => Math.max(0, Math.min(50, Number(product.left) || 0));

export function setQty(cart, product, qty) {
  const q = Math.max(0, Math.min(maxQty(product), Math.floor(Number(qty) || 0)));
  const next = { ...cart };
  if (q === 0) delete next[product.id];
  else next[product.id] = q;
  return next;
}

export function cartLines(cart, products) {
  return products
    .filter((p) => cart[p.id] > 0)
    .map((p) => ({ product: p, qty: cart[p.id], line: Number(p.price) * cart[p.id] }));
}

export const cartTotal = (cart, products) => cartLines(cart, products).reduce((sum, l) => sum + l.line, 0);
export const cartCount = (cart) => Object.values(cart).reduce((sum, q) => sum + q, 0);

export function validateCheckout(f) {
  const e = {};
  if (String(f.name || '').trim().length < 2) e.name = 'Enter your full name.';
  const digits = String(f.phone || '').replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) e.phone = 'Enter a valid phone number.';
  if (String(f.address || '').trim().length < 5) e.address = 'Enter your delivery address.';
  const mail = String(f.email || '').trim();
  if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) e.email = 'Enter a valid email, or leave it empty.';
  return e;
}

export const REPORT_REASONS = [
  { id: 'not_delivered', label: 'I paid and did not get my order' },
  { id: 'wrong_item', label: 'I got the wrong or a bad item' },
  { id: 'scam', label: 'This shop looks like a scam' },
  { id: 'other', label: 'Something else' },
];

export function validateReport(f) {
  const e = {};
  if (!REPORT_REASONS.some((r) => r.id === f.reason)) e.reason = 'Choose what went wrong.';
  const len = String(f.message || '').trim().length;
  if (len < 5 || len > 500) e.message = 'Tell us what happened (5 to 500 letters).';
  if (String(f.contact || '').length > 80) e.contact = 'That is too long.';
  return e;
}

export const verifyStatus = (b) => (b?.verified ? 'verified' : b?.verify_requested_at ? 'pending' : 'none');

export const bankReady = (b) => Boolean(b?.bank_name && b?.bank_account_no && b?.bank_account_name);

export const RIDER_ACTIONS = [
  { id: 'dispatched', label: 'Picked up' },
  { id: 'in_transit', label: 'On the way' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'failed', label: 'Could not deliver' },
];

export const CATEGORIES = ['Food', 'Fashion', 'Beauty', 'Electronics', 'Home', 'Building', 'Health', 'Farm', 'Books', 'Other'];

// Search by name and filter by category. Pure, used by the shop and the Market.
export function filterProducts(products, { q = '', category = '' } = {}) {
  const needle = String(q).trim().toLowerCase();
  return products.filter((p) => (!category || p.category === category) && (!needle || String(p.name).toLowerCase().includes(needle)));
}

// Hot ranking: most units sold in the last 30 days, only products that actually sold.
export const hotProducts = (products, n = 6) =>
  products.filter((p) => Number(p.sold) > 0).sort((a, b) => Number(b.sold) - Number(a.sold)).slice(0, n);

export const categoriesIn = (products) => CATEGORIES.filter((c) => products.some((p) => p.category === c));

export const initialOf = (name) => (String(name || '?').trim()[0] || '?').toUpperCase();
