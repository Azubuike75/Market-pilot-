import Button from './Button.jsx';
import Badge from './Badge.jsx';
import Icon from './Icon.jsx';
import { plans } from '../../data/content.js';
import { formatNaira } from '../../lib/format.js';

function PlanCard({ plan }) {
  const to = plan.id === 'free' ? '/signup' : `/signup?plan=${plan.id}`;
  return (
    <article className={`plan ${plan.recommended ? 'plan--featured' : ''}`.trim()}>
      {plan.recommended && <Badge tone="purple" className="plan__flag">Most popular (proposed)</Badge>}
      <h3>{plan.name}</h3>
      <p className="plan__blurb">{plan.blurb}</p>
      <p className="plan__price">
        <span className="plan__amount">{formatNaira(plan.price)}</span>
        {plan.price > 0 && <span className="plan__period">/month</span>}
      </p>
      <Button to={to} variant={plan.recommended ? 'primary' : 'secondary'} block>
        {plan.cta}
      </Button>
      <ul className="plan__list">
        {plan.features.map((feature) => (
          <li key={feature}>
            <Icon name="check" size={18} className="plan__check" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

export default function PricingCards() {
  return (
    <div className="plans">
      {plans.map((plan) => (
        <PlanCard key={plan.id} plan={plan} />
      ))}
    </div>
  );
}
