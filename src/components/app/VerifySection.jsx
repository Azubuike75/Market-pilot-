import { useEffect, useState } from 'react';
import Field from '../ui/Field.jsx';
import Button from '../ui/Button.jsx';
import Notice from '../ui/Notice.jsx';
import VerifiedBadge from '../ui/VerifiedBadge.jsx';
import { compressImage } from '../../lib/image.js';
import { verifyStatus } from '../../lib/store.js';
import { requestVerification, uploadShopImage } from '../../services/store.js';

// Owner only. The seller sends a photo, address and location. Only the platform owner can switch Verified on.
export default function VerifySection({ business, onChanged }) {
  const status = verifyStatus(business);
  const [v, setV] = useState({ photo: '', address: '', lat: '', lng: '' });
  const [msg, setMsg] = useState({ tone: '', text: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (business) {
      setV({
        photo: business.verify_photo_url || '',
        address: business.verify_address || '',
        lat: business.verify_lat ?? '',
        lng: business.verify_lng ?? '',
      });
    }
  }, [business?.id, business?.verify_requested_at]);

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const blob = await compressImage(file, 1200, 0.8);
      const { data: url, error } = await uploadShopImage(business.id, blob);
      if (error) setMsg({ tone: 'warning', text: error.message });
      else { setV((x) => ({ ...x, photo: url })); setMsg({ tone: 'info', text: 'Photo added. Tap Send for verification.' }); }
    } catch (err) {
      setMsg({ tone: 'warning', text: err.message });
    }
    setBusy(false);
  };

  const useLocation = () => {
    if (!navigator.geolocation) {
      setMsg({ tone: 'warning', text: 'This phone cannot share its location here.' });
      return;
    }
    setMsg({ tone: 'info', text: 'Asking for your location. Allow it when your phone asks. Do this while you are at the shop.' });
    navigator.geolocation.getCurrentPosition(
      (pos) => { setV((x) => ({ ...x, lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) })); setMsg({ tone: 'info', text: 'Location saved. Tap Send for verification.' }); },
      () => setMsg({ tone: 'warning', text: 'Location was not shared. You can allow it in your browser settings and try again.' }),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const send = async (e) => {
    e.preventDefault();
    if (!v.photo || String(v.address).trim().length < 5 || v.lat === '' || v.lng === '') {
      setMsg({ tone: 'warning', text: 'Add a photo of your shop, your address and your location first.' });
      return;
    }
    setBusy(true);
    const { error } = await requestVerification(business.id, { ...v, address: String(v.address).trim() });
    setBusy(false);
    if (error) setMsg({ tone: 'warning', text: error.message });
    else { setMsg({ tone: 'info', text: 'Sent. We will check it and contact you.' }); onChanged?.(); }
  };

  return (
    <form className="card panel form" onSubmit={send} noValidate>
      <h2 className="panel__title">Get verified {status === 'verified' && <VerifiedBadge />}</h2>
      {status === 'verified' ? (
        <p className="panel__text">Your shop is verified. Buyers see the Verified badge on your shop and in the Market.</p>
      ) : (
        <>
          <p className="panel__text">Verified shops show a badge and appear first in the Market. Send a photo of your shop or stall, your address and your location. We check it and contact you. Only the badge is public, never your address or location.</p>
          {status === 'pending' && <Notice>Sent. We are checking it. You can send it again with new details.</Notice>}
          <div className="photo">
            {v.photo ? <img src={v.photo} alt="" className="photo__img" /> : <span className="photo__img photo__img--empty" aria-hidden="true">🏪</span>}
            <div>
              <label className="btn btn--secondary btn--sm photo__pick">{v.photo ? 'Change photo' : 'Add shop photo'}<input type="file" accept="image/*" onChange={pickPhoto} hidden /></label>
              <p className="rowcard__sub">A clear photo of your shop or stall.</p>
            </div>
          </div>
          <Field id="vaddr" label="Shop address" value={v.address} onChange={(e) => setV((x) => ({ ...x, address: e.target.value }))} />
          <div className="rowcard__actions">
            <Button type="button" variant="secondary" onClick={useLocation}>Use my current location</Button>
            <span className="rowcard__sub">{v.lat !== '' && v.lng !== '' ? `Location saved (${v.lat}, ${v.lng})` : 'Not added yet'}</span>
          </div>
          {msg.text && <Notice tone={msg.tone}>{msg.text}</Notice>}
          <div><Button type="submit" disabled={busy}>{busy ? 'Please wait…' : status === 'pending' ? 'Send again' : 'Send for verification'}</Button></div>
        </>
      )}
    </form>
  );
}
