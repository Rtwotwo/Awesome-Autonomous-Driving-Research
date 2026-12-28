import { archiveFile, renderArchive } from './paper_archive.mjs';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const readJson = async (path) => JSON.parse(await readFile(join(root, path), 'utf8'));
const papers = await readJson('data/papers.json');
const citationCache = await readJson('data/citations.json');
const starCache = await readJson('data/github-stars.json');
const githubAudit = await readJson('data/github-audit.json');
const industryNews = await readJson('data/industry-news.json');
const starRecords = new Map(Object.entries(starCache.repositories).map(([name, record]) => [name.toLowerCase(), record]));
const datasets = await readJson('data/datasets.json');
const benchmarks = await readJson('data/benchmarks.json');
const leaderboard = await readJson('data/leaderboard.json');
const errors = [];
const https = (value) => typeof value === 'string' && value.startsWith('https://');
const datasetCategories = new Set([
  'Perception and Multimodal Understanding',
  'Motion, Planning, and Cooperative Driving',
  'Simulation and Synthetic Data'
]);
const benchmarkCategories = new Set([
  'Closed-Loop Planning',
  'Open-Loop and Non-Reactive Planning',
  'VLA and Driving Reasoning',
  'Reliability and Robustness'
]);

function unique(items, label) {
  const seen = new Set();
  for (const item of items) {
    if (!item.id) errors.push(`${label}: missing id`);
    if (seen.has(item.id)) errors.push(`${label}: duplicate id ${item.id}`);
    seen.add(item.id);
  }
}

