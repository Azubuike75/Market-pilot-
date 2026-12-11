// A tiny History-API router. Clean URLs, no extra dependency.
// Respects Vite's `base` so the site can live at "/" or at "/some-repo/".
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

export const BASE = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');

export function withBase(to) {
  const path = to.startsWith('/') ? to : `/${to}`;
  return `${BASE}${path}` || '/';
}

function readLocation() {
  const { pathname, search, hash } = window.location;
  let path = pathname;
  if (BASE && path.startsWith(BASE)) path = path.slice(BASE.length);
  path = path.replace(/\/index\.html$/, '').replace(/\/+$/, '') || '/';
  return { path, search, hash };
}

const RouterContext = createContext(null);

export function Router({ children }) {
  const [loc, setLoc] = useState(readLocation);
  const firstRender = useRef(true);

  useEffect(() => {
    const onPop = () => setLoc(readLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Scroll and focus handling after each navigation.
  useEffect(() => {
    const isFirst = firstRender.current;
    firstRender.current = false;
    if (loc.hash) {
      let id = loc.hash.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch {
        /* keep raw hash */
      }
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView();
        return;
      }
    }
    if (isFirst) return;
    window.scrollTo(0, 0);
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [loc.path, loc.hash]);

  const navigate = useCallback((to, { replace = false } = {}) => {
    window.history[replace ? 'replaceState' : 'pushState']({}, '', withBase(to));
    setLoc(readLocation());
  }, []);

  const value = useMemo(
    () => ({
      path: loc.path,
      hash: loc.hash,
      query: Object.fromEntries(new URLSearchParams(loc.search)),
      navigate,
    }),
    [loc, navigate],
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used inside <Router>');
  return ctx;
}

export function Link({ to, onClick, children, ...rest }) {
  const { navigate } = useRouter();
  const handleClick = (event) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      rest.target === '_blank'
    ) {
      return;
    }
    event.preventDefault();
    navigate(to);
  };
  return (
    <a href={withBase(to)} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}

export function NavLink({ to, className = '', activeClassName = 'is-active', children, ...rest }) {
  const { path } = useRouter();
  const active = path === to.split(/[?#]/)[0];
  return (
    <Link
      to={to}
      className={[className, active ? activeClassName : ''].filter(Boolean).join(' ')}
      aria-current={active ? 'page' : undefined}
      {...rest}
    >
      {children}
    </Link>
  );
}
