import InstallCard from '../ui/InstallCard.jsx';
import Logo from '../ui/Logo.jsx';
import { Link } from '../../lib/router.jsx';

const columns = [
  {
    title: 'Product',
    links: [
      { to: '/features', label: 'Features' },
      { to: '/pricing', label: 'Pricing' },
      { to: '/market', label: 'Market' },
      { to: '/promos', label: 'Promos and news' },
      { to: '/dashboard', label: 'Dashboard preview' },
      { to: '/#faq', label: 'FAQ' },
    ],
  },
  {
    title: 'Company',
    links: [
      { to: '/about', label: 'About' },
      { to: '/contact', label: 'Contact' },
      { to: '/', label: 'Home' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { to: '/privacy', label: 'Privacy Policy' },
      { to: '/terms', label: 'Terms of Service' },
      { to: '/refunds', label: 'Refund Policy' },
    ],
  },
  {
    title: 'Account',
    links: [
      { to: '/signup', label: 'Create account' },
      { to: '/login', label: 'Login' },
      { to: '/forgot-password', label: 'Forgot password' },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__grid">
        <div className="footer__brand">
          <Logo inverse />
          <p>Your Business. Under Control.</p>
          <p className="footer__small">
            Business management for small and medium-sized businesses, starting in Nigeria.
          </p>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title} className="footer__col">
            <h2 className="footer__title">{col.title}</h2>
            <ul>
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link to={link.to}>{link.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <InstallCard />
      <div className="container footer__legal">
        <p>© {new Date().getFullYear()} MarketPilot. All rights reserved.</p>
        <p>Prices may change. The dashboard preview uses demonstration data.</p>
      </div>
    </footer>
  );
}
