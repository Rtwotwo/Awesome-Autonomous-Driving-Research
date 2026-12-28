# Contributing

Contributions of papers, datasets, benchmarks, and reproducible results are welcome. Keep each pull request focused on one type of change and cite primary sources that maintainers can verify.

## Adding a Paper

The source of truth is `data/papers.json`. Add a verified paper to the appropriate track, together with a repository-audit record and an explicit citation availability record. Then run `npm run readme` and `npm run validate`. Zotero sync updates previously reviewed records only. Submit new papers for review before synchronizing.

```bash
node scripts/sync_zotero.mjs path/to/Autonomous-Driving.bib
```

A paper in the main catalog must meet these criteria.

- directly address end-to-end autonomous driving, driving world models, vision-language-action driving, recursive self-improvement, or perception and supporting driving research;
- provide an arXiv, conference, or publisher page;
- have a title, year, and source that can be independently verified;
- provide a public GitHub repository maintained by the authors or their organization for this work.

Enter the repository home URL in `githubRepo` and document the source and repository in `data/github-audit.json`. A dedicated project site repository, README, data or partial release qualifies. A user profile, project URL alone, unrelated repository or inaccessible link does not.

Verified corporate technical reports and full corporate white papers are exempt. Record issuer evidence in `reportEvidence` for company reports in the industry index. For other company reports, document the publisher in `issuer` and `company` and link the primary evidence in `verification` in `data/news.json`. Company affiliation alone does not qualify.

Use one primary track per paper: `e2e`, `vla`, `world-model`, `rsi`, or `perception-other`. Keep each track newest first and do not add topic subcategories. A planned release in a verified repository can be `pending`. Mark a release as `released` only after verifying actual implementation files. Scope-limited releases use `codeScope: "partial"` with a short explanation. Discovery articles are leads; cite primary paper and author sources for catalog facts.

## Papers without a verified GitHub repository

Use the [separate reading list](PAPERS_WITHOUT_GITHUB.md) for relevant papers with verified primary sources when no paper-specific public GitHub repository has been confirmed. This includes papers with code hosted elsewhere. Keep unverified leads in the discovery audit.

Edit `data/papers-without-github.json`. Each entry needs `id`, `track`, `title`, `published` (YYYY or YYYY-MM), `venue`, the primary `paper` URL, `tags` for the research focus, and `datasets` for confirmed names. Use an empty array for unknown datasets. Include the method `name`, `submitted` date and `doi` when available. Include the full `authors` list and `datasetVerification` with a source URL, a note on data usage, and a status of `verified`, `unconfirmed` or `not-applicable`. Use `review: "abstract"` when only the abstract and metadata were checked. The dataset check links to its source separately.

When a repository qualifies, move the work to `data/papers.json` and add the required audit, citation and applicable News records in the same change. Keep its ID. Run `npm run readme` to generate both Markdown files and `npm run validate` to check for stale output and duplicate records across lists.

## Maintaining Industry Research News

Backfill company reports from **January 1, 2026** onward (`coverageStart: "2026-01-01"`), not only the last seven days. The rolling seven-day window is for fresh discovery; also check earlier unselected reports within this coverage period. Keep the earliest paper submission date distinct from a later company announcement. Record backfill sources and unresolved coverage gaps in `backfillRuns`; do not claim exhaustive coverage when evidence is incomplete.

Maintain `data/industry-news.json` alongside the paper catalog. Track automotive research teams worldwide, including Xiaomi, XPeng, NIO, Momenta, Horizon Robotics, ByteDance, Alibaba, Zhuoyu Technology (ZYT), NVIDIA and Tesla. Each News paper occupies its own row and references a verified paper in `data/papers.json`.

Use the first arXiv submission date shown by the primary record (`dateType: "arxiv-first-submission"`). Reports without an arXiv record can use a verifiable first official release date (`dateType: "official-report-release"`) and a link to the full report. Record `checkedAt` separately. Each company needs primary affiliation evidence from the paper or an official author/company resource. A model being used as a backbone, a sponsorship, or a similarly named method is not sufficient affiliation evidence.

For reports, set `publicationType: "company-technical-report"` and provide `reportEvidence` for each company: an official team-signed report, a company announcement, or the official team's system-report release. Label public drafts explicitly. Individual or intern-led projects without official team ownership do not qualify; do not infer internship status from names, seniority or university affiliations. Academic collaboration alone is insufficient. If company report status cannot be confirmed, keep the paper in its original track and omit it from News. Preserve previously selected records and review reasons in `excludedEntries` when narrowing eligibility.

For a documented series predecessor within the News date window, use `publicationType: "company-series-paper"`, `seriesReportId` for the later official report, and `seriesSource` for the primary evidence. Series papers are labeled separately from official reports. Earlier papers outside the News window remain available in the main catalog.

Place an explicitly approved official project preview, such as WorldGPT, in `projectPreviews` with `publicationType: "company-project-preview"`, `reportStatus: "pending"`, its official project URL, and the sourced company announcement date. Previews have a Project link and do not count as papers or reports. Replace the preview when a verifiable full report can be cataloged.

Keep the highlight in English and under 180 characters. Preserve older entries: the entire News section is collapsible and expanded by default, with all entries newest first. Within each of the five paper tracks, combine papers from 2024 and earlier into one collapsed group; keep newer years separate. Watchlist companies without a verified paper remain in the watchlist; do not invent entries or substitute business announcements. Record coverage limitations in the data file. Run `npm run readme` and `npm run validate` after changes.

## Adding a Benchmark

Edit `data/benchmarks.json` and specify the evaluation setting, data scale, primary metric, and `higherIsBetter`. Clearly distinguish open-loop, non-reactive simulation, reactive simulation, and interactive closed-loop evaluation.

## Adding a Dataset

Edit `data/datasets.json` and record the task, scale, access conditions, original paper, and official project or repository. Keep training resources separate from evaluation protocols when a resource serves both roles.

## Refreshing GitHub Stars

Run `npm run update:stars` to refresh the cached GitHub star counts in `data/github-stars.json`. Star counts are snapshots and must retain their retrieval date.

## Submitting a Leaderboard Result

Read `benchmark/README.md`, copy `benchmark/submissions/example.json`, and provide code plus evaluation evidence. Maintainers add accepted entries to `data/leaderboard.json` after reviewing the protocol and evidence.

## Local Checks

```bash
npm run validate
npm run serve
```

Check paper filters, search, benchmark selection, links, and responsive layouts before opening a pull request.
