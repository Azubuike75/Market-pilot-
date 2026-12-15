// Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { answerQuestion, buildReport, change, money, restockList, productRankings, SUGGESTED_QUESTIONS } from '../src/lib/insights.js';

// fixture.json is the real mp_insights() output for the test data in tests/seed.sql.
const read = (n) => JSON.parse(fs.readFileSync(new URL(n, import.meta.url)));
const data = read('./fixture.json');
const empty = read('./fixture-empty.json');
const ask = (q) => answerQuestion(q, data).join(' ');

test('database totals', () => {
  const c = data.periods.this_month.current;
  assert.deepEqual([c.sales, c.cogs, c.gross_profit, c.expenses, c.net_profit, c.received, c.received_on_cancelled],
    [32000, 21000, 11000, 5500, 5500, 14000, 1500]);
  assert.equal(data.periods.this_month.previous.net_profit, 12000);
  assert.equal(data.outstanding.total, 18000);
});

test('no other business leaks in', () => {
  assert.ok(!JSON.stringify(data).includes('SECRET'));
  assert.equal(empty.periods.this_month.current.sales, 0);
});

test('money and change wording', () => {
  assert.equal(money(-1500.5), '−₦1,500.5');
  assert.equal(change(5500, 12000), 'down ₦6,500 (54.2%)');
  assert.equal(change(100, -50), 'up ₦150');
});

test('assistant answers the six suggested questions', () => {
  const [profit, expenses, products, owe, restock, why] = SUGGESTED_QUESTIONS.map(ask);
  assert.match(profit, /₦5,500.*overstated/);
  assert.match(expenses, /₦5,500.*Rent: ₦4,000.*Transport: ₦1,500/);
  assert.match(products, /Rice: ₦9,000/);
  assert.match(owe, /₦18,000.*Ada: ₦16,000.*Bola: ₦2,000/);
  assert.match(restock, /Rice: 10 in stock, about 10 days left; order about 16/);
  assert.match(why, /down ₦6,500.*Cost of goods sold down/);
});

test('assistant refuses what it cannot answer', () => {
  assert.match(ask('What were sales last year?'), /this week, this month/);
  assert.match(ask('Who is the president?'), /cannot answer/);
  assert.match(answerQuestion('profit?', empty)[0], /no records/);
});

test('rankings, restock and report', () => {
  assert.deepEqual(restockList(data).map((p) => p.name), ['Rice']);
  assert.deepEqual(productRankings(data).declining.map((p) => p.name), ['Rice']);
  assert.ok(!productRankings(data).topProfit.some((p) => p.name === 'Soap'));
  const titles = buildReport(data, 'this_month').map((s) => s.title);
  assert.ok(titles.includes('Potential problems') && titles.includes('Missing or limited data'));
  assert.equal(buildReport(empty, 'this_month')[0].title, 'Not enough data yet');
});
