import Logo from '../ui/Logo.jsx';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';
import { NavLink, useRouter } from '../../lib/router.jsx';
import { signOut } from '../../services/auth.js';
import { useAuth } from '../../lib/auth.jsx';
import { WorkspaceProvider, useWorkspaceContext } from '../../hooks/WorkspaceContext.jsx';

const nav = [
  { to: '/app', label: 'Overview', icon: 'grid' },
  { to: '/app/insights', label: 'Insights', icon: 'analytics', hideRestricted: true },
  { to: '/app/assistant', label: 'Assistant', icon: 'sparkles', hideRestricted: true },
  { to: '/app/orders', label: 'Orders', icon: 'orders' },
  { to: '/app/customers', label: 'Customers', icon: 'users' },
  { to: '/app/deliveries', label: 'Deliveries', icon: 'truck' },
  { to: '/app/branches', label: 'Branches', icon: 'store', needsBranches: true },
  { to: '/app/products', label: 'Products', icon: 'inventory' },
  { to: '/app/payments', label: 'Payments', icon: 'payments' },
  { to: '/app/promos', label: 'Promos', icon: 'sparkles', ownerOnly: true },
  { to: '/app/activity', label: 'Activity', icon: 'list' },
  { to: '/app/billing', label: 'Billing', icon: 'naira', ownerOnly: true },
  { to: '/app/settings', label: 'Settings', icon: 'users' },
];

function NavItems({ className }) {
  const { user } = useAuth();
  const { data } = useWorkspaceContext();
  // Staff (people the owner invited) do not see Billing. The database blocks it too.
  const staff = Boolean(data?.business && user && data.business.owner_id !== user.id);
  const restricted = Boolean(data?.myBranch);
  const hasBranches = (data?.branches || []).length > 0;
  return (
    <nav className={className} aria-label="App sections">
      {nav.filter((item) => !(item.ownerOnly && staff) && !(item.hideRestricted && restricted) && !(item.needsBranches && (!hasBranches || restricted))).map((item) => (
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
