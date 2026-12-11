import Badge from '../ui/Badge.jsx';
import Icon from '../ui/Icon.jsx';

// Small illustrative mock-ups. All figures are invented for illustration.
const orders = [
  ['Order MP-1043', 'New', 'purple'],
  ['Order MP-1042', 'Packed', 'amber'],
  ['Order MP-1041', 'Delivered', 'green'],
];
const payments = [
  ['Bank transfer', '₦48,500', 'Paid', 'green'],
  ['Cash', '₦7,400', 'Paid', 'green'],
  ['Bank transfer', '₦96,000', 'Pending', 'amber'],
];
const stock = [
  ['Peak milk tin', 25, true],
  ['Spaghetti carton', 30, true],
  ['Indomie carton', 88, false],
];
const bars = [38, 52, 44, 70, 62, 90, 74];

export default function FeatureVisual({ kind }) {
  return (
    <div className="visual" aria-hidden="true">
      {kind === 'orders' && (
        <ul className="visual__list">
          {orders.map(([name, status, tone]) => (
            <li key={name}>
              <span className="visual__dot" />
              <span className="visual__grow">{name}</span>
              <Badge tone={tone}>{status}</Badge>
            </li>
          ))}
        </ul>
      )}
      {kind === 'payments' && (
        <ul className="visual__list">
          {payments.map(([method, amount, status, tone], i) => (
            <li key={i}>
              <span className="visual__grow">{method}</span>
              <strong>{amount}</strong>
              <Badge tone={tone}>{status}</Badge>
            </li>
          ))}
          <li className="visual__total">
            <span className="visual__grow">Outstanding</span>
            <strong>₦96,000</strong>
          </li>
        </ul>
      )}
      {kind === 'inventory' && (
        <ul className="visual__list visual__list--stock">
          {stock.map(([name, pct, low]) => (
            <li key={name}>
              <span>{name}</span>
              <div className="meter">
                <span className={`meter__fill ${low ? 'meter__fill--critical' : ''}`.trim()} style={{ width: `${pct}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {kind === 'analytics' && (
        <div className="visual__bars">
          {bars.map((h, i) => (
            <span key={i} style={{ height: `${h}%` }} />
          ))}
        </div>
      )}
      {kind === 'assistant' && (
        <div className="visual__chat">
          <div className="visual__chip">Which items sold best this week?</div>
          <div className="visual__chip">What should I restock?</div>
          <div className="visual__input">
            <Icon name="sparkles" size={16} />
            <span>Not available yet</span>
          </div>
        </div>
      )}
      {kind === 'store' && (
        <div className="visual__store">
          {['Ankara print', 'Rice 50kg', 'Phone charger', 'Vegetable oil'].map((name, i) => (
            <div key={name} className="visual__product">
              <span className={`visual__swatch visual__swatch--${i}`} />
              <p>{name}</p>
              <span className="visual__btn">Add</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
