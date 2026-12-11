import { useEffect } from 'react';
import { useRouter } from '../lib/router.jsx';
import { routeMeta, notFoundMeta } from '../data/routeMeta.js';

function setMeta(name, content, attr = 'name') {
  let el = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

// Keeps <title>, description and robots in sync with the current route.
export function usePageMeta() {
  const { path } = useRouter();
  useEffect(() => {
    const meta = routeMeta.find((r) => r.path === path) || notFoundMeta;
    document.title = meta.title;
    setMeta('description', meta.description);
    setMeta('og:title', meta.title, 'property');
    setMeta('og:description', meta.description, 'property');
    const robots = document.head.querySelector('meta[name="robots"]');
    if (meta.noindex) setMeta('robots', 'noindex');
    else robots?.remove();
  }, [path]);
}
