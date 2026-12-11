import Badge from '../ui/Badge.jsx';
import { formatNaira } from '../../lib/format.js';

const tone = { Paid: 'green', Pending: 'amber', Failed: 'red' };

export default function TransactionsCard({ transactions, id }) {
  return (
    <section className="card panel" id={id} aria-label="Recent transactions">
      <div className="panel__head">
        <h3 className="panel__title">Recent transactions</h3>
      </div>
      {transactions && transactions.length === 0 ? (
        <p className="empty-note">No transactions yet.</p>
      ) : transactions ? (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Customer</th>
                <th scope="col">Method</th>
                <th scope="col">When</th>
                <th scope="col" className="table__num">Amount</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((t) => (
                <tr key={t.key ?? t.id}>
                  <td data-label="Customer">
                    <span className="table__name">{t.customer}</span>
                    <span className="table__ref">{t.id}</span>
                  </td>
                  <td data-label="Method">{t.method}</td>
                  <td data-label="When">{t.when}</td>
                  <td data-label="Amount" className="table__num">{formatNaira(t.amount)}</td>
                  <td data-label="Status">
                    <Badge tone={tone[t.status]}>{t.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="skeleton" style={{ height: 280 }} />
      )}
    </section>
  );
}
