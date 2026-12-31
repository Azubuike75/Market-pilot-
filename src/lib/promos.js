// Opens a WhatsApp chat with the advert's number and a ready message. The number is stored digits-only.
export function whatsappLink(advert) {
  const text = `Hello ${advert.seller}, I saw "${advert.title}" on MarketPilot. Is it still available? Can we do a WhatsApp video call to see it?`;
  return `https://wa.me/${String(advert.whatsapp).replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
}

// Nigerian local numbers (0803...) become 234803... for wa.me. Returns '' when the number is unusable.
export function waNumber(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (/^0[789]\d{9}$/.test(d)) return `234${d.slice(1)}`;
  return /^[1-9]\d{9,14}$/.test(d) ? d : '';
}

const naira = (n) => `₦${Math.round(Number(n)).toLocaleString('en-NG')}`;

// kind: 'receipt' or 'reminder'. info is { paid, balance } from orderPayment().
export function orderMessageLink(kind, { order, info, ref, business, items = [] }) {
  const number = waNumber(order.customer_phone);
  if (!number) return '';
  const shop = business?.name || 'us';
  const lines = [`Hello ${order.customer_name},`];
  if (kind === 'receipt') {
    lines.push(`Your order ${ref} from ${shop}:`, ...items.map((i) => `${i.qty} x ${i.name}: ${naira(i.qty * i.unit_price)}`));
    lines.push(`Total: ${naira(order.total)}`, `Paid: ${naira(info.paid)}`, `Balance: ${naira(info.balance)}`, 'Thank you!');
  } else {
    lines.push(`A friendly reminder: ${naira(info.balance)} is outstanding on order ${ref} from ${shop}.`);
    if (business?.bank_account_no) lines.push(`Pay to: ${business.bank_name || ''} ${business.bank_account_no} (${business.bank_account_name || shop})`);
    lines.push('If you have already paid, please ignore this. Thank you.');
  }
  return `https://wa.me/${number}?text=${encodeURIComponent(lines.join('\n'))}`;
}

// Buyer to seller, after a store order. Returns '' when the seller has no usable number.
export function paidLink(placed) {
  const number = waNumber(placed.phone);
  if (!number) return '';
  const text = `Hello ${placed.business}, I have paid ${naira(placed.total)} for order ${placed.order_ref}. I will send the receipt here.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

// A link that opens one advert, and a WhatsApp share of it.
export const advertUrl = (id, origin = '', base = '') => `${origin}${base}/promos?a=${id}`;
export const shareLink = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`;

// Player address for videos that can play on the page. '' means show a normal link.
export function embedUrl(url) {
  const u = String(url || '');
  const yt = u.match(/^https:\/\/(?:youtu\.be\/|(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/))([\w-]{11})(?![\w-])/i);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const tt = u.match(/^https:\/\/(?:www\.|m\.)?tiktok\.com\/@[\w.-]+\/video\/(\d+)/i);
  return tt ? `https://www.tiktok.com/player/v1/${tt[1]}` : '';
}

export function searchAdverts(adverts, q) {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  return adverts.filter((a) => {
    const text = `${a.title} ${a.body} ${a.seller} ${a.location || ''}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}
