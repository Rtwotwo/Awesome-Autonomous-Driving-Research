// The active catalog and the supplementary reading list share track names,
// but the latter never feeds the homepage, News, or the main paper counts.
export const tracks = [
  ['e2e', 'End-to-End Autonomous Driving'],
  ['vla', 'Vision-Language-Action Models'],
  ['world-model', 'Driving World Models'],
  ['rsi', 'Recursive Self-Improvement for Autonomous Driving'],
  ['perception-other', 'Perception & Other Driving Research']
];
export const archiveFile = 'PAPERS_WITHOUT_GITHUB.md';

const requiredText = v => typeof v === 'string' && v.trim() && !/[\r\n]/.test(v);
const validLabels = values => Array.isArray(values) && values.every(requiredText);
const titleKey = title => title.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const anchor = title => title.toLowerCase().replace(/&/g, '').replaceAll(' ', '-');
const cell = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('|', '&#124;').replaceAll('[', '&#91;').replaceAll(']', '&#93;');

function identities(p) {
  const keys = [`id:${p.id}`, `title:${titleKey(p.title)}`, `url:${p.paper}`];
  const arxiv = p.paper.match(/arxiv\.org\/(?:abs|pdf)\/(\d{4}\.\d{4,5})/i)?.[1]
    || p.id.match(/^(\d{4})-(\d{4,5})$/)?.slice(1).join('.');
  if (arxiv) keys.push(`arxiv:${arxiv}`);
  const doi = p.doi || p.paper.match(/doi\.org\/(.+)/i)?.[1];
  if (doi) keys.push('doi:' + doi.replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i, '').toLowerCase());
  return keys;
}

function validateEntries(entries, main) {
  const seen = new Map();
  for (const p of main) for (const key of identities(p)) seen.set(key, p.id);
  for (const p of entries) {
    if (![p.id, p.title, p.paper, p.venue].every(requiredText) ||
        (p.name !== undefined && !requiredText(p.name)) ||
        !/^https:\/\/[^\s<>|]+$/.test(p.paper) || new URL(p.paper).hostname === 'github.com' ||
        !tracks.some(([id]) => id === p.track) || !/^\d{4}(?:-(?:0[1-9]|1[0-2]))?$/.test(p.published) ||
        !validLabels(p.tags) || !p.tags.length || !validLabels(p.datasets) || p.githubRepo) {
      throw new Error(`Invalid supplementary paper: ${p.id}`);
    }
    const v = p.datasetVerification;
    if (!validLabels(p.authors) || !p.authors.length ||
        !['verified', 'unconfirmed', 'not-applicable'].includes(v?.status) ||
        !/^https:\/\/[^\s<>|]+$/.test(v.source) || !requiredText(v.note) ||
        (v.status === 'verified' && !p.datasets.length) ||
        (v.status === 'not-applicable' && p.datasets.length)) {
      throw new Error(`Missing authors or inconsistent dataset evidence for ${p.id}`);
    }
    for (const key of identities(p)) {
      if (seen.has(key)) throw new Error(`Supplementary paper ${p.id} duplicates ${seen.get(key)} (${key})`);
      seen.set(key, p.id);
    }
  }
}

function paperRow(p) {
  const link = `[**${cell(p.name || p.title)}**](${p.paper})`;
  const title = p.name && p.name !== p.title ? `<br><sub>${cell(p.title)}</sub>` : '';
  const focus = p.tags.map(cell).join(' · ');
  const datasets = p.datasets.map(cell).join(', ');
  const { status, source } = p.datasetVerification;
  const check = { verified: 'Verified', unconfirmed: 'Pending review', 'not-applicable': 'No independent data' }[status];
  const notes = [
    p.review === 'abstract' && 'Initial check: abstract',
    p.availabilityNote && cell(p.availabilityNote)
  ].filter(Boolean);
  const note = notes.length ? `<br><sub>${notes.join(' · ')}</sub>` : '';
  const date = p.submitted || p.publicationDate || p.published;
  return `| ${link}${title}${note} | ${cell(p.venue)}<br><sub>${cell(date)}</sub> | <sub>${focus}</sub> | ${datasets} | [${check}](<${source}>) |`;
}

export function renderArchive(entries, main) {
  validateEntries(entries, main);
  const lines = [
    '# Papers without a verified GitHub repository', '',
    '[← Main catalog](README.md#papers) · [Author lists and dataset notes](data/papers-without-github.json) · [Submission guidelines](CONTRIBUTING.md#papers-without-a-verified-github-repository)', '',
    `These **${entries.length} papers** have a primary source but no verified public GitHub repository for the work. Code may be available elsewhere. Select a paper name to read the original publication.`, '',
    'Once a public repository is verified, the paper moves to the main catalog. Official corporate reports and white papers can appear there without a repository.', '',
    '## Research tracks', '',
    '| Track | Papers |', '|:---|---:|'
  ];
  const sections = [];
  for (const [id, title] of tracks) {
    const papers = entries.filter(p => p.track === id).sort((a, b) =>
      b.published.localeCompare(a.published) || (b.submitted || '').localeCompare(a.submitted || '') ||
      a.id.localeCompare(b.id, 'en'));
    if (!papers.length) continue;
    lines.push(`| [${title}](#${anchor(title)}) | ${papers.length} |`);
    sections.push(`## ${title}`, '');
    const years = new Set(papers.map(p => p.published.slice(0, 4)));
    for (const year of years) {
      const group = papers.filter(p => p.published.startsWith(year));
      sections.push(`<details${year === papers[0].published.slice(0, 4) ? ' open' : ''}>`,
        `<summary><strong>${year}</strong> · ${group.length} paper${group.length === 1 ? '' : 's'}</summary>`, '',
        '| **Method / Paper** | **Venue / Date** | **Focus** | **Datasets** | **Dataset check** |', '|---|---|---|---|---|',
        ...group.map(paperRow), '', '</details>', '');
    }
    sections.push('[Back to research tracks](#research-tracks)', '');
  }
  lines.push('', 'Dates show the first submission where available, otherwise the publication date or month. A later venue date may differ. An initial abstract check covers the abstract and metadata only.', '', 'Follow the dataset check link to the source. **Pending review** means the evidence is incomplete, even when names are listed. A blank cell with **No independent data** indicates that the paper reports no independent experimental data.', '', ...sections);
  return lines.join('\n');
}
