import { test } from 'node:test';
import assert from 'node:assert/strict';
import { progress, referralLink, validCode } from '../src/lib/referral.js';

test('referral codes: only short letters and digits are accepted', () => {
  assert.equal(validCode('a1b2c3d4'), true);
  assert.equal(validCode('<script>'), false);
  assert.equal(validCode(''), false);
  assert.equal(validCode(null), false);
  assert.equal(validCode('x'.repeat(40)), false);
});

test('link and progress', () => {
  assert.equal(referralLink('a1b2c3d4', 'https://s.test', ''), 'https://s.test/signup?ref=a1b2c3d4');
  assert.deepEqual(progress({ needed: 10, toward_next: 3 }), { done: 3, needed: 10, percent: 30 });
  assert.equal(progress({ needed: 10, toward_next: 25 }).done, 10);
  assert.equal(progress({ needed: 10, toward_next: -2 }).done, 0);
  assert.equal(progress(null).percent, 0);
});

test('captureRef keeps a valid code and ignores junk', async () => {
  const mem = new Map();
  globalThis.window = { localStorage: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) }, location: { search: '' } };
  const m = await import('../src/lib/referral.js');
  m.captureRef('?ref=%3Cb%3E'); assert.equal(m.pendingRef(), null);
  m.captureRef('?x=1&ref=AbC12345'); assert.equal(m.pendingRef(), 'abc12345');
  m.clearRef(); assert.equal(m.pendingRef(), null);
  delete globalThis.window;
});
