// Exercises the Edge Function with a mocked network. It does not call a real AI service.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../supabase/functions/ai-assistant/index.ts', import.meta.url), 'utf8');
const { handle, unsupportedNumbers, buildFacts } = await import(`data:text/javascript,${encodeURIComponent(source)}`);
const data = JSON.parse(fs.readFileSync(new URL('./fixture.json', import.meta.url)));
const env = { SUPABASE_URL: 'https://x.test', SUPABASE_ANON_KEY: 'anon', ANTHROPIC_API_KEY: 'k', AI_ALLOWED_EMAILS: 'owner@example.com' };

let sent;
function mock({ email = 'owner@example.com', auth = true, answer = '' } = {}) {
  globalThis.fetch = async (url, init) => {
    const json = (b, ok = true) => ({ ok, json: async () => b });
    if (url.endsWith('/auth/v1/user')) return json({ id: email, email }, auth);
    if (url.endsWith('/rpc/mp_insights')) return json(data);
    sent = JSON.parse(init.body);
    return json({ content: [{ type: 'text', text: answer }] });
  };
}
const call = async (body, e = env) => {
  const res = await handle(new Request('https://x.test', { method: 'POST', headers: { Authorization: 'Bearer t' }, body: JSON.stringify(body) }), e);
  return [res.status, await res.json()];
};

test('access control', async () => {
  mock();
  assert.equal((await call({ question: 'hi' }, { ...env, ANTHROPIC_API_KEY: '' }))[0], 503);
  mock({ auth: false });
  assert.equal((await call({ question: 'hi' }))[0], 401);
  mock({ email: 'stranger@example.com' });
  assert.equal((await call({ question: 'hi' }))[0], 403);
});

test('customer names are aliased going out and restored coming back', async () => {
  mock({ answer: 'Customer 1 owes ₦16,000.' });
  const [status, body] = await call({ question: 'How much does Ada owe? Is it adequate?' });
  assert.equal(status, 200);
  assert.equal(body.text, 'Ada owes ₦16,000.');
  const prompt = sent.messages[0].content;
  assert.ok(!/\bAda\b|\bBola\b/.test(prompt));
  assert.match(prompt, /adequate/);
});

test('invented figures are discarded', async () => {
  const { facts } = buildFacts(data);
  assert.deepEqual(unsupportedNumbers('Sales were ₦32,000 and net ₦5,500, down 54.2% on 2026-12-12.', facts), []);
  for (const bad of ['You made ₦47,250.', 'About ₦32k in sales.', 'Profit fell 61%.', 'Sales of 1,234,567']) {
    assert.ok(unsupportedNumbers(bad, facts).length, bad);
  }
  mock({ answer: 'You made ₦99,999.' });
  assert.equal((await call({ question: 'profit?' }))[0], 422);
});
