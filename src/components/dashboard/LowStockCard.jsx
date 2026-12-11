import Icon from '../ui/Icon.jsx';
import Badge from '../ui/Badge.jsx';

export default function LowStockCard({ items, limit, id }) {
  const shown = items ? items.slice(0, limit || items.length) : null;
  return (
    <section className="card panel" id={id} aria-label="Low-stock notifications">
      <div className="panel__head">
        <h3 className="panel__title">Low-stock notifications</h3>
        {items && <Badge tone="amber">{items.length} items</Badge>}
      </div>
      {shown && shown.length === 0 ? (
        <p className="empty-note">Nothing is running low.</p>
      ) : shown ? (
        <ul className="stock">
          {shown.map((item) => {
            const ratio = item.reorderAt ? item.stock / item.reorderAt : 0;
            const critical = ratio <= 0.3;
            return (
              <li key={item.name} className="stock__item">
                <span className={`stock__icon ${critical ? 'stock__icon--critical' : ''}`.trim()}>
                  <Icon name="alert" size={16} />
                </span>
                <div className="stock__body">
                  <p className="stock__name">{item.name}</p>
                  <div
                    className="meter"
                    role="img"
                    aria-label={`${item.stock} left, reorder level ${item.reorderAt}`}
                  >
                    <span
                      className={`meter__fill ${critical ? 'meter__fill--critical' : ''}`.trim()}
                      style={{ width: `${Math.max(6, Math.min(100, ratio * 100))}%` }}
                    />
                  </div>
                </div>
                <p className="stock__count">
                  <strong>{item.stock} left</strong>
                  <span>Reorder at {item.reorderAt}</span>
                </p>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="skeleton" style={{ height: 200 }} />
      )}
    </section>
  );
}
