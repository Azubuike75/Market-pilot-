import { useEffect, useState } from 'react';
import PageTitle from '../../components/app/PageTitle.jsx';
import LoadState from '../../components/app/LoadState.jsx';
import Field from '../../components/ui/Field.jsx';
import Button from '../../components/ui/Button.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { useAuth } from '../../lib/auth.jsx';
import { BASE, useRouter } from '../../lib/router.jsx';
import { workerUrl } from '../../data/site.js';
import { bankReady, slugProblem, slugify, storeUrl } from '../../lib/store.js';
import TeamSection from '../../components/app/TeamSection.jsx';
import BranchesSection from '../../components/app/BranchesSection.jsx';
import VerifySection from '../../components/app/VerifySection.jsx';
import ReferralSection from '../../components/app/ReferralSection.jsx';
import ExportSection from '../../components/app/ExportSection.jsx';
import { useAsync } from '../../hooks/useAsync.js';
import { getBilling } from '../../services/billing.js';
import { saveStoreSettings, uploadShopImage } from '../../services/store.js';
import { compressImage } from '../../lib/image.js';
import { useWorkspaceContext } from '../../hooks/WorkspaceContext.jsx';
import { updateBusinessProfile } from '../../services/data.js';
import { signOut } from '../../services/auth.js';

