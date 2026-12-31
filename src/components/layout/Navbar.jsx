import { useEffect, useState } from 'react';
import Logo from '../ui/Logo.jsx';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';
import { NavLink, useRouter } from '../../lib/router.jsx';
import { useAuth } from '../../lib/auth.jsx';

export const navLinks = [
  { to: '/', label: 'Home' },
  { to: '/features', label: 'Features' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/promos', label: 'Promos' },
  { to: '/about', label: 'About' },
  { to: '/login', label: 'Login' },
];

export default function Navbar() {
  const { path } = useRouter();
  const { session } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => setOpen(false), [path]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className={`nav ${scrolled || open ? 'nav--raised' : ''}`.trim()}>
      <div className="container nav__inner">
        <Logo />
        <button
          type="button"
          className="nav__toggle"
          aria-expanded={open}
          aria-controls="site-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((v) => !v)}
        >
          <Icon name={open ? 'close' : 'menu'} size={24} />
        </button>
        <nav id="site-menu" className={`nav__panel ${open ? 'is-open' : ''}`.trim()} aria-label="Main">
          <ul className="nav__links">
            {navLinks.map((link) => {
              const signedIn = session && link.to === '/login';
              return (
                <li key={link.to}>
                  <NavLink to={signedIn ? '/app' : link.to} className="nav__link">
                    {signedIn ? 'My app' : link.label}
                  </NavLink>
                </li>
              );
            })}
          </ul>
          <Button to={session ? '/app' : '/signup'} className="nav__cta">
            {session ? 'Open app' : 'Get started free'}
          </Button>
        </nav>
      </div>
    </header>
  );
}
