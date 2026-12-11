import Button from '../components/ui/Button.jsx';
import Icon from '../components/ui/Icon.jsx';
import Badge from '../components/ui/Badge.jsx';
import Faq from '../components/ui/Faq.jsx';
import SectionHeader from '../components/ui/SectionHeader.jsx';
import PricingCards from '../components/ui/PricingCards.jsx';
import DashboardPreviewFrame from '../components/dashboard/DashboardPreviewFrame.jsx';
import TransactionsCard from '../components/dashboard/TransactionsCard.jsx';
import LowStockCard from '../components/dashboard/LowStockCard.jsx';
import { Link } from '../lib/router.jsx';
import { features } from '../data/content.js';
import { useDashboardData } from '../hooks/useDashboardData.js';

const goals = [
  { icon: 'naira', title: 'Naira first', text: 'Sales, costs and profit shown in ₦.' },
  { icon: 'phone', title: 'Phone friendly', text: 'Every screen is designed for a phone first.' },
  { icon: 'users', title: 'Made for small teams', text: 'No accounting background needed.' },
  { icon: 'globe', title: 'Ready to grow', text: 'More countries and currencies are planned.' },
];

function FlightPath() {
  return (
    <svg className="hero__path" viewBox="0 0 1200 700" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path
        d="M 560 730 C 700 690, 860 320, 1230 40"
        fill="none"
        stroke="#B8A4FA"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="1 11"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export default function Home() {
  const { data } = useDashboardData();

  return (
    <>
      <section className="hero">
        <FlightPath />
        <div className="container hero__grid">
          <div className="hero__copy">
            <h1>
              Run Your Business Smarter.
              <span className="hero__second"> Grow Without Limits.</span>
            </h1>
            <p className="hero__lead">
              MarketPilot brings your orders, payments, inventory and finances into one simple dashboard, so you always
              know where your business stands. Built first for small and medium-sized businesses in Nigeria.
            </p>
            <div className="actions">
              <Button to="/signup" size="lg">Get Started Free</Button>
              <Button to="/features" variant="secondary" size="lg">Explore Features</Button>
            </div>
            <p className="hero__note">
              Early preview. The dashboard shown here uses demonstration data, and{' '}
              <Link to="/dashboard">you can open the full preview</Link>.
            </p>
          </div>
          <DashboardPreviewFrame />
        </div>
      </section>

      <section className="goals" aria-label="Design goals">
        <div className="container goals__grid">
          {goals.map((g) => (
            <div key={g.title} className="goal">
              <span className="goal__icon">
                <Icon name={g.icon} size={20} />
              </span>
              <div>
                <h2 className="goal__title">{g.title}</h2>
                <p>{g.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="features-title">
        <div className="container">
          <SectionHeader
            id="features-title"
            title="Everything you need to run the day"
            lead="Six tools, designed to work together. Some are in development and some are planned, and each is labelled."
            action={<Button to="/features" variant="secondary">See all features</Button>}
          />
          <div className="feature-grid">
            {features.map((f) => (
              <article key={f.id} className="card feature-card">
                <span className="feature-card__icon">
                  <Icon name={f.icon} size={22} />
                </span>
                <h3>{f.title}</h3>
                <p>{f.summary}</p>
                <Badge tone={f.status === 'Planned' ? 'neutral' : 'purple'}>{f.status}</Badge>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--navy" aria-labelledby="dash-title">
        <div className="container">
          <SectionHeader
            id="dash-title"
            inverse
            title="Know what is selling, what is owed and what is running out"
            lead="A preview of the transactions and stock alerts you will see every day. All figures are demonstration data."
            action={<Button to="/dashboard" variant="light">Open dashboard preview</Button>}
          />
          <div className="duo">
            <TransactionsCard transactions={data?.transactions?.slice(0, 5)} />
            <LowStockCard items={data?.lowStock} />
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="pricing-title">
        <div className="container">
          <SectionHeader
            id="pricing-title"
            title="Simple pricing, in naira"
            lead="These are introductory proposed packages. Nothing can be purchased yet, and prices may change before launch."
            action={<Button to="/pricing" variant="secondary">Compare packages</Button>}
          />
          <PricingCards />
        </div>
      </section>

      <section className="section section--soft" id="faq" aria-labelledby="faq-title">
        <div className="container narrow">
          <SectionHeader id="faq-title" title="Frequently asked questions" />
          <Faq />
        </div>
      </section>

      <section className="cta" aria-label="Get started">
        <div className="container cta__inner">
          <h2>See how your business could look in MarketPilot.</h2>
          <div className="actions">
            <Button to="/dashboard" variant="light" size="lg">Open dashboard preview</Button>
            <Button to="/signup" variant="outline-light" size="lg">Get Started Free</Button>
          </div>
        </div>
      </section>
    </>
  );
}
