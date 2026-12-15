import Logo from '../components/ui/Logo.jsx';
import Button from '../components/ui/Button.jsx';
import Badge from '../components/ui/Badge.jsx';
import Icon from '../components/ui/Icon.jsx';
import StatCards from '../components/dashboard/StatCards.jsx';
import SalesChartCard from '../components/dashboard/SalesChartCard.jsx';
import TransactionsCard from '../components/dashboard/TransactionsCard.jsx';
import LowStockCard from '../components/dashboard/LowStockCard.jsx';
import AssistantCard from '../components/dashboard/AssistantCard.jsx';
import { useDashboardData } from '../hooks/useDashboardData.js';
import { useActiveSection } from '../hooks/useActiveSection.js';
import { DEMO_NOTICE, DEMO_BUSINESS } from '../data/demo.js';

const sections = [
  { id: 'overview', label: 'Overview', icon: 'grid' },
  { id: 'sales', label: 'Sales', icon: 'analytics' },
  { id: 'transactions', label: 'Transactions', icon: 'payments' },
  { id: 'inventory', label: 'Inventory', icon: 'inventory' },
];
const ids = sections.map((s) => s.id);

function goTo(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function SectionNav({ active, className }) {
  return (
    <nav className={className} aria-label="Dashboard sections">
      {sections.map((s) => (
        <button
          key={s.id}
          type="button"
          className={`dnav__btn ${active === s.id ? 'is-active' : ''}`.trim()}
          aria-current={active === s.id ? 'true' : undefined}
          onClick={() => goTo(s.id)}
        >
          <Icon name={s.icon} size={18} />
          {s.label}
        </button>
      ))}
    </nav>
  );
}

export default function Dashboard() {
  const { data } = useDashboardData();
  const active = useActiveSection(ids);

  return (
    <div className="app">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="app__bar">
        <div className="app__bar-inner">
          <Logo />
          <div className="app__bar-actions">
            <Badge tone="purple" className="hide-sm">{DEMO_NOTICE}</Badge>
            <Button to="/" variant="ghost" size="sm">Back to website</Button>
            <Button to="/signup" size="sm" className="hide-sm">Get started free</Button>
          </div>
        </div>
        <SectionNav active={active} className="dnav dnav--tabs" />
      </header>

      <div className="app__body">
        <aside className="app__side">
          <SectionNav active={active} className="dnav dnav--side" />
          <div className="app__demo">
            <Badge tone="purple">{DEMO_NOTICE}</Badge>
            <p>Every figure here is invented to show how MarketPilot will look. Nothing is connected to a real business.</p>
          </div>
        </aside>

        <main id="main" tabIndex={-1} className="app__main">
          <div className="app__title" id="overview">
            <div>
              <h1>Overview</h1>
              <p>{DEMO_BUSINESS} · Last 30 days</p>
            </div>
            <Badge tone="purple" className="show-sm">{DEMO_NOTICE}</Badge>
          </div>

          <StatCards stats={data?.stats} />
          <SalesChartCard id="sales" series={data?.series} demo />
          <TransactionsCard id="transactions" transactions={data?.transactions} />
          <div className="duo duo--end" id="inventory">
            <LowStockCard items={data?.lowStock} />
            <AssistantCard />
          </div>
        </main>
      </div>
    </div>
  );
}
