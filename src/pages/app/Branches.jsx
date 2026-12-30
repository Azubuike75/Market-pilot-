import { useMemo, useState } from 'react';
import PageTitle from '../../components/app/PageTitle.jsx';
import LoadState from '../../components/app/LoadState.jsx';
import Notice from '../../components/ui/Notice.jsx';
import Button from '../../components/ui/Button.jsx';
import { useWorkspaceContext } from '../../hooks/WorkspaceContext.jsx';
import { branchReport } from '../../lib/branches.js';
import { formatNaira } from '../../lib/format.js';

const RANGES = [['30', 'Last 30 days'], ['all', 'All time']];

export default function Branches() {
  const { data, loading, error } = useWorkspaceContext();
  const [range, setRange] = useState('30');
  const rows = useMemo(() => {
    if (!data) return [];
    const since = range === 'all' ? null : new Date(Date.now() - 30 * 86400000);
    return branchReport(data, since);
  }, [data, range]);
  const none = data && (data.branches || []).length === 0;

  return (
    <>
      <PageTitle title="Branches" subtitle="Sales and money owed, branch by branch." />
      <LoadState loading={loading} error={error}>
        {none ? (
          <section className="card panel empty">
            <h2>No branches yet</h2>
            <p>Add your shops or locations in Settings. Branches are on the Professional and Enterprise plans.</p>
            <div><Button to="/app/settings">Open Settings</Button></div>
          </section>
        ) : (
          <>
            <div className="chips" role="group" aria-label="Period">
              {RANGES.map(([id, label]) => (
                <button key={id} type="button" className={`chip ${range === id ? 'is-active' : ''}`.trim()} aria-pressed={range === id} onClick={() => setRange(id)}>{label}</button>
              ))}
            </div>
            <ul className="rows">
              {rows.map((r) => (
                <li key={r.id} className="card rowcard">
                  <div className="rowcard__main">
                    <strong>{r.name}</strong>
                    <span className="rowcard__sub">{r.orders} order{r.orders === 1 ? '' : 's'}</span>
                  </div>
                  <div className="rowcard__side">
                    <strong>{formatNaira(r.sales)}</strong>
                    <span className="rowcard__sub">Received {formatNaira(r.received)}</span>
                    {r.outstanding > 0 && <span className="rowcard__sub">Owed {formatNaira(r.outstanding)}</span>}
                  </div>
                </li>
              ))}
            </ul>
            <Notice>Stock is shared across all branches. Company expenses are not split by branch.</Notice>
          </>
        )}
      </LoadState>
    </>
  );
}
