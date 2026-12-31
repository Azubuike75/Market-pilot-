import Button from '../ui/Button.jsx';
import { PLAN_NAMES } from '../../lib/billing.js';

export default function Upgrade({ plan, what }) {
  return (
    <section className="card panel empty">
      <h2>{what} is on {PLAN_NAMES[plan]} and above</h2>
      <p>Your records are safe and keep counting. Upgrade to see this.</p>
      <div><Button to="/app/billing">See plans</Button></div>
    </section>
  );
}
