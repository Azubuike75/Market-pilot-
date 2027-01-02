import { useState } from 'react';
import SalesChart from './SalesChart.jsx';
import { formatNaira } from '../../lib/format.js';

const RANGES = [
  { id: 'week', label: '7 days', title: 'Order value, last 7 days' },
  { id: 'month', label: '30 days', title: 'Order value, last 30 days' },
  { id: 'year', label: '12 months', title: 'Order value, last 12 months' },
];

export default function SalesChartCard({ series, ranges = ['week', 'month', 'year'], initial = 'month', id, demo = false }) {
  const [range, setRange] = useState(ranges.includes(initial) ? initial : ranges[0]);
  const current = RANGES.find((r) => r.id === range);
  const total = series ? series[range].reduce((sum, p) => sum + p.value, 0) : 0;

  return (
    <section className="card panel" id={id} aria-label="Sales chart">
      <div className="panel__head">
        <div>
          <h3 className="panel__title">{current.title}</h3>
          <p className="panel__figure">{series ? formatNaira(total) : '—'}</p>
        </div>
        {ranges.length > 1 && (
          <div className="segmented" role="group" aria-label="Chart period">
            {RANGES.filter((r) => ranges.includes(r.id)).map((r) => (
              <button
                key={r.id}
                type="button"
                className={`segmented__btn ${range === r.id ? 'is-active' : ''}`.trim()}
                aria-pressed={range === r.id}
                onClick={() => setRange(r.id)}
              >
                {r.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {series ? <SalesChart key={range} demo={demo} series={series[range]} label={current.title} /> : <div className="skeleton" style={{ height: 240 }} />}
      <div className="legend">
        <span className="legend__item">
          <i className="legend__swatch legend__swatch--now" /> This period
        </span>
        <span className="legend__item">
          <i className="legend__swatch legend__swatch--prev" /> Previous period
        </span>
      </div>
    </section>
  );
}
