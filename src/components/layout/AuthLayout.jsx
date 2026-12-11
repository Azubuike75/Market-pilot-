import Logo from '../ui/Logo.jsx';
import Icon from '../ui/Icon.jsx';

const points = ['Orders, payments and stock in one place', 'Prices and profit shown in naira', 'Designed for your phone first'];

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <section className="auth">
      <aside className="auth__panel">
        <Logo inverse />
        <h2>Your Business. Under Control.</h2>
        <ul>
          {points.map((p) => (
            <li key={p}>
              <Icon name="check" size={18} />
              {p}
            </li>
          ))}
        </ul>
        <p className="auth__note">Early preview. Accounts are not live yet.</p>
      </aside>
      <div className="auth__main">
        <div className="card auth__card">
          <h1>{title}</h1>
          <p className="auth__sub">{subtitle}</p>
          {children}
        </div>
      </div>
    </section>
  );
}
