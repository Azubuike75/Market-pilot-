import test from 'node:test';
import assert from 'node:assert/strict';
import { orderMessageLink, whatsappLink } from '../src/lib/promos.js';

test('WhatsApp link keeps digits only and encodes the message', () => {
  const url = new URL(whatsappLink({ whatsapp: '+234 803 123 4567', seller: 'A & B', title: 'Rice #1' }));
  assert.equal(url.pathname, '/2348031234567');
  assert.match(url.searchParams.get('text'), /Hello A & B, I saw "Rice #1"/);
});

test('receipt and reminder links', () => {
  const args = { order: { customer_name: 'Ada', customer_phone: '0803 123 4567', total: 5000 }, info: { paid: 2000, balance: 3000 }, ref: 'MP-1', business: { name: 'Shop', bank_name: 'GTB', bank_account_no: '0123456789' }, items: [{ qty: 2, name: 'Rice', unit_price: 2500 }] };
  const receipt = new URL(orderMessageLink('receipt', args));
  assert.equal(receipt.pathname, '/2348031234567');
  assert.match(receipt.searchParams.get('text'), /2 x Rice: ₦5,000[\s\S]*Balance: ₦3,000/);
  assert.match(new URL(orderMessageLink('reminder', args)).searchParams.get('text'), /₦3,000 is outstanding[\s\S]*0123456789/);
  assert.equal(orderMessageLink('receipt', { ...args, order: { customer_phone: '123' } }), '');
});
