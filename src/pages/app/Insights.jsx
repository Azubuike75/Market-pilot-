import { useMemo, useState } from 'react';
import PageTitle from '../../components/app/PageTitle.jsx';
import LoadState from '../../components/app/LoadState.jsx';
import Summary from '../../components/insights/Summary.jsx';
import TrendChart from '../../components/insights/TrendChart.jsx';
import { ProductInsights, RestockList } from '../../components/insights/Products.jsx';
import Button from '../../components/ui/Button.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { useInsights } from '../../hooks/useInsights.js';
import { askAi, isAiEnabled } from '../../services/intelligence.js';
import { buildReport, hasRecords, PERIODS } from '../../lib/insights.js';
import Upgrade from '../../components/app/Upgrade.jsx';
import { usePlan } from '../../hooks/usePlan.js';
import { planAtLeast } from '../../lib/billing.js';

const TABS = [['summary', 'Dashboard'], ['report', 'Report'], ['products', 'Products'], ['restock', 'Restock']];

function Chips({ options, value, onChange, label }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map(([id, text]) => (
        <button key={id} type="button" className={`chip ${value === id ? 'is-active' : ''}`.trim()} aria-pressed={value === id} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  );
}

function Report({ data, period, full }) {
  const sections = useMemo(() => buildReport(data, period).filter((s) => full || !['Potential problems', 'Opportunities'].includes(s.title)), [data, period, full]);
  const [ai, setAi] = useState({ period: null, text: null, error: null, busy: false });
  const write = async () => {
    setAi({ period, text: null, error: null, busy: true });
    const res = await askAi({ mode: 'report', period });
    setAi({ period, ...res, busy: false });
  };
  return (
    <>
      {isAiEnabled && full && (
        <section className="card panel" aria-label="AI-written report">
          <h3 className="panel__title">AI-written report</h3>
          {ai.period === period && ai.text && <p className="panel__text pre">{ai.text}</p>}
          {ai.period === period && ai.error && <Notice tone="warning" role="alert">{ai.error} The report below is unaffected.</Notice>}
          <div><Button size="sm" onClick={write} disabled={ai.busy}>{ai.busy ? 'Writing…' : 'Write with AI'}</Button></div>
          <p className="stat__hint">AI text can misread figures. Check it against the report below.</p>
        </section>
      )}
      {sections.map((s) => (
        <section className="card panel" key={s.title} aria-label={s.title}>
          <h3 className="panel__title">{s.title}</h3>
          <ul className="bullets">{s.lines.map((line) => <li key={line}>{line}</li>)}</ul>
        </section>
      ))}
    </>
  );
}

export default function Insights() {
  const { data, error, loading, reload } = useInsights();
  const [tab, setTab] = useState('summary');
  const [period, setPeriod] = useState('this_month');
  const [span, setSpan] = useState('months');
  const { plan, loading: checking } = usePlan();
  const needs = tab === 'summary' ? 'free' : tab === 'report' ? 'starter' : 'business';
  const full = planAtLeast(plan, 'business');
  const locked = !planAtLeast(plan, needs);
  const highlights = data && hasRecords(data) ? buildReport(data, period).filter((s) => ['Potential problems', 'Opportunities'].includes(s.title)) : [];

  return (
    <>
      <PageTitle title="Insights" subtitle="Worked out from your own records." action={<Button variant="secondary" size="sm" onClick={reload} disabled={loading}>Refresh</Button>} />
      <Chips label="Section" options={TABS} value={tab} onChange={setTab} />
      {tab !== 'restock' && <Chips label="Period" options={Object.entries(PERIODS).map(([id, p]) => [id, p.label])} value={period} onChange={setPeriod} />}
      <LoadState loading={checking || (loading && !data)} error={error}>
        {locked && <Upgrade plan={needs} what={needs === 'starter' ? 'Reports' : 'This section'} />}
        {data && !hasRecords(data) && (
          <Notice title="Not enough data yet">Record orders, payments and expenses, and your insights will appear here.</Notice>
        )}
        {data && !locked && tab === 'summary' && (
          <>
            <Summary data={data} period={period} />
            {full && highlights.map((s) => (
              <section className="card panel" key={s.title} aria-label={s.title}>
                <h3 className="panel__title">{s.title}</h3>
                <ul className="bullets">{s.lines.map((line) => <li key={line}>{line}</li>)}</ul>
              </section>
            ))}
            {full ? (
              <>
                <Chips label="Trend length" options={[['months', '12 months'], ['weeks', '8 weeks']]} value={span} onChange={setSpan} />
                <TrendChart key={`s${span}`} rows={data[span]} field="sales" title="Order value trend (paid or not)" monthly={span === 'months'} />
                <TrendChart key={`p${span}`} rows={data[span]} field="net_profit" title="Net profit trend" monthly={span === 'months'} />
              </>
            ) : (
              <Upgrade plan="business" what="Trends and warnings" />
            )}
          </>
        )}
        {data && !locked && tab === 'report' && <Report data={data} period={period} full={full} />}
        {data && !locked && tab === 'products' && <ProductInsights data={data} period={period} />}
        {data && !locked && tab === 'restock' && <RestockList data={data} />}
      </LoadState>
    </>
  );
}
