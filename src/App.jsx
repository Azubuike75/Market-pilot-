import { lazy, Suspense, useEffect } from 'react';
import { Router, useRouter } from './lib/router.jsx';
import { AuthProvider, useAuth } from './lib/auth.jsx';
import { usePageMeta } from './hooks/usePageMeta.js';
import Layout from './components/layout/Layout.jsx';
import AppShell from './components/app/AppShell.jsx';
import Home from './pages/Home.jsx';
// Each page downloads only when opened. After a new deploy an old file may be gone,
// so reload once to pick up the new one.
const page = (load) =>
  lazy(() =>
    load().then(
      (m) => {
        try { sessionStorage.removeItem('mp-reload'); } catch { /* ignore */ }
        return m;
      },
      (error) => {
        try {
          if (!sessionStorage.getItem('mp-reload')) {
            sessionStorage.setItem('mp-reload', '1');
            window.location.reload();
            return new Promise(() => {});
          }
        } catch { /* storage blocked: show the error */ }
        throw error;
      },
    ),
  );

const loading = <div className="splash"><div className="skeleton" style={{ width: 220, height: 16 }} /></div>;

const Features = page(() => import('./pages/Features.jsx'));
const Pricing = page(() => import('./pages/Pricing.jsx'));
const About = page(() => import('./pages/About.jsx'));
const Login = page(() => import('./pages/Login.jsx'));
const Signup = page(() => import('./pages/Signup.jsx'));
const ForgotPassword = page(() => import('./pages/ForgotPassword.jsx'));
const ResetPassword = page(() => import('./pages/ResetPassword.jsx'));
const Dashboard = page(() => import('./pages/Dashboard.jsx'));
const SetupNeeded = page(() => import('./pages/SetupNeeded.jsx'));
const NotFound = page(() => import('./pages/NotFound.jsx'));
const AppHome = page(() => import('./pages/app/AppHome.jsx'));
const Orders = page(() => import('./pages/app/Orders.jsx'));
const Products = page(() => import('./pages/app/Products.jsx'));
const Payments = page(() => import('./pages/app/Payments.jsx'));
const Settings = page(() => import('./pages/app/Settings.jsx'));
const Insights = page(() => import('./pages/app/Insights.jsx'));
const Assistant = page(() => import('./pages/app/Assistant.jsx'));
const Deliveries = page(() => import('./pages/app/Deliveries.jsx'));
const Track = page(() => import('./pages/Track.jsx'));
const Store = page(() => import('./pages/Store.jsx'));
const Rider = page(() => import('./pages/Rider.jsx'));
const Market = page(() => import('./pages/Market.jsx'));
const Privacy = page(() => import('./pages/Privacy.jsx'));
const Terms = page(() => import('./pages/Terms.jsx'));
const Refunds = page(() => import('./pages/Refunds.jsx'));
const Contact = page(() => import('./pages/Contact.jsx'));
const Billing = page(() => import('./pages/app/Billing.jsx'));
const Activity = page(() => import('./pages/app/Activity.jsx'));
const Branches = page(() => import('./pages/app/Branches.jsx'));
const Customers = page(() => import('./pages/app/Customers.jsx'));
const Promos = page(() => import('./pages/Promos.jsx'));
const MyPromos = page(() => import('./pages/app/MyPromos.jsx'));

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

  if (match?.layout === 'bare') return <Suspense fallback={loading}><Page /></Suspense>;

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
        <Suspense fallback={loading}><Page /></Suspense>
      </AppShell>
    );
  }

  return (
    <Layout>
      <Suspense fallback={loading}><Page /></Suspense>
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
