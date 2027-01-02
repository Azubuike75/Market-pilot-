import AppStatus from './AppStatus.jsx';
import Logo from '../ui/Logo.jsx';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';
import { useEffect, useState } from 'react';
import { Link, NavLink, useRouter } from '../../lib/router.jsx';
import { signOut } from '../../services/auth.js';
import { clearRef, pendingRef } from '../../lib/referral.js';
import { claimReferral } from '../../services/referral.js';
import { useAuth } from '../../lib/auth.jsx';
import { WorkspaceProvider, useWorkspaceContext } from '../../hooks/WorkspaceContext.jsx';

const nav = [
  { to: '/app', label: 'Overview', icon: 'grid' },
  { to: '/app/insights', label: 'Insights', icon: 'analytics', hideRestricted: true },
  { to: '/app/assistant', label: 'Business Q&A', icon: 'sparkles', hideRestricted: true },
  { to: '/app/orders', label: 'Orders', icon: 'orders' },
  { to: '/app/customers', label: 'Customers', icon: 'users' },
  { to: '/app/deliveries', label: 'Transport', icon: 'truck' },
  { to: '/app/branches', label: 'Branches', icon: 'store', needsBranches: true },
  { to: '/app/products', label: 'Products', icon: 'inventory' },
  { to: '/app/payments', label: 'Payments', icon: 'payments' },
  { to: '/app/promos', label: 'Promos', icon: 'sparkles', ownerOnly: true },
  { to: '/app/activity', label: 'Activity', icon: 'list' },
  { to: '/app/billing', label: 'Billing', icon: 'naira', ownerOnly: true },
  { to: '/app/settings', label: 'Settings', icon: 'users' },
];

function useNav() {
  const { user } = useAuth();
  const { data } = useWorkspaceContext();
  // Staff (people the owner invited) do not see Billing. The database blocks it too.
  const staff = Boolean(data?.business && user && data.business.owner_id !== user.id);
  const restricted = Boolean(data?.myBranch);
  const hasBranches = (data?.branches || []).length > 0;
  return nav.filter((item) => !(item.ownerOnly && staff) && !(item.hideRestricted && restricted) && !(item.needsBranches && (!hasBranches || restricted)));
}

function NavItems({ className, items }) {
  return (
    <nav className={className} aria-label="App sections">
      {items.map((item) => (
        <NavLink key={item.to} to={item.to} className="dnav__btn">
          <Icon name={item.icon} size={18} />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

// Phones: four places you use all day, everything else under More.
const MAIN = ['/app', '/app/orders', '/app/products'];

function PhoneBar() {
  const items = useNav();
  const { path } = useRouter();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const [home, orders, products] = MAIN.map((to) => items.find((i) => i.to === to));
  const rest = items.filter((i) => !MAIN.includes(i.to));
  const tab = (item, label = item.label) => (
    <NavLink to={item.to} className="bbar__btn" onClick={() => setOpen(false)}>
      <Icon name={item.icon} size={20} />
      {label}
    </NavLink>
  );
  return (
    <div className="bbar">
      {open && <NavItems className="bbar__sheet" items={rest} />}
      <nav className="bbar__row" aria-label="Main">
        {tab(home, 'Home')}
        {tab(orders)}
        <Link to="/app/orders#new" className="bbar__add" aria-label="New order" onClick={() => setOpen(false)}>+</Link>
        {tab(products)}
        <button type="button" className={`bbar__btn ${open || rest.some((i) => i.to === path) ? 'is-active' : ''}`} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <Icon name="menu" size={20} />
          More
        </button>
      </nav>
    </div>
  );
}

function Frame({ children }) {
  const { navigate } = useRouter();
  const { data } = useWorkspaceContext();
  const items = useNav();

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
      </header>
      <AppStatus />
      <div className="app__body">
        <aside className="app__side">
          <NavItems className="dnav dnav--side" items={items} />
        </aside>
        <main id="main" tabIndex={-1} className="app__main">
          {children}
        </main>
      </div>
      <PhoneBar />
    </div>
  );
}

export default function AppShell({ children }) {
  // A new seller who came through a referral link: tell the database once, then forget the code.
  // The code also travels inside the sign-up details, so it still works if they confirm their email on another phone or browser.
  const { user } = useAuth();
  useEffect(() => {
    const code = pendingRef() || user?.user_metadata?.ref;
    if (!code || !user) return;
    claimReferral(code).then(() => clearRef());
  }, [user?.id]);
  return (
    <WorkspaceProvider>
      <Frame>{children}</Frame>
    </WorkspaceProvider>
  );
}
