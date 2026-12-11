import Icon from '../ui/Icon.jsx';
import Badge from '../ui/Badge.jsx';

export default function AssistantCard() {
  return (
    <section className="card panel panel--muted" aria-label="AI Business Assistant, planned">
      <div className="panel__head">
        <h3 className="panel__title">
          <Icon name="sparkles" size={18} /> AI Business Assistant
        </h3>
        <Badge tone="purple">Planned</Badge>
      </div>
      <p className="panel__text">
        Not available yet. Once released, you will be able to ask questions about your own sales and stock in plain
        language.
      </p>
      <label className="sr-only" htmlFor="assistant-input">
        Ask a question (not available yet)
      </label>
      <input id="assistant-input" className="input" placeholder="Ask about your business" disabled />
    </section>
  );
}
