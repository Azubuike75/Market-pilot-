const naira = new Intl.NumberFormat('en-NG');

export const formatNaira = (value) => `₦${naira.format(Math.round(value))}`;
export const formatNumber = (value) => naira.format(Math.round(value));

const trim = (n, digits) => String(+n.toFixed(digits));

export function formatCompactNaira(value) {
  if (value >= 1e6) return `₦${trim(value / 1e6, 1)}M`;
  if (value >= 1e3) return `₦${trim(value / 1e3, 1)}k`;
  return `₦${value}`;
}

export const METHODS = {
  cash: 'Cash',
  bank_transfer: 'Bank transfer',
  pos: 'POS',
  card: 'Card',
};
export const methodLabel = (m) => METHODS[m] || m;

export const orderRef = (id) => `MP-${String(id).replace(/-/g, '').slice(0, 6).toUpperCase()}`;

export function formatWhen(iso, now = new Date()) {
  const d = new Date(iso);
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((startToday - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const todayISO = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
