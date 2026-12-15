import { useState } from 'react';
import { useMeasure } from '../../hooks/useMeasure.js';
import { formatCompactNaira, formatNaira } from '../../lib/format.js';

const HEIGHT = 240;
const PAD = { l: 46, r: 12, t: 14, b: 28 };

function niceScale(max, tickCount = 4) {
  const raw = max / tickCount;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = 0; v <= top + 1; v += step) ticks.push(v);
  return { top, ticks };
}

function smoothPath(points) {
  return points.reduce((d, [x, y], i) => {
    if (i === 0) return `M${x},${y}`;
    const [px, py] = points[i - 1];
    const mid = (px + x) / 2;
    return `${d} C${mid},${py} ${mid},${y} ${x},${y}`;
  }, '');
}

export default function SalesChart({ series, label, demo = false }) {
  const [ref, width] = useMeasure();
  const [active, setActive] = useState(null);

  const innerW = width - PAD.l - PAD.r;
  const innerH = HEIGHT - PAD.t - PAD.b;
  const max = Math.max(1000, ...series.map((p) => Math.max(p.value, p.previous)));
  const { top, ticks } = niceScale(max);

  const x = (i) => PAD.l + (series.length === 1 ? innerW / 2 : (i / (series.length - 1)) * innerW);
  const y = (v) => PAD.t + innerH - (v / top) * innerH;

  const line = series.map((p, i) => [x(i), y(p.value)]);
  const prev = series.map((p, i) => [x(i), y(p.previous)]);
  const linePath = smoothPath(line);
  const areaPath = `${linePath} L${x(series.length - 1)},${PAD.t + innerH} L${x(0)},${PAD.t + innerH} Z`;

  const labelEvery = series.length > 14 ? 5 : 1;
  const showLabel = (i) => (labelEvery === 1 ? true : i === 0 || (i + 1) % labelEvery === 0);

  const handlePointer = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left - PAD.l) / innerW;
    const idx = Math.round(ratio * (series.length - 1));
    setActive(Math.min(series.length - 1, Math.max(0, idx)));
  };

  const point = active === null ? null : series[active];
  const total = series.reduce((sum, p) => sum + p.value, 0);
  const best = series.reduce((a, b) => (b.value > a.value ? b : a));

  return (
    <div className="chart" ref={ref}>
      <p className="sr-only">
        {label}. Total {formatNaira(total)}. Highest point {best.label}: {formatNaira(best.value)}.{demo ? ' Demonstration data.' : ''}
      </p>
      <svg
        width={width}
        height={HEIGHT}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        role="img"
        aria-label={`${label} line chart${demo ? ' (demonstration data)' : ''}`}
        onPointerMove={handlePointer}
        onPointerDown={handlePointer}
        onPointerLeave={() => setActive(null)}
      >
        <defs>
          <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6035E0" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#6035E0" stopOpacity="0" />
          </linearGradient>
        </defs>

        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={width - PAD.r} y1={y(t)} y2={y(t)} className="chart__grid" />
            <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" className="chart__tick">
              {formatCompactNaira(t)}
            </text>
          </g>
        ))}

        {series.map((p, i) =>
          showLabel(i) ? (
            <text key={p.label + i} x={x(i)} y={HEIGHT - 8} textAnchor="middle" className="chart__tick">
              {p.label}
            </text>
          ) : null,
        )}

        <path d={smoothPath(prev)} className="chart__prev" fill="none" />
        <path d={areaPath} fill="url(#salesFill)" />
        <path d={linePath} className="chart__line" fill="none" />

        {series.length <= 12 &&
          line.map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r="3" className="chart__dot" />)}

        {point && (
          <g>
            <line x1={x(active)} x2={x(active)} y1={PAD.t} y2={PAD.t + innerH} className="chart__cursor" />
            <circle cx={x(active)} cy={y(point.value)} r="5.5" className="chart__dot chart__dot--active" />
          </g>
        )}
      </svg>

      {point && (
        <div
          className="chart__tip"
          style={{ left: Math.min(Math.max(x(active), 70), width - 70), top: y(point.value) }}
        >
          <strong>{formatNaira(point.value)}</strong>
          <span>{point.label}</span>
          <span className="chart__tip-prev">Before: {formatNaira(point.previous)}</span>
        </div>
      )}
    </div>
  );
}
