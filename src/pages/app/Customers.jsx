import { useMemo, useState } from 'react';
import PageTitle from '../../components/app/PageTitle.jsx';
import LoadState from '../../components/app/LoadState.jsx';
import { useWorkspaceContext } from '../../hooks/WorkspaceContext.jsx';
import { Link } from '../../lib/router.jsx';
import { buildCustomers } from '../../lib/customers.js';
import { formatDate, formatNaira, orderRef } from '../../lib/format.js';

export default function Customers() {
  const { data, loading, error } = useWorkspaceContext();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState('');
  const all = useMemo(() => buildCustomers(data?.orders ?? [], data?.payments ?? []), [data?.orders, data?.payments]);
  const term = q.trim().toLowerCase();
  const shown = term ? all.filter((c) => `${c.name} ${c.phone}`.toLowerCase().includes(term)) : all;
  const owed = all.reduce((s, c) => s + c.owed, 0);

  return (
    <>
      <PageTitle title="Customers" subtitle={`${all.length} customers · ${formatNaira(owed)} owed to you`} />
      <LoadState loading={loading} error={error}>
        {all.length === 0 ? (
          <section className="card panel empty">
            <h2>No customers yet</h2>
            <p>They appear here when you record orders.</p>
          </section>
        ) : (
          <>
            <input type="search" className="input" placeholder="Search name or phone" aria-label="Search customers" value={q} onChange={(e) => setQ(e.target.value)} />
            <ul className="rows">
              {shown.map((c) => (
                <li key={c.key} className="card order">
                  <button type="button" className="order__head" aria-expanded={open === c.key} onClick={() => setOpen(open === c.key ? '' : c.key)}>
                    <span className="order__who">
                      <strong>{c.name}</strong>
                      <span>{c.orders} {c.orders === 1 ? 'order' : 'orders'} · last {formatDate(c.last)}</span>
                    </span>
                    <span className="order__sum">
                      <strong>{formatNaira(c.spent)}</strong>
                      {c.owed > 0 && <span>Owes {formatNaira(c.owed)}</span>}
                    </span>
                  </button>
                  {open === c.key && (
                    <div className="order__body">
                      {c.phone && (
                        <div className="actions">
                          <a className="btn btn--secondary" href={`tel:${c.phone}`}>Call</a>
                          {c.number && <a className="btn btn--secondary" href={`https://wa.me/${c.number}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
                        </div>
                      )}
                      <ul className="kv">
                        {c.history.map((h) => (
                          <li key={h.id}>
                            <Link to={`/app/orders#order-${h.id}`}>{orderRef(h.id)} · {formatDate(h.at)}</Link>
                            <strong>{formatNaira(h.total)}{h.balance > 0 ? ` (owes ${formatNaira(h.balance)})` : ''}</strong>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </LoadState>
    </>
  );
}
