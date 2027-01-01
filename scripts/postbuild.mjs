// Runs after `vite build`. Turns the single-page build into a host-friendly static site:
//   - dist/<route>/index.html for every page, with its own <title>, description and canonical URL
//     (so GitHub Pages and other static hosts serve real files at clean URLs)
//   - dist/404.html (the app shows its own "page not found" screen)
//   - robots.txt and sitemap.xml (SITE_URL, or the live address by default)
//
// Usage: node scripts/postbuild.mjs dist
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { routeMeta } from '../src/data/routeMeta.js';

const outDir = path.resolve(process.argv[2] || 'dist');
// Falls back to the live address so sitemap.xml and canonical links are always written.
const siteUrl = (process.env.SITE_URL || 'https://market-pilot.myth-e07.workers.dev').replace(/\/+$/, '');
const base = (process.env.VITE_BASE || '/').replace(/\/+$/, '');

const template = await readFile(path.join(outDir, 'index.html'), 'utf8');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function render(meta, route) {
  let html = template
    .replace(/<title>.*?<\/title>/s, `<title>${esc(meta.title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(meta.description)}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(meta.title)}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${esc(meta.description)}$2`);

  const extra = [];
  if (meta.noindex) extra.push('<meta name="robots" content="noindex" />');
  if (siteUrl && route !== null) {
    extra.push(`<link rel="canonical" href="${siteUrl}${base}${route === '/' ? '/' : `${route}/`}" />`);
  }
  if (extra.length) html = html.replace('</head>', `    ${extra.join('\n    ')}\n  </head>`);
  return html;
}

for (const meta of routeMeta) {
  const html = render(meta, meta.path);
  if (meta.path === '/') {
    await writeFile(path.join(outDir, 'index.html'), html);
  } else {
    const dir = path.join(outDir, meta.path);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'index.html'), html);
  }
}

await writeFile(
  path.join(outDir, '404.html'),
  render({ title: 'Page not found — MarketPilot', description: 'This page does not exist.', noindex: true }, null),
);

const sitemapRoutes = routeMeta.filter((m) => !m.noindex);
await writeFile(
  path.join(outDir, 'robots.txt'),
  `User-agent: *\nAllow: /\nDisallow: /app/\n\nSitemap: ${siteUrl}${base}/sitemap.xml\n`,
);
{
  const today = new Date().toISOString().slice(0, 10);
  const urls = sitemapRoutes
    .map((m) => `  <url><loc>${siteUrl}${base}${m.path === '/' ? '/' : `${m.path}/`}</loc><lastmod>${today}</lastmod></url>`)
    .join('\n');
  await writeFile(
    path.join(outDir, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
  );
}
console.log(`postbuild: wrote ${routeMeta.length} route pages, 404.html, robots.txt, sitemap.xml`);
