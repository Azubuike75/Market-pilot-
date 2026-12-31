// The browser offers installing only once, early, so keep the offer until a button asks for it.
let offer = null;
const listeners = new Set();
const set = (value) => {
  offer = value;
  listeners.forEach((fn) => fn(Boolean(value)));
};
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  set(e);
});
window.addEventListener('appinstalled', () => set(null));
export const canInstall = () => Boolean(offer);
export const onInstallChange = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export async function install() {
  if (!offer) return;
  offer.prompt();
  await offer.userChoice;
  set(null);
}
