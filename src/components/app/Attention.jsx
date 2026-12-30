import { useMemo } from 'react';
import Badge from '../ui/Badge.jsx';
import { Link } from '../../lib/router.jsx';
import { findExceptions } from '../../lib/exceptions.js';

// A short list of things that look wrong or stuck. Hidden when there is nothing to show.
export default function Attention({ data, limit = 5, showAllLink = true }) {
  const items = useMemo(() => findExceptions(data), [data]);
  if (!items.length) return null;
  return (
    <section className="card panel" aria-label="Needs attention">
      <h2 className="panel__title">Needs attention ({items.length})</h2>
      <ul className="kv kv--lines">
        {items.slice(0, limit).map((x) => (
          <li key={x.id}>
            <span><strong>{x.customer}</strong> · {x.ref}<br /><span className="rowcard__sub">{x.text}</span></span>
            <Badge tone={x.severity === 'high' ? 'red' : 'amber'}>{x.severity === 'high' ? 'Check' : 'Soon'}</Badge>
          </li>
        ))}
      </ul>
      {showAllLink && items.length > limit && <p><Link to="/app/activity">See all {items.length}</Link></p>}
    </section>
  );
}