unique(papers, 'papers'); unique(datasets, 'datasets'); unique(benchmarks, 'benchmarks'); unique(leaderboard, 'leaderboard');
const dailyNews = await readJson('data/news.json');
const newsIds = new Set();
const paperIds = new Set(papers.map(p => p.id));
const papersById = new Map(papers.map(p => [p.id, p]));
const officialReports = new Map((industryNews.entries ?? [])
  .filter(item => item.publicationType === 'company-technical-report').map(item => [item.paperId, item]));
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
if (!Array.isArray(industryNews.watchlist) || !industryNews.watchlist.length) errors.push('industry news: watchlist required');
if (!Array.isArray(industryNews.entries)) errors.push('industry news: entries must be an array');
if (!validDate(industryNews.coverageStart)) errors.push('industry news: valid coverageStart required');
for (const item of industryNews.entries || []) {
  const label = `industry news ${item.paperId}`;
  if (!paperIds.has(item.paperId) || newsIds.has(item.paperId)) errors.push(`${label}: unknown or duplicate paper`);
  newsIds.add(item.paperId);
  if (!validDate(item.date) || !validDate(item.checkedAt) || item.date > item.checkedAt) errors.push(`${label}: invalid dates`);
  if (validDate(industryNews.coverageStart) && item.date < industryNews.coverageStart) errors.push(`${label}: date precedes coverageStart`);
  if (!['arxiv-first-submission', 'official-report-release'].includes(item.dateType)) errors.push(`${label}: date basis must be explicit`);
  if (item.dateType === 'official-report-release' && (!https(papersById.get(item.paperId)?.paper)
      || /^https:\/\/arxiv\.org\//i.test(papersById.get(item.paperId)?.paper))) errors.push(`${label}: official release dates require a non-arXiv report`);
  if (item.publicationType === 'company-series-paper') {
    const report = officialReports.get(item.seriesReportId);
    if (!report || report.date <= item.date || !https(item.seriesSource)
        || item.companies?.some(company => !report.companies?.includes(company))) {
      errors.push(`${label}: series paper requires a later official report from the same company and a primary series source`);
    }
  } else if (item.publicationType !== 'company-technical-report') {
    errors.push(`${label}: company research type required`);
  }
  if (item.publicationType === 'company-technical-report' && (!Array.isArray(item.reportEvidence) || !item.reportEvidence.length
      || item.reportEvidence.some(e => !https(e.url) || !e.note || !item.companies?.includes(e.company))
      || item.companies?.some(c => !item.reportEvidence.some(e => e.company === c)))) errors.push(`${label}: official company report evidence required; affiliation alone is insufficient`);
  if (!Array.isArray(item.companies) || !item.companies.length || item.companies.some(c => !industryNews.watchlist?.includes(c))) errors.push(`${label}: company must be in watchlist`);
  if (typeof item.highlight !== 'string' || item.highlight.length < 20 || item.highlight.length > 180) errors.push(`${label}: highlight must be 20-180 characters`);
  if (!https(item.dateSource) || !Array.isArray(item.affiliationEvidence) || !item.affiliationEvidence.length
      || item.affiliationEvidence.some(e => !https(e.url) || !e.note || !item.companies?.includes(e.company))
      || item.companies?.some(c => !item.affiliationEvidence.some(e => e.company === c))) errors.push(`${label}: primary date and company evidence required`);
}
const previews = industryNews.projectPreviews ?? [];
if (!Array.isArray(previews)) errors.push('industry news: projectPreviews must be an array');
const previewNames = new Set();
const catalogNames = new Set(papers.map(paper => paper.name.trim().toLowerCase()));
for (const item of Array.isArray(previews) ? previews : []) {
  const name = typeof item.name === 'string' ? item.name.trim().toLowerCase() : '';
  const label = `industry news preview ${item.name}`;
  if (!name || previewNames.has(name) || catalogNames.has(name)) errors.push(`${label}: duplicate or missing project name`);
  previewNames.add(name);
  if (item.paperId !== undefined || item.publicationType !== 'company-project-preview'
      || item.reportStatus !== 'pending' || item.dateType !== 'company-announcement') errors.push(`${label}: project preview type and pending report status required`);
  if (!validDate(item.date) || !validDate(item.checkedAt) || item.date > item.checkedAt
      || item.date < industryNews.coverageStart) errors.push(`${label}: invalid announcement date`);
  if (!https(item.project) || !https(item.dateSource) || !Array.isArray(item.companies) || !item.companies.length
      || item.companies.some(company => !industryNews.watchlist.includes(company))) errors.push(`${label}: official project and company announcement required`);
  if (typeof item.highlight !== 'string' || item.highlight.length < 20 || item.highlight.length > 180) errors.push(`${label}: highlight must be 20-180 characters`);
}
// Outside the industry index, an explicit issuer distinguishes reports from affiliations.
const issuedReports = new Set(dailyNews
  .filter(item => ['technical-report', 'whitepaper'].includes(item.type)
    && item.paperId && item.issuer?.trim() && item.issuer === item.company
    && item.verification?.includes('https://') && https(item.url))
  .map(item => item.paperId));
const benchmarkIds = new Set(benchmarks.map((item) => item.id));
for (const paper of papers) {
  const repository = paper.githubRepo?.match(/^https:\/\/github\.com\/([a-z0-9][a-z0-9-]*\/(?!\.{1,2}\/?$)[a-z0-9_.-]+)\/?$/i)?.[1];
  if (!repository && !officialReports.has(paper.id) && !issuedReports.has(paper.id)) {
    errors.push('paper ' + paper.id + ': a public paper-specific GitHub repository is required');
  }
  const stars = repository && starRecords.get(repository.toLowerCase());
  const audit = githubAudit.records?.[paper.id];
  if (paper.githubRepo && !repository) errors.push(`paper ${paper.id}: invalid GitHub repository URL`);
  if (paper.stars !== null && (!repository || stars?.stars !== paper.stars || stars?.checkedAt !== paper.githubStarsCheckedAt)) errors.push(`paper ${paper.id}: GitHub star snapshot mismatch`);
  if (paper.stars !== null && !/^\d{4}-\d{2}-\d{2}$/.test(paper.githubStarsCheckedAt || '')) errors.push(`paper ${paper.id}: a star count requires its observation date`);
  if (paper.stars === null && paper.githubStarsCheckedAt !== null) errors.push(`paper ${paper.id}: unknown stars cannot have an observation date`);
  if (!audit || audit.repository !== paper.githubRepo || audit.codeStatus !== paper.codeStatus || audit.codeScope !== (paper.codeScope || null)) errors.push(`paper ${paper.id}: repository audit mismatch`);
  if (paper.codeScope === 'partial' && paper.codeStatus !== 'released') errors.push(`paper ${paper.id}: partial releases must identify public code`);
  const citation = citationCache.records?.[paper.id];
  if (!(paper.citationCount === null || (Number.isInteger(paper.citationCount) && paper.citationCount >= 0))) errors.push(`paper ${paper.id}: invalid citationCount`);
  if (!['available','not-indexed','unavailable'].includes(paper.citationStatus)) errors.push(`paper ${paper.id}: invalid citationStatus`);
  if (paper.citationSource !== 'OpenAlex') errors.push(`paper ${paper.id}: invalid citationSource`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paper.citationCheckedAt || '')) errors.push(`paper ${paper.id}: citationCheckedAt must be YYYY-MM-DD`);
  if (paper.citationStatus === 'available' && (!Number.isInteger(paper.citationCount) || !/^https:\/\/openalex\.org\/W\d+$/.test(paper.citationURL || ''))) errors.push(`paper ${paper.id}: available citations require a count and source record`);
  if (paper.citationStatus !== 'available' && paper.citationCount !== null) errors.push(`paper ${paper.id}: unknown citations must use null, not zero`);
  if (!citation || citation.count !== paper.citationCount || citation.source !== paper.citationSource || citation.status !== paper.citationStatus || citation.checkedAt !== paper.citationCheckedAt || citation.url !== paper.citationURL) errors.push(`paper ${paper.id}: citation snapshot mismatch`);
  if (!['e2e','world-model','vla','rsi','perception-other'].includes(paper.track)) errors.push(`paper ${paper.id}: invalid track`);
  if (typeof paper.summary !== 'string' || paper.summary.trim().length < 40 || paper.summary.trim().length > 500) errors.push(`paper ${paper.id}: summary must be 40-500 characters`);
  if ('category' in paper) errors.push(`paper ${paper.id}: subcategory field is not allowed`);
  if (!Number.isInteger(paper.year) || paper.year < 1980 || paper.year > 2100) errors.push(`paper ${paper.id}: invalid year`);
  if (!/^\d{4}(?:-\d{2})?$/.test(paper.published || '')) errors.push(`paper ${paper.id}: invalid published date`);
  if (!Array.isArray(paper.tags) || !paper.tags.length) errors.push(`paper ${paper.id}: tags required`);
  if (!['released', 'pending', 'not-found'].includes(paper.codeStatus)) errors.push(`paper ${paper.id}: invalid codeStatus`);
  if (paper.openSource !== (paper.codeStatus === 'released')) errors.push(`paper ${paper.id}: openSource must match released code status`);
  if (paper.codeStatus === 'released' && !paper.code) errors.push(`paper ${paper.id}: released code requires a verified link`);
  if (paper.codeStatus === 'not-found' && paper.code) errors.push(`paper ${paper.id}: unverified code must not have a code link`);
  if (paper.stars !== null && (!Number.isInteger(paper.stars) || paper.stars < 0)) errors.push(`paper ${paper.id}: invalid stars`);
  for (const field of ['paper','code','project','githubRepo']) if (paper[field] && !https(paper[field])) errors.push(`paper ${paper.id}: ${field} must use https`);
}
for (const id of Object.keys(citationCache.records || {})) {
  if (!paperIds.has(id)) errors.push('orphan citation record: ' + id);
}
if (Object.keys(githubAudit.records || {}).length !== papers.length) errors.push('repository audit must contain exactly one record per paper');
for (const track of ['e2e','vla','world-model','rsi','perception-other']) {
  const items = papers.filter((paper) => paper.track === track);
  for (let index = 1; index < items.length; index += 1) {
    if (items[index].published > items[index - 1].published) errors.push(`${track}: papers must be sorted newest first`);
  }
}
for (const dataset of datasets) {
  if (!dataset.task || !dataset.scale || !dataset.access) errors.push(`dataset ${dataset.id}: task, scale, and access are required`);
  if (!datasetCategories.has(dataset.category) || 'group' in dataset) errors.push(`dataset ${dataset.id}: invalid category (or legacy group field)`);
  if (!dataset.paperTitle) errors.push(`dataset ${dataset.id}: paperTitle is required`);
  if (!https(dataset.homepage)) errors.push(`dataset ${dataset.id}: homepage must use https`);
  for (const field of ['paper','code']) if (dataset[field] && !https(dataset[field])) errors.push(`dataset ${dataset.id}: ${field} must use https`);
}
for (const benchmark of benchmarks) {
  if (!benchmark.primaryMetric || typeof benchmark.higherIsBetter !== 'boolean') errors.push(`benchmark ${benchmark.id}: metric metadata required`);
  if (!benchmarkCategories.has(benchmark.category)) errors.push(`benchmark ${benchmark.id}: invalid category`);
  if (!https(benchmark.homepage)) errors.push(`benchmark ${benchmark.id}: homepage must use https`);
}
function checkEntry(entry, source) {
  if (!benchmarkIds.has(entry.benchmarkId)) errors.push(`${source} ${entry.id}: unknown benchmarkId`);
  if (!Number.isFinite(entry.score)) errors.push(`${source} ${entry.id}: score must be finite`);
  if (!['pending','verified','published'].includes(entry.status)) errors.push(`${source} ${entry.id}: invalid status`);
  for (const field of ['code','evidence']) if (!https(entry[field])) errors.push(`${source} ${entry.id}: ${field} must use https`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date || '')) errors.push(`${source} ${entry.id}: date must be YYYY-MM-DD`);
}
leaderboard.forEach((entry) => checkEntry(entry, 'leaderboard'));

const submissionDir = join(root, 'benchmark', 'submissions');
for (const file of await readdir(submissionDir)) {
  if (!file.endsWith('.json') || file === 'example.json') continue;
  checkEntry(JSON.parse(await readFile(join(submissionDir, file), 'utf8')), `submission ${file}`);
}

const archiveEntries = await readJson('data/papers-without-github.json');
const archive = await readFile(join(root, archiveFile), 'utf8');
if (archive.replaceAll('\r\n', '\n') !== renderArchive(archiveEntries, papers)) {
  errors.push(archiveFile + ' is out of date. Run npm run readme.');
}
if (errors.length) { console.error(`Validation failed (${errors.length})\n- ${errors.join('\n- ')}`); process.exit(1); }
console.log('Supplementary list checked: ' + archiveEntries.length + ' papers.');
console.log(`Validation passed: ${papers.length} papers, ${datasets.length} datasets, ${benchmarks.length} benchmarks, ${leaderboard.length} leaderboard entries.`);
