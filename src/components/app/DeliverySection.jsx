import { useEffect, useState } from 'react';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import Field from '../ui/Field.jsx';
import Select from '../ui/Select.jsx';
import Notice from '../ui/Notice.jsx';
import { BASE } from '../../lib/router.jsx';
import { formatDate, formatNaira, orderRef } from '../../lib/format.js';
import { DELIVERY_METHODS,
  DELIVERY_STATUSES, NIGERIA_STATES, deliveryFinancials, statusLabel, statusTone, timelineFromLog,
  toForm, toPayload, trackingUrl, validateDelivery,
} from '../../lib/delivery.js';
import { notifyTracking } from '../../services/team.js';
import { confirmDelivery, saveDelivery, setDeliveryStatus, updateDeliveryMoney } from '../../services/delivery.js';
import { downloadWaybill, printWaybill } from '../../lib/waybillPdf.js';
import { useWorkspaceContext } from '../../hooks/WorkspaceContext.jsx';
import { riderUrl } from '../../lib/store.js';
import { resetRiderLink } from '../../services/store.js';

const urlFor = (d) => trackingUrl(d.tracking_token, window.location.origin, BASE);
const riderLink = (d) => riderUrl(d.rider_token, window.location.origin, BASE);

export default function DeliverySection({ order, delivery, business, items, onChanged, setupError }) {
  const { data: workspace } = useWorkspaceContext();
  const known = [...new Set((workspace?.deliveries ?? []).map((d) => d.courier_name).filter(Boolean))];
  const cancelled = order.status === 'cancelled';
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => toForm(delivery, order));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [rider, setRider] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setForm(toForm(delivery, order));
    setRider(delivery?.rider_cost === null || delivery?.rider_cost === undefined ? '' : String(Number(delivery.rider_cost)));
  }, [delivery?.id, delivery?.updated_at]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const id = (k) => `dl-${order.id}-${k}`;

  const run = async (promise) => {
    setBusy(true);
    setMessage('');
    const res = await promise;
    setBusy(false);
    if (res.error) setMessage(res.error.message);
    else await onChanged();
    return res;
  };

  const save = async (e) => {
    e.preventDefault();
    const found = validateDelivery(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    const res = await run(saveDelivery(order.id, delivery?.id, toPayload(form)));
    if (!res.error) setEditing(false);
  };

  const confirm = async () => {
    const res = await run(confirmDelivery(order.id));
    if (!res?.error && order.customer_email) notifyTracking(order.id);
  };
  const changeStatus = (e) => run(setDeliveryStatus(delivery.id, e.target.value));

  const saveRider = async () => {
    const raw = rider.trim().replace(/,/g, '');
    const value = raw === '' ? null : Number(raw);
    if (value !== null && (!Number.isFinite(value) || value < 0)) {
      setMessage('Enter the rider cost as 0 or more, or leave it empty.');
      return;
    }
    await run(updateDeliveryMoney(delivery.id, { rider_cost: value }));
  };

  const waybillData = () => ({
    business: { name: business?.name, phone: business?.phone, address: business?.address },
    delivery,
    order,
    orderRef: orderRef(order.id),
    items: (items ?? []).map((i) => ({ name: i.name, qty: i.qty })),
    trackingUrl: urlFor(delivery),
  });

  const pdf = async (fn) => {
    setBusy(true);
    setMessage('');
    try {
      await fn(waybillData());
    } catch (err) {
      setMessage(`Could not create the PDF: ${err.message}`);
    }
    setBusy(false);
  };

  const copyRider = async () => {
    try {
      await navigator.clipboard.writeText(riderLink(delivery));
      setCopied('rider');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this link', riderLink(delivery));
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(urlFor(delivery));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this link', urlFor(delivery));
    }
  };

  if (setupError) {
    return (
      <section aria-label="Delivery">
        <h3 className="order__h">Delivery</h3>
        <Notice tone="warning">Delivery is not set up yet. In Supabase, open SQL Editor and run <code>supabase/phase2_5_delivery.sql</code> once.</Notice>
      </section>
    );
  }

  if (cancelled && !delivery) return null;

  const confirmed = Boolean(delivery?.waybill_no);
  const fin = delivery ? deliveryFinancials(delivery, order) : null;
  const log = delivery ? timelineFromLog(delivery.status_log) : [];

  const formEl = (
    <form className="formgrid" onSubmit={save} noValidate>
      <Field id={id('name')} label="Customer’s full name" value={form.recipient_name} onChange={set('recipient_name')} error={errors.recipient_name} autoComplete="off" />
      <Field id={id('phone')} label="Customer’s phone" inputMode="tel" value={form.recipient_phone} onChange={set('recipient_phone')} error={errors.recipient_phone} />
      <Field id={id('addr')} label="Delivery address" value={form.address} onChange={set('address')} error={errors.address} />
      <Select id={id('state')} label="State" value={form.state} onChange={set('state')}>
        <option value="">Select a state</option>
        {NIGERIA_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
      </Select>
      <Field id={id('city')} label="City or town" value={form.city} onChange={set('city')} />
      <Field id={id('fee')} label="Delivery fee charged to the customer (₦)" inputMode="decimal" value={form.delivery_fee} onChange={set('delivery_fee')} error={errors.delivery_fee} hint="Not part of the product price, so it never counts as product profit." optional />
      <div className="chips" role="group" aria-label="How it travels">
        {DELIVERY_METHODS.map((m) => (
          <button key={m.id} type="button" className={`chip ${form.method === m.id ? 'is-active' : ''}`.trim()} aria-pressed={form.method === m.id} onClick={() => set('method')({ target: { value: m.id } })}>{m.label}</button>
        ))}
      </div>
      <Field id={id('courier')} label="Delivery company or rider" value={form.courier_name} onChange={set('courier_name')} list={id('known')} optional />
      <datalist id={id('known')}>{known.map((n) => <option key={n} value={n} />)}</datalist>
      <Field id={id('rider')} label="What you pay the rider or company (₦)" inputMode="decimal" value={form.rider_cost} onChange={set('rider_cost')} error={errors.rider_cost} hint="Your delivery expense. Enter it here, not under Expenses." optional />
      <Field id={id('track')} label="Tracking number" value={form.tracking_number} onChange={set('tracking_number')} optional />
      <Field id={id('exp')} label="Expected delivery date" type="date" value={form.expected_date} onChange={set('expected_date')} optional />
      <div className="field">
        <label htmlFor={id('ins')} className="field__label">Delivery instructions<span className="field__optional"> (optional)</span></label>
        <textarea id={id('ins')} className="input input--area" rows={3} value={form.instructions} onChange={set('instructions')} />
      </div>
      <div className="rowcard__actions">
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save delivery details'}</Button>
        <Button variant="ghost" onClick={() => { setEditing(false); setForm(toForm(delivery, order)); setErrors({}); }}>Cancel</Button>
      </div>
    </form>
  );

  return (
    <section aria-label="Delivery" className="delivery">
      <div className="delivery__head">
        <h3 className="order__h">Delivery</h3>
        {delivery && <Badge tone={statusTone(delivery.status)}>{statusLabel(delivery.status)}</Badge>}
      </div>
      {message && <Notice tone="warning" role="alert">{message}</Notice>}

      {!delivery && !editing && (
        <div className="delivery__empty">
          <p>Sending this order to the customer? Add the delivery details to get a waybill.</p>
          <Button variant="secondary" onClick={() => setEditing(true)}>Add delivery details</Button>
        </div>
      )}

      {editing && formEl}

      {delivery && !editing && (
        <>
          <ul className="kv">
            <li><span>Deliver to</span><strong className="kv__right">{delivery.recipient_name}</strong></li>
            <li><span>Phone</span><a href={`tel:${delivery.recipient_phone}`}>{delivery.recipient_phone}</a></li>
            <li><span>Address</span><strong className="kv__right">{[delivery.address, delivery.city, delivery.state].filter(Boolean).join(', ')}</strong></li>
            {delivery.courier_name && <li><span>Delivered by</span><strong>{delivery.courier_name}</strong></li>}
            {delivery.tracking_number && <li><span>Tracking number</span><strong>{delivery.tracking_number}</strong></li>}
            {delivery.expected_date && <li><span>Expected</span><strong>{formatDate(delivery.expected_date)}</strong></li>}
            {delivery.instructions && <li><span>Instructions</span><strong className="kv__right">{delivery.instructions}</strong></li>}
            {confirmed && <li><span>Waybill number</span><strong className="mono">{delivery.waybill_no}</strong></li>}
          </ul>

          {!cancelled && (
            <div className="rowcard__actions delivery__actions">
              {!confirmed && <Button onClick={confirm} disabled={busy}>Confirm for delivery</Button>}
              {confirmed && <Button onClick={() => pdf(downloadWaybill)} disabled={busy}>Download waybill</Button>}
              {confirmed && <Button variant="secondary" onClick={() => pdf(printWaybill)} disabled={busy}>Print</Button>}
              <Button variant="ghost" onClick={() => setEditing(true)}>Edit details</Button>
            </div>
          )}
          {!confirmed && !cancelled && <p className="delivery__note">Confirming creates the waybill number and starts tracking.{order.customer_email ? ' The buyer is emailed the tracking link automatically.' : ''} You can still edit the details afterwards.</p>}

          {confirmed && !cancelled && (
            <>
              <Select id={id('status')} label="Delivery status" value={delivery.status} onChange={changeStatus} disabled={busy}>
                {DELIVERY_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </Select>

              <div>
                <h4 className="order__h">Customer tracking link</h4>
                <div className="rowcard__actions">
                  <Button variant="secondary" size="sm" onClick={copy}>{copied === true ? 'Copied' : 'Copy link'}</Button>
                  <a className="linkbtn" href={urlFor(delivery)} target="_blank" rel="noreferrer">Open</a>
                </div>
                <p className="delivery__note">Anyone with this link sees the status, city and your business name. Not the phone number, street address or prices.</p>
              </div>

              {delivery.rider_token && (
                <div>
                  <h4 className="order__h">Rider link</h4>
                  <div className="rowcard__actions">
                    <Button variant="secondary" size="sm" onClick={copyRider}>{copied === 'rider' ? 'Copied' : 'Copy link'}</Button>
                    <a className="linkbtn" href={`https://wa.me/?text=${encodeURIComponent(`Delivery job ${delivery.waybill_no}: ${riderLink(delivery)}`)}`} target="_blank" rel="noreferrer">Send on WhatsApp</a>
                    <button type="button" className="linkbtn" disabled={busy} onClick={() => { if (window.confirm('Make the old rider link stop working and create a new one?')) run(resetRiderLink(delivery.id)); }}>New link</button>
                  </div>
                  <p className="delivery__note">The rider opens this link (no sign-in) and taps Picked up, On the way, Delivered or Could not deliver. They see the address, phone and items, never prices. Only share it with the rider for this job.</p>
                </div>
              )}

              <div>
                <h4 className="order__h">Delivery money</h4>
                <ul className="kv">
                  <li><span>Product sales</span><strong>{formatNaira(fin.product_sales)}</strong></li>
                  <li><span>Delivery charge</span><strong>{formatNaira(fin.delivery_charge)}</strong></li>
                  <li className="kv__total"><span>Total customer payment</span><strong>{formatNaira(fin.total_customer_payment)}</strong></li>
                  <li><span>Rider payment</span><strong>{fin.rider_cost === null ? 'Not entered' : formatNaira(fin.rider_cost)}</strong></li>
                  <li><span>Delivery margin</span><strong>{fin.delivery_margin === null ? 'Enter the rider payment' : formatNaira(fin.delivery_margin)}</strong></li>
                </ul>
                <p className="delivery__note">Product sales and product profit in Insights are not changed by delivery. Record the customer’s product payment under Payments as usual.</p>
                <div className="formgrid delivery__money">
                  <label className="check"><input type="checkbox" checked={delivery.fee_collected} disabled={busy} onChange={(e) => run(updateDeliveryMoney(delivery.id, { fee_collected: e.target.checked }))} /> Delivery fee received from customer</label>
                  <label className="check"><input type="checkbox" checked={delivery.rider_paid} disabled={busy} onChange={(e) => run(updateDeliveryMoney(delivery.id, { rider_paid: e.target.checked }))} /> Rider or company paid</label>
                  <div className="delivery__rider">
                    <Field id={id('rider2')} label="Rider payment (₦)" inputMode="decimal" value={rider} onChange={(e) => setRider(e.target.value)} />
                    <Button variant="secondary" onClick={saveRider} disabled={busy}>Save</Button>
                  </div>
                </div>
              </div>

              {log.length > 0 && (
                <div>
                  <h4 className="order__h">History</h4>
                  <ul className="kv">
                    {log.map((l, i) => (
                      <li key={i}><span>{statusLabel(l.status)}</span><span>{formatDate(l.at)}</span></li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
