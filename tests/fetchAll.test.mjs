import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchAll } from '../src/lib/fetchAll.js';

const fake = (n) => () => ({ range: async (a, b) => ({ data: Array.from({ length: n }, (_, id) => ({ id })).slice(a, b + 1), error: null }) });

test('returns every row, past the request limit', async () => {
  for (const n of [0, 499, 500, 2345]) assert.equal((await fetchAll(fake(n))).data.length, n);
});

test('an error is passed on, never a partial total', async () => {
  const res = await fetchAll(() => ({ range: async () => ({ data: null, error: { message: 'x' } }) }));
  assert.equal(res.data, null);
});
