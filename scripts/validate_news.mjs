import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const root = new URL('../', import.meta.url);
const news = JSON.parse(await readFile(new URL('data/news.json', root), 'utf8'));
const papers = JSON.parse(await readFile(new URL('data/papers.json', root), 'utf8'));
const ids = new Set();
const papersById = new Map(papers.map(paper => [paper.id, paper]));
const annotationStart = '2026-12-10';
const isText = value => typeof value === 'string' && value.trim().length > 0;
const isLabelList = values => Array.isArray(values) && values.every(isText)
  && new Set(values.map(value => value.trim().toLowerCase())).size === values.length;

function validateAnnotation(paper) {
  const label = `Paper ${paper.id}`;
  assert(isLabelList(paper.tags) && paper.tags.some(tag => !/^(autonomous driving|needs review|unknown|n\/a)$/i.test(tag.trim())),
    `${label} needs specific Focus tags`);
  assert(isLabelList(paper.datasets), `${label} needs an explicit dataset list`);
  const evidence = paper.datasetVerification;
  assert(evidence && ['verified', 'not-applicable', 'unconfirmed'].includes(evidence.status)
    && isText(evidence.source) && new URL(evidence.source).protocol === 'https:' && isText(evidence.note),
  `${label} needs dataset evidence and a verification status`);
  if (evidence.status === 'verified') assert(paper.datasets.length > 0, `${label} needs dataset names`);
  if (evidence.status === 'not-applicable') assert(paper.datasets.length === 0, `${label} has conflicting dataset status`);
}

for (const n of news) {
  assert(n.id && !ids.has(n.id), 'Missing/duplicate news ID'); ids.add(n.id);
  assert(['paper','technical-report','whitepaper'].includes(n.type));
  assert(n.title && n.summary && n.status);
  assert(new URL(n.url).protocol === 'https:');
  for (const d of [n.published,n.discovered]) assert(/^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)));
  assert(n.published <= n.discovered, 'Future publication');
  assert(typeof n.backfill === 'boolean');
  if (n.paperId) assert(papersById.has(n.paperId), 'Unknown catalog reference: ' + n.paperId);
  if (n.type === 'paper') {
    const paper = papersById.get(n.paperId);
    assert(paper, 'Unknown paper');
    assert(paper.githubRepo, 'Ordinary paper requires a GitHub repository: ' + n.paperId);
    if (n.discovered >= annotationStart) validateAnnotation(paper);
  }
}
console.log(`News validation passed: ${news.length} entries.`);
