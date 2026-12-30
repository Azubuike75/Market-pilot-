import { initialOf } from '../../lib/store.js';

// Product photo, or a coloured tile with the first letter when there is no photo yet.
export default function Thumb({ src, name, className = '' }) {
  if (src) return <img src={src} alt={name || ''} loading="lazy" className={`thumb ${className}`.trim()} />;
  return <span className={`thumb thumb--empty ${className}`.trim()} aria-hidden="true">{initialOf(name)}</span>;
}
