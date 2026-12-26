// Builds the waybill as an A4 PDF in the browser with pdf-lib. No server involved.
// Standard PDF fonts have no ₦ or accented letters, so the naira sign is drawn by hand
// and other unsupported characters are simplified.

const NAVY = [0.059, 0.102, 0.278];
const PURPLE = [0.376, 0.208, 0.878];
const INK = [0.1, 0.12, 0.2];
const MUTED = [0.42, 0.45, 0.55];
const LINE = [0.82, 0.84, 0.9];

const clean = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[^\x20-\x7E]/g, '?');

const fmt = (n) => new Intl.NumberFormat('en-NG').format(Math.round(Number(n) || 0));
const fmtDate = (v) => (v ? new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' }) : '');

export async function buildWaybillPdf(data, pdfLib) {
  const { PDFDocument, StandardFonts, rgb } = pdfLib;
  const c = (a) => rgb(a[0], a[1], a[2]);
  const doc = await PDFDocument.create();
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.CourierBold);

  const W = 595.28, H = 841.89, M = 40, CW = W - M * 2;
  const { business = {}, delivery = {}, order = {}, items = [], orderRef = '', trackingUrl = '' } = data;
  const pages = [];
  let page, y;

  const text = (t, x, yy, { size = 10, font = reg, color = INK, maxWidth } = {}) => {
    let s = clean(t);
    if (maxWidth) while (s.length > 1 && font.widthOfTextAtSize(s, size) > maxWidth) s = s.slice(0, -1);
    page.drawText(s, { x, y: yy, size, font, color: c(color) });
  };
  const wrap = (t, font, size, width) => {
    const out = [];
    for (const para of clean(t).split(/\r?\n/)) {
      let line = '';
      for (const word of para.split(/\s+/).filter(Boolean)) {
        const test = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(test, size) > width && line) {
          out.push(line);
          line = word;
        } else line = test;
      }
      out.push(line);
    }
    return out;
  };
  const rect = (x, yy, w, h, { fill, border } = {}) =>
    page.drawRectangle({ x, y: yy, width: w, height: h, color: fill ? c(fill) : undefined, borderColor: border ? c(border) : undefined, borderWidth: border ? 0.8 : 0 });
  const hline = (yy, x1 = M, x2 = W - M, color = LINE) => page.drawLine({ start: { x: x1, y: yy }, end: { x: x2, y: yy }, thickness: 0.8, color: c(color) });

  // Naira sign: an N with two bars. Returns the width used.
  const naira = (x, yy, size, color = INK) => {
    const w = size * 0.62, h = size * 0.7;
    const o = { color: c(color), thickness: size * 0.09 };
    page.drawLine({ start: { x, y: yy }, end: { x, y: yy + h }, ...o });
    page.drawLine({ start: { x: x + w, y: yy }, end: { x: x + w, y: yy + h }, ...o });
    page.drawLine({ start: { x, y: yy + h }, end: { x: x + w, y: yy }, ...o });
    page.drawLine({ start: { x: x - 1, y: yy + h * 0.38 }, end: { x: x + w + 1, y: yy + h * 0.38 }, ...o, thickness: size * 0.07 });
    page.drawLine({ start: { x: x - 1, y: yy + h * 0.62 }, end: { x: x + w + 1, y: yy + h * 0.62 }, ...o, thickness: size * 0.07 });
    return w + size * 0.25;
  };
  const money = (n, x, yy, size = 10, font = bold) => {
    const w = naira(x, yy, size);
    text(fmt(n), x + w, yy, { size, font });
  };

  const newPage = (first) => {
    page = doc.addPage([W, H]);
    pages.push(page);
    if (first) {
      rect(0, H - 86, W, 86, { fill: NAVY });
      rect(M, H - 62, 30, 30, { fill: [1, 1, 1] });
      page.drawLine({ start: { x: M + 7, y: H - 55 }, end: { x: M + 7, y: H - 41 }, thickness: 2.4, color: c(NAVY) });
      page.drawLine({ start: { x: M + 7, y: H - 41 }, end: { x: M + 15, y: H - 49 }, thickness: 2.4, color: c(NAVY) });
      page.drawLine({ start: { x: M + 15, y: H - 49 }, end: { x: M + 23, y: H - 41 }, thickness: 2.4, color: c(NAVY) });
      page.drawLine({ start: { x: M + 23, y: H - 41 }, end: { x: M + 23, y: H - 55 }, thickness: 2.4, color: c(PURPLE) });
      text('Market', M + 40, H - 54, { size: 15, font: bold, color: [1, 1, 1] });
      text('Pilot', M + 40 + bold.widthOfTextAtSize('Market', 15), H - 54, { size: 15, font: bold, color: [0.65, 0.55, 1] });
      const t = 'WAYBILL';
      text(t, W - M - bold.widthOfTextAtSize(t, 22), H - 50, { size: 22, font: bold, color: [1, 1, 1] });
      y = H - 112;
    } else {
      text(`Waybill ${delivery.waybill_no || ''} (continued)`, M, H - 50, { size: 11, font: bold });
      y = H - 80;
    }
  };

  newPage(true);

  // Waybill number, order reference, dispatch date
  text('WAYBILL NO.', M, y, { size: 8, font: bold, color: MUTED });
  text(delivery.waybill_no || 'NOT CONFIRMED', M, y - 20, { size: 18, font: mono, color: NAVY });
  text('ORDER REFERENCE', 270, y, { size: 8, font: bold, color: MUTED });
  text(orderRef, 270, y - 18, { size: 12, font: bold });
  text('DATE OF DISPATCH', 410, y, { size: 8, font: bold, color: MUTED });
  if (delivery.dispatched_at) text(fmtDate(delivery.dispatched_at), 410, y - 18, { size: 12, font: bold });
  else hline(y - 18, 410, W - M, MUTED);
  y -= 44;

  // From / To
  const boxH = 112, half = (CW - 14) / 2;
  const box = (x, title, lines) => {
    rect(x, y - boxH, half, boxH, { border: LINE });
    text(title, x + 12, y - 17, { size: 8, font: bold, color: PURPLE });
    let ly = y - 34;
    lines.forEach(([t, f, s]) => {
      for (const l of wrap(t, f, s, half - 24).slice(0, 3)) {
        if (ly < y - boxH + 8) break;
        text(l, x + 12, ly, { size: s, font: f });
        ly -= s + 4;
      }
    });
  };
  box(M, 'FROM (SELLER)', [
    [business.name || '', bold, 12],
    [business.phone ? `Tel: ${business.phone}` : '', reg, 10],
    [business.address || '', reg, 10],
  ]);
  box(M + half + 14, 'TO (RECEIVER)', [
    [delivery.recipient_name || '', bold, 12],
    [delivery.recipient_phone ? `Tel: ${delivery.recipient_phone}` : '', reg, 10],
    [delivery.address || '', reg, 10],
    [[delivery.city, delivery.state].filter(Boolean).join(', '), bold, 10],
  ]);
  y -= boxH + 16;

  // Dispatch details
  rect(M, y - 62, CW, 62, { fill: [0.96, 0.96, 0.99] });
  const cell = (x, label, value) => {
    text(label, x, y - 17, { size: 8, font: bold, color: MUTED });
    text(value || '-', x, y - 35, { size: 11, font: bold, maxWidth: 140 });
  };
  cell(M + 12, 'DISPATCH COMPANY / RIDER', delivery.courier_name);
  cell(M + 170, 'TRACKING NUMBER', delivery.tracking_number);
  cell(M + 320, 'EXPECTED DELIVERY', fmtDate(delivery.expected_date));
  text('DELIVERY FEE', W - M - 72, y - 17, { size: 8, font: bold, color: MUTED });
  money(delivery.delivery_fee, W - M - 72, y - 35, 11);
  y -= 82;

  // Items table
  const tableHead = () => {
    rect(M, y - 22, CW, 22, { fill: NAVY });
    text('ITEM', M + 10, y - 15, { size: 8, font: bold, color: [1, 1, 1] });
    text('QTY', W - M - 50, y - 15, { size: 8, font: bold, color: [1, 1, 1] });
    y -= 22;
  };
  tableHead();
  items.forEach((it, i) => {
    if (y < 80) {
      newPage(false);
      tableHead();
    }
    if (i % 2) rect(M, y - 22, CW, 22, { fill: [0.97, 0.97, 0.99] });
    text(it.name, M + 10, y - 15, { size: 10, maxWidth: CW - 90 });
    text(String(it.qty), W - M - 50, y - 15, { size: 10, font: bold });
    y -= 22;
  });
  hline(y);
  y -= 22;

  // Instructions + signature need about 190pt
  if (y < 230) {
    newPage(false);
  }
  text('DELIVERY INSTRUCTIONS', M, y, { size: 8, font: bold, color: MUTED });
  const instr = wrap(delivery.instructions || 'None.', reg, 10, CW).slice(0, 4);
  instr.forEach((l, i) => text(l, M, y - 16 - i * 14, { size: 10 }));
  y -= 16 + 14 * Math.max(instr.length, 1) + 24;

  text("RECEIVER'S CONFIRMATION", M, y, { size: 8, font: bold, color: PURPLE });
  text('I confirm I received the items above in good condition.', M, y - 16, { size: 9, color: MUTED });
  y -= 62;
  hline(y, M, M + 190, MUTED);
  hline(y, M + 215, M + 340, MUTED);
  hline(y, M + 365, W - M, MUTED);
  text('Receiver name', M, y - 12, { size: 8, color: MUTED });
  text('Signature', M + 215, y - 12, { size: 8, color: MUTED });
  text('Date', M + 365, y - 12, { size: 8, color: MUTED });

  // Footer on every page
  pages.forEach((p, i) => {
    page = p;
    hline(52);
    if (trackingUrl) text(`Track this delivery: ${trackingUrl}`, M, 38, { size: 8, color: MUTED, maxWidth: CW - 60 });
    text('Prepared with MarketPilot. MarketPilot is a record-keeping tool and is not the carrier.', M, 26, { size: 7.5, color: MUTED });
    const pn = `Page ${i + 1} of ${pages.length}`;
    text(pn, W - M - reg.widthOfTextAtSize(pn, 8), 38, { size: 8, color: MUTED });
  });

  return doc.save();
}

// Browser: builds the PDF and downloads it. pdf-lib is loaded only when this is clicked.
export async function downloadWaybill(data) {
  const pdfLib = await import('pdf-lib');
  const bytes = await buildWaybillPdf(data, pdfLib);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${data.delivery.waybill_no || 'waybill'}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return url;
}

// Opens the PDF in a new tab, where the phone or computer's print option works.
export async function printWaybill(data) {
  const pdfLib = await import('pdf-lib');
  const bytes = await buildWaybillPdf(data, pdfLib);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const w = window.open(url, '_blank');
  if (!w) {
    // Pop-up blocked: fall back to a download.
    await downloadWaybill(data);
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
