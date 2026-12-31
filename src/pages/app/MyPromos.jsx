// Owners post adverts here. Platform admins also approve adverts and post news.
import { useCallback, useEffect, useState } from 'react';
import { newsQueue, reviewNews, submitNews } from '../../services/news.js';
import PageTitle from '../../components/app/PageTitle.jsx';
import Button from '../../components/ui/Button.jsx';
import Field from '../../components/ui/Field.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { useWorkspaceContext } from '../../hooks/WorkspaceContext.jsx';
import { compressImage } from '../../lib/image.js';
import { uploadShopImage } from '../../services/store.js';
import { startFeatureCheckout, verifyFeatures } from '../../services/billing.js';
import { formatDate } from '../../lib/format.js';
import { featureFree, myFreeFeatures, adminPostNews, adminPromos, adminReview, deletePromo, isAdmin, myPromos, submitPromo } from '../../services/promos.js';

const EMPTY = { title: '', body: '', price: '', video: '', whatsapp: '', location: '', image: '' };

export default function MyPromos() {
  const { data } = useWorkspaceContext();
  const [form, setForm] = useState(EMPTY);
  const [mine, setMine] = useState([]);
  const [admin, setAdmin] = useState(false);
  const [queue, setQueue] = useState([]);
  const [news, setNews] = useState({ title: '', body: '' });
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [post, setPost] = useState({ group: '', title: '', body: '' });
  const [waiting, setWaiting] = useState([]);
  const [free, setFree] = useState(0);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const load = useCallback(async () => {
    const [own, adm, left] = await Promise.all([myPromos(), isAdmin(), myFreeFeatures()]);
    setFree(left.data ?? 0);
    if (own.error) setMessage(own.error.message);
    setMine(own.data ?? []);
    setAdmin(Boolean(adm.data));
    if (adm.data) {
      setQueue((await adminPromos()).data ?? []);
      setWaiting((await newsQueue()).data ?? []);
    }
  }, []);
  useEffect(() => {
    // Back from Paystack: confirm the payment first, then show the adverts.
    const back = new URLSearchParams(window.location.search).get('reference')?.startsWith('pf_');
    if (!back) load();
    else verifyFeatures().then(({ data: out, error }) => {
      setMessage(error ? error.message : out.activated ? 'Payment received. Your advert is featured.' : 'Payment not confirmed yet. Reload this page shortly.');
      load();
    });
  }, [load]);

  const pay = async (id) => {
    setBusy(true);
    const { data: out, error } = await startFeatureCheckout(id);
    if (error) {
      setMessage(error.message);
      setBusy(false);
    } else window.location.assign(out.url);
  };

  const run = async (promise, ok = '') => {
    setBusy(true);
    const { error } = await promise;
    setBusy(false);
    setMessage(error ? error.message : ok);
    if (!error) await load();
    return !error;
  };

  const photo = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !data?.business) return;
    setBusy(true);
    try {
      const { data: url, error } = await uploadShopImage(data.business.id, await compressImage(file));
      if (error) setMessage(error.message);
      else setForm((f) => ({ ...f, image: url }));
    } catch (err) {
      setMessage(err.message);
    }
    setBusy(false);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (await run(submitPromo(form), 'Sent. It appears after approval.')) setForm(EMPTY);
  };

  const postNews = async (e) => {
    e.preventDefault();
    if (await run(adminPostNews(news.title, news.body), 'News posted.')) setNews({ title: '', body: '' });
  };

  const sendNews = async (e) => {
    e.preventDefault();
    if (await run(submitNews(post), 'Sent. It appears after approval.')) setPost({ group: '', title: '', body: '' });
  };

  return (
    <>
      <PageTitle title="Promos" subtitle="Advertise your products. Adverts are checked first and stay up for 30 days. Featured adverts show at the top for 7 days." />
      {message && <Notice role="status">{message}</Notice>}

      <Notice title="Before you post">Sell only real, legal goods. No fake or unapproved drugs, investment schemes or claims about people you cannot prove. Posts that break these rules are rejected.</Notice>

      <form className="card panel formgrid" onSubmit={submit} noValidate>
        <Field id="ad-title" label="Title" value={form.title} onChange={set('title')} maxLength={80} />
        <Field id="ad-body" label="Description" value={form.body} onChange={set('body')} maxLength={1000} />
        <Field id="ad-price" label="Price (₦)" inputMode="decimal" value={form.price} onChange={set('price')} optional />
        <Field id="ad-wa" label="WhatsApp number (shown to the public)" inputMode="tel" value={form.whatsapp} onChange={set('whatsapp')} />
        <Field id="ad-loc" label="Location" value={form.location} onChange={set('location')} optional />
        <Field id="ad-video" label="Video link (YouTube, TikTok, Facebook, Instagram)" inputMode="url" value={form.video} onChange={set('video')} optional />
        <label>Photo (optional)<input type="file" accept="image/*" onChange={photo} /></label>
        {form.image && <span className="rowcard__sub">Photo added.</span>}
        <div><Button type="submit" disabled={busy}>Send for approval</Button></div>
      </form>

      <h2 className="shopsec">My adverts</h2>
      {free > 0 && <Notice>{free} free featured adverts left (Enterprise).</Notice>}
      <ul className="rows">
        {mine.length === 0 && <li className="card panel">No adverts yet.</li>}
        {mine.map((a) => (
          <li key={a.id} className="card panel">
            <strong>{a.title}</strong>
            <span className="rowcard__sub">{a.expired ? 'Expired' : a.status}{a.reason ? `: ${a.reason}` : ''}</span>
            {a.featured_until && <span className="rowcard__sub">Featured until {formatDate(a.featured_until)}</span>}
            {a.status === 'approved' && !a.expired && (
              <div>
                {free > 0 ? (
                  <Button onClick={() => run(featureFree(a.id), 'Your advert is featured.')} disabled={busy}>Feature free (7 days)</Button>
                ) : (
                  <Button variant="secondary" onClick={() => pay(a.id)} disabled={busy}>Feature for ₦1,000 (7 days)</Button>
                )}
              </div>
            )}
            <button type="button" className="linkbtn" onClick={() => window.confirm(a.featured_until ? 'Delete this advert? Its featured days are lost.' : 'Delete this advert?') && run(deletePromo(a.id))}>Delete</button>
          </li>
        ))}
      </ul>

      <form className="card panel formgrid" onSubmit={sendNews} noValidate>
        <h2 style={{ fontSize: '1.1rem' }}>Share news or an update</h2>
        <Field id="post-group" label="Group name" value={post.group} onChange={(e) => setPost((p) => ({ ...p, group: e.target.value }))} maxLength={60} optional />
        <Field id="post-title" label="Headline" value={post.title} onChange={(e) => setPost((p) => ({ ...p, title: e.target.value }))} maxLength={80} />
        <Field id="post-body" label="Message" value={post.body} onChange={(e) => setPost((p) => ({ ...p, body: e.target.value }))} maxLength={1000} />
        <div><Button type="submit" disabled={busy}>Send for approval</Button></div>
      </form>

      {admin && (
        <>
          <h2 className="shopsec">To review ({queue.length})</h2>
          <ul className="rows">
            {queue.map((a) => (
              <li key={a.id} className="card panel">
                <strong>{a.title}</strong>
                <span className="rowcard__sub">{a.seller} · {a.whatsapp} · {a.status}</span>
                <p style={{ whiteSpace: 'pre-line' }}>{a.body}</p>
                {a.image && <a href={a.image} target="_blank" rel="noopener noreferrer">See photo</a>}
                {a.video && <a href={a.video} target="_blank" rel="noopener noreferrer">See video</a>}
                {a.reports.length > 0 && <Notice tone="warning">Reports: {a.reports.join(' | ')}</Notice>}
                <div className="actions">
                  <Button onClick={() => run(adminReview(a.id, true))} disabled={busy}>{a.status === 'approved' ? 'Keep' : 'Approve'}</Button>
                  <Button variant="secondary" onClick={() => run(adminReview(a.id, false, window.prompt('Reason (optional)') || ''))} disabled={busy}>Reject</Button>
                </div>
              </li>
            ))}
          </ul>
          <h2 className="shopsec">News to review ({waiting.length})</h2>
          <ul className="rows">
            {waiting.map((n) => (
              <li key={n.id} className="card panel">
                <strong>{n.title}</strong>
                <span className="rowcard__sub">{n.author}</span>
                <p style={{ whiteSpace: 'pre-line' }}>{n.body}</p>
                <div className="actions">
                  <Button onClick={() => run(reviewNews(n.id, true))} disabled={busy}>Approve</Button>
                  <Button variant="secondary" onClick={() => run(reviewNews(n.id, false))} disabled={busy}>Reject</Button>
                </div>
              </li>
            ))}
          </ul>
          <form className="card panel formgrid" onSubmit={postNews} noValidate>
            <h2 style={{ fontSize: '1.1rem' }}>Post news</h2>
            <Field id="news-title" label="Headline" value={news.title} onChange={(e) => setNews((n) => ({ ...n, title: e.target.value }))} />
            <Field id="news-body" label="Message" value={news.body} onChange={(e) => setNews((n) => ({ ...n, body: e.target.value }))} />
            <div><Button type="submit" disabled={busy}>Publish news</Button></div>
          </form>
        </>
      )}
    </>
  );
}
