import { exportSets } from '../../lib/csv.js';

const FILES = [
  ['orders', 'Orders'],
  ['products', 'Products'],
  ['payments', 'Payments'],
  ['expenses', 'Expenses'],
];

// Downloads are made in the browser from the data already loaded. Nothing is sent anywhere.
export default function ExportSection({ data, plan }) {
  const allowed = plan === 'professional' || plan === 'enterprise';
  const download = (key) => {
    const csv = `\ufeff${exportSets(data)[key]}`; // BOM so Excel reads ₦ and accents correctly
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `marketpilot-${key}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <section className="card panel">
      <h2 className="panel__title">Export your data</h2>
      <p className="panel__text">
        {allowed
          ? 'Download your records as spreadsheet files (CSV). They open in Excel and Google Sheets. The latest 1,000 orders and payments are included.'
          : 'Data export is available on the Professional and Enterprise plans. Open Billing to upgrade.'}
      </p>
      {allowed && (
        <div className="rowcard__actions">
          {FILES.map(([key, label]) => <button key={key} type="button" className="btn btn--secondary btn--sm" onClick={() => download(key)}>{label} (CSV)</button>)}
        </div>
      )}
    </section>
  );
}
