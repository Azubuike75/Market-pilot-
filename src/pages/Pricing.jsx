import Notice from '../components/ui/Notice.jsx';
import PricingCards from '../components/ui/PricingCards.jsx';
import Faq from '../components/ui/Faq.jsx';
import SectionHeader from '../components/ui/SectionHeader.jsx';
import { faqs } from '../data/content.js';

const billingFaqs = faqs.filter((f) => /prices|payments|today/i.test(f.q));

export default function Pricing() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <h1 className="page-title">Introductory proposed pricing</h1>
          <p className="lead">
            Four packages, priced in naira. Start free and move up when your business needs more.
          </p>
          <Notice title="These packages are proposals">
            Subscriptions are being tested with Paystack in test mode, so no real money is charged yet. Each payment
            buys 30 days and does not renew by itself. Prices and included features may change before launch.
          </Notice>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <PricingCards />
        </div>
      </section>

      <section className="section section--soft">
        <div className="container narrow">
          <SectionHeader title="Questions about pricing" />
          <Faq items={billingFaqs} />
        </div>
      </section>
    </>
  );
}
