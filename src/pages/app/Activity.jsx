import PageTitle from '../../components/app/PageTitle.jsx';
import LoadState from '../../components/app/LoadState.jsx';
import Attention from '../../components/app/Attention.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { useAsync } from '../../hooks/useAsync.js';
import { useWorkspaceContext } from '../../hooks/WorkspaceContext.jsx';
import { describeAction } from '../../lib/exceptions.js';
import { formatWhen } from '../../lib/format.js';
import { listActivity } from '../../services/team.js';

export default function Activity() {
  const { data, loading, error } = useWorkspaceContext();
  const log = useAsync(() => listActivity(), 'activity');
  const rows = log.data || [];
  return (
    <>
      <PageTitle title="Activity" subtitle="What changed, who did it, and what needs a second look." />
      <LoadState loading={loading} error={error}>
        {data && <Attention data={data} limit={50} showAllLink={false} />}
        <section className="card panel">
          <h2 className="panel__title">Recent activity</h2>
          {log.error && <Notice tone="warning">{log.error.message}</Notice>}
          {!log.error && !log.loading && rows.length === 0 && <p className="panel__text">Nothing yet. Orders, payments, price changes and deliveries show here.</p>}
          <ul className="kv kv--lines">
            {rows.map((a) => (
              <li key={a.id}>
                <span>{describeAction(a)}<br /><span className="rowcard__sub">{a.actor}</span></span>
                <span className="rowcard__sub">{formatWhen(a.at)}</span>
              </li>
            ))}
          </ul>
        </section>
      </LoadState>
    </>
  );
}
