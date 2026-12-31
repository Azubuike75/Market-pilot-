import { useEffect } from 'react';
import { Router, useRouter } from './lib/router.jsx';
import { AuthProvider, useAuth } from './lib/auth.jsx';
import { usePageMeta } from './hooks/usePageMeta.js';
import Layout from './components/layout/Layout.jsx';
import AppShell from './components/app/AppShell.jsx';
import Home from './pages/Home.jsx';
import Features from './pages/Features.jsx';
import Pricing from './pages/Pricing.jsx';
import About from './pages/About.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import Dashboard from './pages/Dashboard.jsx';
import SetupNeeded from './pages/SetupNeeded.jsx';
import NotFound from './pages/NotFound.jsx';
import AppHome from './pages/app/AppHome.jsx';
import Orders from './pages/app/Orders.jsx';
import Products from './pages/app/Products.jsx';
import Payments from './pages/app/Payments.jsx';
import Settings from './pages/app/Settings.jsx';
import Insights from './pages/app/Insights.jsx';
import Assistant from './pages/app/Assistant.jsx';
import Deliveries from './pages/app/Deliveries.jsx';
import Track from './pages/Track.jsx';
import Store from './pages/Store.jsx';
import Rider from './pages/Rider.jsx';
import Market from './pages/Market.jsx';
import Privacy from './pages/Privacy.jsx';
import Terms from './pages/Terms.jsx';
import Refunds from './pages/Refunds.jsx';
import Contact from './pages/Contact.jsx';
import Billing from './pages/app/Billing.jsx';
import Activity from './pages/app/Activity.jsx';
import Branches from './pages/app/Branches.jsx';
import Customers from './pages/app/Customers.jsx';
import Promos from './pages/Promos.jsx';
import MyPromos from './pages/app/MyPromos.jsx';

// layout: 'site' (default) = navbar + footer, 'bare' = page draws its own chrome,
// 'app' = signed-in area; requires a session.
const routes = [
  { path: '/', component: Home },
  { path: '/features', component: Features },
  { path: '/pricing', component: Pricing },
  { path: '/about', component: About },
  { path: '/contact', component: Contact },
  { path: '/privacy', component: Privacy },
  { path: '/terms', component: Terms },
  { path: '/refunds', component: Refunds },
  { path: '/login', component: Login },
  { path: '/signup', component: Signup },
  { path: '/forgot-password', component: ForgotPassword },
  { path: '/reset-password', component: ResetPassword },
  { path: '/track', component: Track, layout: 'bare' },
  { path: '/market', component: Market },
  { path: '/promos', component: Promos },
  { path: '/store', component: Store, layout: 'bare' },
  { path: '/rider', component: Rider, layout: 'bare' },
  { path: '/dashboard', component: Dashboard, layout: 'bare' },
  { path: '/app', component: AppHome, layout: 'app' },
  { path: '/app/insights', component: Insights, layout: 'app' },
  { path: '/app/assistant', component: Assistant, layout: 'app' },
  { path: '/app/orders', component: Orders, layout: 'app' },
  { path: '/app/deliveries', component: Deliveries, layout: 'app' },
  { path: '/app/customers', component: Customers, layout: 'app' },
  { path: '/app/products', component: Products, layout: 'app' },
  { path: '/app/payments', component: Payments, layout: 'app' },
  { path: '/app/branches', component: Branches, layout: 'app' },
  { path: '/app/activity', component: Activity, layout: 'app' },
  { path: '/app/billing', component: Billing, layout: 'app' },
  { path: '/app/promos', component: MyPromos, layout: 'app' },
  { path: '/app/settings', component: Settings, layout: 'app' },
];

function Redirect({ to }) {
  const { navigate } = useRouter();
  useEffect(() => navigate(to, { replace: true }), [navigate, to]);
  return null;
}

function Shell() {
  const { path } = useRouter();
  const { session, loading, configured } = useAuth();
  usePageMeta();

  const match = routes.find((r) => r.path === path);
  const Page = match ? match.component : NotFound;

  if (match?.layout === 'bare') return <Page />;

  if (match?.layout === 'app') {
    if (!configured) {
      return (
        <Layout>
          <SetupNeeded />
        </Layout>
      );
    }
    if (loading) return <div className="splash"><div className="skeleton" style={{ width: 220, height: 16 }} /></div>;
    if (!session) return <Redirect to={`/login?next=${encodeURIComponent(path)}`} />;
    return (
      <AppShell>
        <Page />
      </AppShell>
    );
  }

  return (
    <Layout>
      <Page />
    </Layout>
  );
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <Shell />
      </AuthProvider>
    </Router>
  );
}
