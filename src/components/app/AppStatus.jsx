import { useEffect, useState } from 'react';
import Button from '../ui/Button.jsx';
import { canInstall, install, onInstallChange } from '../../lib/install.js';

export default function AppStatus() {
  const [online, setOnline] = useState(navigator.onLine);
  const [ready, setReady] = useState(canInstall);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    setReady(canInstall());
    const stop = onInstallChange(setReady);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      stop();
    };
  }, []);
  return (
    <>
      {!online && <div className="netbar" role="status">You’re offline. New records won’t save until you reconnect.</div>}
      {ready && <div className="netbar"><Button size="sm" onClick={install}>Install MarketPilot on this phone</Button></div>}
    </>
  );
}
