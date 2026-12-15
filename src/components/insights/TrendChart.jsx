import { useState } from 'react';
import { money } from '../../lib/insights.js';

const label = (from, monthly) =>
  new Date(`${from}T00:00:00`).toLocaleDateString('en-GB', monthly ? { month: 'short' } : { day: 'numeric', month: 'short' });

// Bars around a zero line, so losses show below it.
export default function TrendChart({ rows, field, title, monthly }) {
  const [active, setActive] = useState(rows.length - 1);
  const max = Math.max(...rows.map((r) => Math.abs(r[field])), 1);
  const negative = rows.some((r) => r[field] < 0);
  const row = rows[Math.min(active, rows.length - 1)];
  return (
    <section className="card panel" aria-label={title}>
      <div>
        <h3 className="panel__title">{title}</h3>
        <p className="panel__figure">{money(row[field])}</p>
        <p className="stat__hint">{monthly ? label(row.from, true) : `Week of ${label(row.from)}`}</p>
      </div>
      <div className="trend">
        {rows.map((r, i) => (
          <button
            key={r.from}
            type="button"
            className={`trend__col ${i === active ? 'is-active' : ''}`.trim()}
            onClick={() => setActive(i)}
            onMouseEnter={() => setActive(i)}
            aria-label={`${label(r.from, monthly)}: ${money(r[field])}`}
          >
            <span className="trend__up">
              {r[field] > 0 && <i style={{ height: `${(r[field] / max) * 100}%` }} />}
            </span>
            {negative && (
              <span className="trend__down">
                {r[field] < 0 && <i style={{ height: `${(-r[field] / max) * 100}%` }} />}
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="trend__axis">
        <span>{label(rows[0].from, monthly)}</span>
        <span>{label(rows[rows.length - 1].from, monthly)}</span>
      </div>
    </section>
  );
}
