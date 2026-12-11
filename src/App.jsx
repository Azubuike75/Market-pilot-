import { Router, useRouter } from './lib/router.jsx';
import { usePageMeta } from './hooks/usePageMeta.js';
import Layout from './components/layout/Layout.jsx';
import Home from './pages/Home.jsx';
import Features from './pages/Features.jsx';
import Pricing from './pages/Pricing.jsx';
import About from './pages/About.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import Dashboard from './pages/Dashboard.jsx';
import NotFound from './pages/NotFound.jsx';

// `layout: 'bare'` pages draw their own chrome (the dashboard has its own app shell).
const routes = [
  { path: '/', component: Home },
  { path: '/features', component: Features },
  { path: '/pricing', component: Pricing },
  { path: '/about', component: About },
  { path: '/login', component: Login },
  { path: '/signup', component: Signup },
  { path: '/forgot-password', component: ForgotPassword },
  { path: '/dashboard', component: Dashboard, layout: 'bare' },
];

function Shell() {
  const { path } = useRouter();
  usePageMeta();
  const match = routes.find((r) => r.path === path);
  const Page = match ? match.component : NotFound;

  if (match?.layout === 'bare') return <Page />;
  return (
    <Layout>
      <Page />
    </Layout>
  );
}

export default function App() {
  return (
    <Router>
      <Shell />
    </Router>
  );
}
