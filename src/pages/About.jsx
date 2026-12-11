import Button from '../components/ui/Button.jsx';
import Badge from '../components/ui/Badge.jsx';
import Icon from '../components/ui/Icon.jsx';
import SectionHeader from '../components/ui/SectionHeader.jsx';
import { roadmap } from '../data/content.js';

const beliefs = [
  { icon: 'list', title: 'Simple first', text: 'If a record takes longer than the sale, nobody keeps it up. We aim for a few taps.' },
  { icon: 'analytics', title: 'Honest numbers', text: 'We show what your records say and label estimates as estimates.' },
  { icon: 'naira', title: 'Built for local trade', text: 'Naira, bank transfers, cash and phone-first screens are the starting point, not an add-on.' },
];

export default function About() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <h1 className="page-title">Software that helps small businesses stay in control</h1>
          <p className="lead">
            MarketPilot is an early-stage business management platform for small and medium-sized businesses, starting
            in Nigeria. We are building tools that make everyday records (orders, payments, stock and money) simple
            enough to keep current from your phone, with AI assistance planned for later.
          </p>
        </div>
      </section>

      <section className="section section--tight" aria-labelledby="beliefs-title">
        <div className="container">
          <SectionHeader id="beliefs-title" title="What we believe" />
          <div className="beliefs">
            {beliefs.map((b) => (
              <article key={b.title} className="card belief">
                <span className="feature-card__icon">
                  <Icon name={b.icon} size={22} />
                </span>
                <h3>{b.title}</h3>
                <p>{b.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--soft" aria-labelledby="roadmap-title">
        <div className="container narrow">
          <SectionHeader
            id="roadmap-title"
            title="Where the product is headed"
            lead="A plain-language roadmap. It describes intent, not promised dates."
          />
          <ol className="timeline">
            {roadmap.map((step) => (
              <li key={step.title} className={`timeline__item ${step.status === 'Now' ? 'is-current' : ''}`.trim()}>
                <div className="timeline__head">
                  <h3>{step.title}</h3>
                  <Badge tone={step.status === 'Now' ? 'purple' : 'neutral'}>{step.status}</Badge>
                </div>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="cta" aria-label="Explore">
        <div className="container cta__inner">
          <h2>Take a look at the demonstration dashboard.</h2>
          <div className="actions">
            <Button to="/dashboard" variant="light" size="lg">Open dashboard preview</Button>
            <Button to="/features" variant="outline-light" size="lg">Explore features</Button>
          </div>
        </div>
      </section>
    </>
  );
}
