import { useEffect, useState } from 'react';
import Button from './Button.jsx';
import { canInstall, install, onInstallChange } from '../../lib/install.js';

// One tap where the browser allows it, short steps where it does not. Hidden inside the installed app.
export default function InstallCard() {
  const [ready, setReady] = useState(canInstall);
  useEffect(() => {
    setReady(canInstall());
    return onInstallChange(setReady);
  }, []);
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return null;
  return (
    <div className="container" style={{ paddingBottom: 24 }}>
      <strong>Get the MarketPilot app</strong>
      {ready ? (
        <p><Button size="sm" onClick={install}>Install now</Button></p>
      ) : (
        <p className="footer__small">
          Android: open the Chrome menu (⋮), then “Install app” or “Add to Home screen”. iPhone: Share, then “Add to Home Screen”.
          Computer: use the install icon in the address bar of Chrome or Edge.
        </p>
      )}
    </div>
  );
}
