import Icon from './Icon.jsx';
import { faqs } from '../../data/content.js';

export default function Faq({ items = faqs }) {
  return (
    <div className="faq">
      {items.map((item) => (
        <details key={item.q} className="faq__item">
          <summary className="faq__q">
            <span>{item.q}</span>
            <Icon name="chevronDown" size={20} className="faq__chevron" />
          </summary>
          <p className="faq__a">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