export default function Settings() {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const { data, loading, error, reload } = useWorkspaceContext();
  const billing = useAsync(() => getBilling(), 'settings-billing');
  const isOwner = !data?.business || !user || data.business.owner_id === user.id;
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [status, setStatus] = useState({ tone: '', text: '' });
  const [busy, setBusy] = useState(false);
  const [st, setSt] = useState({ market_listed: false, store_banner_url: '', store_slug: '', store_enabled: false, store_note: '', bank_name: '', bank_account_name: '', bank_account_no: '' });
  const [stErr, setStErr] = useState('');
  const [stStatus, setStStatus] = useState({ tone: '', text: '' });
  const [stBusy, setStBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (data?.business) {
      setName(data.business.name);
      setPhone(data.business.phone || '');
      setAddress(data.business.address || '');
      const b = data.business;
      setSt({
        market_listed: Boolean(b.market_listed), store_banner_url: b.store_banner_url || '',
        store_slug: b.store_slug || '', store_enabled: Boolean(b.store_enabled), store_note: b.store_note || '',
        bank_name: b.bank_name || '', bank_account_name: b.bank_account_name || '', bank_account_no: b.bank_account_no || '',
      });
    }
  }, [data?.business?.id]);

  const save = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setFieldError('Enter your business name.');
      return;
    }
    setFieldError('');
    setBusy(true);
    const { error: err } = await updateBusinessProfile(data.business.id, { name: name.trim(), phone: phone.trim(), address: address.trim() });
    setBusy(false);
    if (err) setStatus({ tone: 'warning', text: err.message });
    else {
      setStatus({ tone: 'info', text: 'Saved.' });
      await reload();
    }
  };

  const setS = (k) => (e) => setSt((v) => ({ ...v, [k]: e.target.value }));
  const link = st.store_slug ? storeUrl(st.store_slug, window.location.origin, BASE) : '';
  // The Worker address gives WhatsApp the shop's own name and banner.
  const share = link && workerUrl ? `${workerUrl}/s/${st.store_slug}` : link;

  const saveStore = async (e) => {
    e.preventDefault();
    const slug = st.store_slug.trim().toLowerCase();
    if (st.store_enabled || slug) {
      const p = slugProblem(slug);
      if (p) { setStErr(p); return; }
    }
    if (st.store_enabled && !bankReady(st)) {
      setStErr('Add your bank name, account name and account number so customers know where to pay.');
      return;
    }
    setStErr('');
    setStBusy(true);
    const { error: err } = await saveStoreSettings(data.business.id, { ...st, store_slug: slug });
    setStBusy(false);
    if (err) setStStatus({ tone: 'warning', text: err.message });
    else {
      setStStatus({ tone: 'info', text: 'Saved.' });
      await reload();
    }
  };

  const pickBanner = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStBusy(true);
    try {
      const blob = await compressImage(file, 1400, 0.8);
      const { data: url, error: err } = await uploadShopImage(data.business.id, blob);
      if (err) setStStatus({ tone: 'warning', text: err.message });
      else { setSt((v) => ({ ...v, store_banner_url: url })); setStStatus({ tone: 'info', text: 'Banner added. Tap Save store to keep it.' }); }
    } catch (err2) {
      setStStatus({ tone: 'warning', text: err2.message });
    }
    setStBusy(false);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(share);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this link', share);
    }
  };

  return (
    <>
      <PageTitle title="Settings" />
      <LoadState loading={loading} error={error}>
        {isOwner && <form className="card panel form" onSubmit={save} noValidate>
          <h2 className="panel__title">Business</h2>
          <Field id="bname" label="Business name" value={name} onChange={(e) => setName(e.target.value)} error={fieldError} />
          <Field id="bphone" label="Business phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} hint="Printed on waybills." optional />
          <Field id="baddr" label="Business address" value={address} onChange={(e) => setAddress(e.target.value)} hint="Printed on waybills as the sender." optional />
          {status.text && <Notice tone={status.tone}>{status.text}</Notice>}
          <div><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></div>
        </form>}
        {isOwner && <form className="card panel form" onSubmit={saveStore} noValidate>
          <h2 className="panel__title">Online store</h2>
          <p className="panel__text">Give customers a link. They pick products and send an order, and it lands in your Orders. They pay <strong>you</strong> directly by bank transfer. MarketPilot never holds your money.</p>
          <label className="check"><input type="checkbox" checked={st.store_enabled} onChange={(e) => setSt((v) => ({ ...v, store_enabled: e.target.checked }))} /> Store is open</label>
          <Field id="slug" label="Store link name" value={st.store_slug} onChange={(e) => setSt((v) => ({ ...v, store_slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') }))} error={stErr} hint={link || 'Letters, numbers and dashes, for example mama-ngozi'} />
          {!st.store_slug && name && <div><button type="button" className="linkbtn" onClick={() => setSt((v) => ({ ...v, store_slug: slugify(name) }))}>Use “{slugify(name)}”</button></div>}
          <div className="photo">
            {st.store_banner_url ? <img src={st.store_banner_url} alt="" className="photo__img photo__img--wide" /> : <span className="photo__img photo__img--wide photo__img--empty" aria-hidden="true">🖼️</span>}
            <div>
              <label className="btn btn--secondary btn--sm photo__pick">{st.store_banner_url ? 'Change banner' : 'Add shop banner'}<input type="file" accept="image/*" onChange={pickBanner} hidden /></label>
              {st.store_banner_url && <button type="button" className="linkbtn" onClick={() => setSt((v) => ({ ...v, store_banner_url: '' }))}>Remove</button>}
              <p className="rowcard__sub">The big picture at the top of your shop.</p>
            </div>
          </div>
          <label className="check"><input type="checkbox" checked={st.market_listed} onChange={(e) => setSt((v) => ({ ...v, market_listed: e.target.checked }))} /> List my shop in the Market (anyone can find it at /market)</label>
          <Field id="snote" label="Message on your store" value={st.store_note} onChange={setS('store_note')} hint="For example: delivery within Asaba, 1 to 2 days." optional />
          <Field id="sbank" label="Bank name" value={st.bank_name} onChange={setS('bank_name')} />
          <Field id="sbname" label="Account name" value={st.bank_account_name} onChange={setS('bank_account_name')} />
          <Field id="sbno" label="Account number" inputMode="numeric" value={st.bank_account_no} onChange={setS('bank_account_no')} hint="Shown to a customer only after they send an order. Only products with stock are listed, and never your cost price." />
          {stStatus.text && <Notice tone={stStatus.tone}>{stStatus.text}</Notice>}
          <div className="rowcard__actions">
            <Button type="submit" disabled={stBusy}>{stBusy ? 'Saving…' : 'Save store'}</Button>
            {link && data?.business?.store_enabled && <Button variant="secondary" onClick={copyLink}>{copied ? 'Copied' : 'Copy store link'}</Button>}
            {link && data?.business?.store_enabled && <a className="btn btn--secondary" href={`https://wa.me/?text=${encodeURIComponent(`Order from my shop: ${share}`)}`} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>}
            {link && data?.business?.store_enabled && <a className="linkbtn" href={link} target="_blank" rel="noreferrer">Open store</a>}
          </div>
        </form>}
        {isOwner && data?.business && <VerifySection business={data.business} onChanged={reload} />}
        {isOwner && <BranchesSection branches={data?.branches || []} onChanged={reload} />}
        {isOwner && <TeamSection branches={data?.branches || []} onChanged={reload} />}
        {isOwner && data?.business && <ReferralSection onChanged={reload} />}
        {isOwner && data && <ExportSection data={data} plan={billing.data?.plan} />}
        {!isOwner && data?.business && <Notice>You are part of the team at <strong>{data.business.name}</strong>. Only the owner can change business settings, billing and the team.</Notice>}
        <section className="card panel">
          <h2 className="panel__title">Account</h2>
          <p className="panel__text">Signed in as <strong>{user?.email}</strong></p>
          <div>
            <Button variant="secondary" onClick={async () => { await signOut(); navigate('/'); }}>Sign out</Button>
          </div>
        </section>
      </LoadState>
    </>
  );
}
