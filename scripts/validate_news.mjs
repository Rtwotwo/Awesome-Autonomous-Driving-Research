import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const root = new URL('../', import.meta.url);
const news = JSON.parse(await readFile(new URL('data/news.json', root), 'utf8'));
const papers = JSON.parse(await readFile(new URL('data/papers.json', root), 'utf8'));
const ids = new Set();
for (const n of news) {
  assert(n.id && !ids.has(n.id), 'Missing/duplicate news ID'); ids.add(n.id);
  assert(['paper','technical-report','whitepaper'].includes(n.type));
  assert(n.title && n.summary && n.status);
  assert(new URL(n.url).protocol === 'https:');
  for (const d of [n.published,n.discovered]) assert(/^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)));
  assert(n.published <= n.discovered, 'Future publication');
  assert(typeof n.backfill === 'boolean');
  if (n.type === 'paper') assert(papers.some(p => p.id === n.paperId), 'Unknown paper');
}
console.log(`News validation passed: ${news.length} entries.`);
