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
  return `| ${link}${title} | ${cell(p.venue)} | <sub>${focus}</sub> | ${datasets} |`;
}

export function renderArchive(entries, main) {
  validateEntries(entries, main);
  const lines = [
    '# Papers without a verified GitHub repository', '',
    '[← Main catalog](README.md#papers) · [Submission guidelines](CONTRIBUTING.md#adding-a-paper)', '',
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
        '| **Method / Paper** | **Venue** | **Focus** | **Datasets** |', '|---|---|---|---|',
        ...group.map(paperRow), '', '</details>', '');
    }
    sections.push('[Back to research tracks](#research-tracks)', '');
  }
  lines.push('', 'Years follow the original publication record. A later venue date may differ. Blank dataset cells indicate that no dataset name was recorded.', '', ...sections);
  return lines.join('\n');
}
