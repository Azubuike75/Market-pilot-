import { useEffect, useRef } from 'react';

const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

export default function Turnstile({ siteKey, onToken }) {
  const box = useRef(null);
  useEffect(() => {
    let id;
    let timer;
    if (!document.querySelector(`script[src="${SRC}"]`)) {
      const s = document.createElement('script');
      s.src = SRC;
      s.async = true;
      s.onerror = () => s.remove();
      document.head.appendChild(s);
    }
    const draw = () => {
      if (!window.turnstile) timer = setTimeout(draw, 200);
      else id = window.turnstile.render(box.current, { sitekey: siteKey, callback: onToken, 'expired-callback': () => onToken('') });
    };
    draw();
    return () => {
      clearTimeout(timer);
      if (id !== undefined) window.turnstile.remove(id);
    };
  }, [siteKey, onToken]);
  return <div ref={box} />;
}
