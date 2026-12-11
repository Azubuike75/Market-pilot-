import Button from '../components/ui/Button.jsx';
import Icon from '../components/ui/Icon.jsx';
import Badge from '../components/ui/Badge.jsx';
import FeatureVisual from '../components/home/FeatureVisual.jsx';
import { features } from '../data/content.js';

export default function Features() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <h1 className="page-title">Six tools to keep your business under control</h1>
          <p className="lead">
            MarketPilot is an early preview. Each feature below is labelled as in development or planned, and the
            mock-ups are illustrations, not a working product.
          </p>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container feature-rows">
          {features.map((f, i) => (
            <article key={f.id} className={`feature-row ${i % 2 ? 'feature-row--flip' : ''}`.trim()} id={f.id}>
              <div className="feature-row__copy">
                <span className="feature-card__icon">
                  <Icon name={f.icon} size={22} />
                </span>
                <div className="feature-row__title">
                  <h2>{f.title}</h2>
                  <Badge tone={f.status === 'Planned' ? 'neutral' : 'purple'}>{f.status}</Badge>
                </div>
                <p className="lead">{f.description}</p>
                <ul className="ticks">
                  {f.points.map((p) => (
                    <li key={p}>
                      <Icon name="check" size={18} />
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="feature-row__visual">
                <FeatureVisual kind={f.id} />
                <p className="visual__caption">Illustration with invented figures</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="cta" aria-label="Get started">
        <div className="container cta__inner">
          <h2>Want to see these tools in a dashboard?</h2>
          <div className="actions">
            <Button to="/dashboard" variant="light" size="lg">Open dashboard preview</Button>
            <Button to="/pricing" variant="outline-light" size="lg">View proposed pricing</Button>
          </div>
        </div>
      </section>
    </>
  );
}
