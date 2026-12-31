// Public adverts and news. No sign-in needed to read or to contact a seller.
import { useEffect, useState } from 'react';
import Video from '../components/ui/Video.jsx';
import Button from '../components/ui/Button.jsx';
import Notice from '../components/ui/Notice.jsx';
import Thumb from '../components/ui/Thumb.jsx';
import { formatDate, formatNaira } from '../lib/format.js';
import { useRouter, withBase } from '../lib/router.jsx';
import { advertUrl, searchAdverts, shareLink, whatsappLink } from '../lib/promos.js';
import { getPromos, reportPromo } from '../services/promos.js';

export default function Promos() {
  const { query } = useRouter();
  const [q, setQ] = useState('');
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const [tab, setTab] = useState('adverts');
  const [reported, setReported] = useState({});

  useEffect(() => {
    let live = true;
    getPromos().then(({ data, error }) => live && setState({ loading: false, data, error }));
    return () => {
      live = false;
    };
  }, []);

  const report = async (id) => {
    const reason = window.prompt('What is wrong with this advert?');
    if (!reason) return;
    const { error } = await reportPromo(id, reason);
    if (error) window.alert(error.message);
    else setReported((r) => ({ ...r, [id]: true }));
  };

  const all = state.data?.adverts ?? [];
  const one = query.a;
  const adverts = one ? all.filter((a) => a.id === one) : searchAdverts(all, q);
  const news = state.data?.news ?? [];

  return (
    <section className="section section--tight">
      <div className="container narrow">
        <h1 className="page-title">Promos and news</h1>
        <div style={{ margin: "12px 0" }}><Button to="/app/promos">Post a free advert or news</Button></div>
        <Notice tone="warning" title="Stay safe">
          Ask for a WhatsApp video call to see the item. A call is not proof: pay on delivery or inspect first. MarketPilot does not handle your money.
        </Notice>
        <div className="chips" role="group" aria-label="Choose" style={{ margin: "12px 0" }}>
          <button type="button" className={`chip ${tab === 'adverts' ? 'is-active' : ''}`} aria-pressed={tab === 'adverts'} onClick={() => setTab('adverts')}>Adverts</button>
          <button type="button" className={`chip ${tab === 'news' ? 'is-active' : ''}`} aria-pressed={tab === 'news'} onClick={() => setTab('news')}>News</button>
        </div>
        {one && <p><Button to="/promos" variant="secondary" size="sm">See all adverts</Button></p>}
        {tab === 'adverts' && !one && <input type="search" className="input" placeholder="Search item, seller or town" aria-label="Search adverts" value={q} onChange={(e) => setQ(e.target.value)} />}
        {state.loading && <div className="skeleton" style={{ height: 160 }} />}
        {state.error && <Notice tone="warning">{state.error.message}</Notice>}
        {!state.loading && !state.error && (tab === 'adverts' ? adverts : news).length === 0 && <Notice>{one && tab === 'adverts' ? 'This advert is no longer available.' : q && tab === 'adverts' ? 'No adverts match your search.' : 'Nothing here yet.'}</Notice>}

        {tab === 'adverts' && (
          <ul className="rows">
            {adverts.map((a) => (
              <li key={a.id} className="card pcard">
                {a.image && <Thumb src={a.image} name={a.title} className="pcard__img" />}
                <div className="pcard__body">
                  <span className="rowcard__sub">{a.featured ? 'Featured advert' : 'Advert'} · {a.seller}{a.location ? ` · ${a.location}` : ''}</span>
                  <strong>{a.title}</strong>
                  <p style={{ whiteSpace: 'pre-line' }}>{a.body}</p>
                  {a.price != null && <span className="pcard__price">{formatNaira(a.price)}</span>}
                  {a.video && <Video url={a.video} title={a.title} />}
                  <a className="btn btn--primary" href={whatsappLink(a)} target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a>
                  <a className="linkbtn" href={shareLink(`${a.title} ${advertUrl(a.id, window.location.origin, withBase('').replace(/\/$/, ''))}`)} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>
                  {reported[a.id] ? <span className="rowcard__sub">Reported. Thank you.</span> : <button type="button" className="linkbtn" onClick={() => report(a.id)}>Report</button>}
                </div>
              </li>
            ))}
          </ul>
        )}

        {tab === 'news' && (
          <ul className="rows">
            {news.map((n) => (
              <li key={n.id} className="card panel">
                <span className="rowcard__sub">{formatDate(n.at)}</span>
                <h2 style={{ fontSize: '1.1rem' }}>{n.title}</h2>
                <p style={{ whiteSpace: 'pre-line' }}>{n.body}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
