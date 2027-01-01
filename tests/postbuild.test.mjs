import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

test('sitemap.xml and robots.txt are always written, and skip private pages', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'pb-'));
  await writeFile(path.join(dir, 'index.html'), '<html><head><title>x</title><meta name="description" content="d" /><meta property="og:title" content="t" /><meta property="og:description" content="d" /></head></html>');
  const env = { ...process.env }; delete env.SITE_URL;
  execFileSync('node', [path.resolve('scripts/postbuild.mjs'), dir], { env });
  const map = await readFile(path.join(dir, 'sitemap.xml'), 'utf8');
  assert.match(map, /<loc>https:\/\/market-pilot\.myth-e07\.workers\.dev\/<\/loc>/);
  assert.match(map, /\/pricing\//);
  assert.match(map, /\/market\//);
  assert.doesNotMatch(map, /\/app\b|\/login|\/track|\/store|\/rider/);
  const robots = await readFile(path.join(dir, 'robots.txt'), 'utf8');
  assert.match(robots, /Sitemap: https:\/\/market-pilot\.myth-e07\.workers\.dev\/sitemap\.xml/);
});
