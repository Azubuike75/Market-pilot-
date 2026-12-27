import Logo from '../ui/Logo.jsx';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';
import { NavLink, useRouter } from '../../lib/router.jsx';
import { signOut } from '../../services/auth.js';
import { WorkspaceProvider, useWorkspaceContext } from '../../hooks/WorkspaceContext.jsx';

const nav = [
  { to: '/app', label: 'Overview', icon: 'grid' },
  { to: '/app/insights', label: 'Insights', icon: 'analytics' },
  { to: '/app/assistant', label: 'Assistant', icon: 'sparkles' },
  { to: '/app/orders', label: 'Orders', icon: 'orders' },
  { to: '/app/deliveries', label: 'Deliveries', icon: 'truck' },
  { to: '/app/products', label: 'Products', icon: 'inventory' },
  { to: '/app/payments', label: 'Payments', icon: 'payments' },
  { to: '/app/billing', label: 'Billing', icon: 'naira' },
  { to: '/app/settings', label: 'Settings', icon: 'users' },
];

function NavItems({ className }) {
  return (
    <nav className={className} aria-label="App sections">
      {nav.map((item) => (
        <NavLink key={item.to} to={item.to} className="dnav__btn">
          <Icon name={item.icon} size={18} />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

function Frame({ children }) {
  const { navigate } = useRouter();
  const { data } = useWorkspaceContext();

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="app">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="app__bar">
        <div className="app__bar-inner">
          <Logo to="/app" />
          <div className="app__bar-actions">
            <span className="app__biz hide-sm">{data?.business?.name}</span>
            <Button variant="ghost" size="sm" onClick={handleSignOut}>Sign out</Button>
          </div>
        </div>
        <NavItems className="dnav dnav--tabs" />
      </header>
      <div className="app__body">
        <aside className="app__side">
          <NavItems className="dnav dnav--side" />
        </aside>
        <main id="main" tabIndex={-1} className="app__main">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function AppShell({ children }) {
  return (
    <WorkspaceProvider>
      <Frame>{children}</Frame>
    </WorkspaceProvider>
  );
}
