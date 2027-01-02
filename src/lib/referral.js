// Referral links: /signup?ref=CODE. The code is kept in the browser until the new seller is signed in, then claimed once.
const KEY = 'mp-ref';
const CODE = /^[a-z0-9]{6,12}$/i;

export const validCode = (c) => CODE.test(String(c || '').trim());

const store = () => {
  try { return window.localStorage; } catch { return null; }
};

// Call on every page load: remembers ?ref=CODE if present.
export function captureRef(search = window.location.search) {
  const code = new URLSearchParams(search).get('ref');
  if (validCode(code)) {
    try { store()?.setItem(KEY, code.trim().toLowerCase()); } catch { /* storage blocked */ }
  }
}

export const pendingRef = () => {
  try { const v = store()?.getItem(KEY); return validCode(v) ? v : null; } catch { return null; }
};
export const clearRef = () => {
  try { store()?.removeItem(KEY); } catch { /* ignore */ }
};

export const referralLink = (code, origin = '', base = '') => `${origin}${base}/signup?ref=${code}`;

// "3 of 10" progress toward the next free month, never negative or above the target.
export function progress(info) {
  if (!info) return { done: 0, needed: 10, percent: 0 };
  const needed = Number(info.needed) || 10;
  const done = Math.max(0, Math.min(needed, Number(info.toward_next) || 0));
  return { done, needed, percent: Math.round((done / needed) * 100) };
}
