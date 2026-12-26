// Renders sample waybills to check the layout by eye: node tests/pdf-render.mjs <outdir>
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { buildWaybillPdf } from '../src/lib/waybillPdf.js';
const require = createRequire('/usr/local/lib/node_modules_global/');
const pdfLib = require('pdf-lib');
const out = process.argv[2] || '.';
const base = {
  business: { name: 'Mythbborrn Press Store', phone: '08012345678', address: '14 Market Road, Asaba, Delta State' },
  delivery: { waybill_no: 'WB-261221-A1B2C', recipient_name: 'Okonkwọ Chidi Emmanuel', recipient_phone: '08098765432', address: '27 Allen Avenue, Ikeja', city: 'Ikeja', state: 'Lagos', delivery_fee: 3000, courier_name: 'GIG Logistics', tracking_number: 'GIG123456', expected_date: '2026-12-24', dispatched_at: '2026-12-21T09:00:00Z', instructions: 'Call before arrival. Fragile items inside.' },
  order: { total: 50000 }, orderRef: 'MP-4F2A9C', trackingUrl: 'https://market-pilot.myth-e07.workers.dev/track?code=0123456789abcdef0123456789abcdef',
};
fs.writeFileSync(`${out}/waybill-short.pdf`, await buildWaybillPdf({ ...base, items: [{ name: 'Rice 50kg', qty: 2 }, { name: 'Vegetable oil 5L', qty: 4 }] }, pdfLib));
fs.writeFileSync(`${out}/waybill-long.pdf`, await buildWaybillPdf({ ...base, items: Array.from({ length: 40 }, (_, i) => ({ name: `Item number ${i + 1}`, qty: i + 1 })) }, pdfLib));
