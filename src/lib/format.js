const naira = new Intl.NumberFormat('en-NG');

export const formatNaira = (value) => `₦${naira.format(Math.round(value))}`;
export const formatNumber = (value) => naira.format(Math.round(value));

const trim = (n, digits) => String(+n.toFixed(digits));

export function formatCompactNaira(value) {
  if (value >= 1e6) return `₦${trim(value / 1e6, 1)}M`;
  if (value >= 1e3) return `₦${trim(value / 1e3, 1)}k`;
  return `₦${value}`;
}
