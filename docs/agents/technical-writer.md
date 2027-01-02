# Technical Writer Playbook (Tolkira)

Normative checklist for the pre-release Technical Writer gate; `AGENTS.md`,
`CONTRIBUTING.md` and `docs/agents/review.md` keep the short invariant. Read
it before every release or changelog rewrite.

## Role, inputs and outputs

- Fresh worker before the tag/stage, separate from implementer and coordinator;
  the writer is author and an independent reviewer (DAR-style, different worker)
  checks the markdown-only release docs.
- Inputs: `git log`/`git diff` since the last tag; active/archived OpenSpec
  evidence; resolved `docs/BACKLOG.md`; facts in `docs/DROP-IN-VALIDATION.md`,
  `docs/PDF.md`, `docs/EMAIL.md`, `docs/LIMITATIONS.md`, `SECURITY.md`,
  `docs/COMPATIBILITY.md`; prior release section; MKT notes; package version
  and git tags.
- Owns the current `docs/CHANGELOG.md` section, `README.md` and GitHub Release
  draft; never change code, version pins, host-matrix evidence or released
  package contents. Never invent facts, move a change across releases,
  weaken/delete a test or turn a limit into a promise. If prose conflicts with
  a test pin, move the fact to canonical docs/evidence and update the guard in
  the same reviewed change.
- Returns checklist status, files changed, facts/links checked, commands run
  and open risks (e.g. host-matrix or tarball SHA re-confirmation pending).

## Budgets

`scripts/release-docs.mjs` enforces structure via `npm run release:housekeeping`;
it does not judge prose.

- Current release: ~10-40 content lines target, hard max 40; the latest section
  must be non-empty (gate min 1), and small genuine patches may be shorter,
  never padded. Content lines are non-blank, non-heading,
  non-reference-definition lines; wrapped bullet lines count.
- Historical sections: ~10-40 target, hard max 40; small genuine patches may be
  shorter, never padded. `README.md`: 100-150 physical lines target (gate
  tolerance 90-160).
- GitHub Release: concise intro, 3-4 highlights, upgrade/migration note when
  needed, exact changelog anchor (~10-15 lines).

## CHANGELOG.md

Follow [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/) and
[Semantic Versioning 2.0.0](https://semver.org/). Our hybrid keeps KAC's six
categories, an empty `## [Unreleased]` and a repo-specific `### Breaking` first
when needed. [Common Changelog](https://common-changelog.org/) is stricter
(four categories, no `Unreleased`/`[YANKED]`, refs/authors, bold
`**Breaking:**`); borrow its impact-first style, keep our categories, empty
`Unreleased` and canonical evidence links (not commit hashes).

- Header: `# Changelog`, "All notable changes" sentence, Keep a Changelog link
  and SemVer statement.
- Headings: `## [x.y.z] - YYYY-MM-DD`, no `v`, valid ISO date, newest first,
  unique versions descending SemVer, latest matches `package.json`; keep text,
  dates and order stable (anchors and historical facts).
- Categories: only `### Breaking` (first when present), `### Added`,
  `### Changed`, `### Deprecated`, `### Removed`, `### Fixed`, `### Security`.
  Omit empty ones; no `### Known gaps` or deeper headings; each category needs
  a bullet and each release at least one category.
- Content: 1-3 sentences on impact/compatibility; imperative, self-describing
  bullets, one change per bullet (wrapping is fine); merge related changes;
  drop dotfiles, dev-only deps, style-only, no-op and internal-only refactors;
  pre-1.0 minors may break, never silently.
- Breaking: list public API, CLI flags/defaults, exit codes, output/report byte
  contracts, JSON summary/manifest schemas, compatibility shim or minimum
  runtime breaks under `### Breaking` first with a short migration note;
  deprecate in `Changed`/`Deprecated` one release before removal; use `[YANKED]`
  on a pulled release heading only as a conscious gate exception.
- Evidence, not clutter: link canonical docs (`PDF.md`, `EMAIL.md`,
  `SECURITY.md`, `COMPATIBILITY.md`) or archived OpenSpec/BACKLOG entries; no
  byte deltas, hashes, test/declaration/tarball counts, review verdicts, session
  IDs, CodeQL/alert numbers or host pins; keep user-facing limits (e.g. 10 MB).
- Version links: reference definitions at the bottom for every existing tag
  (e.g. `[0.10.0]: .../compare/v0.9.2...v0.10.0`) plus `[Unreleased]`; add the
  new release's compare link in the final commit the tag will point to (it
  resolves once tagged), never a link to a missing tag earlier.
- Historical rewrites: preserve versions, dates, order, breaking/security facts
  and migration notes; compress internal mechanics into outcomes and links;
  never move a later feature into an earlier section; keep the 0.9.0
  display-URI canonicalize-then-redact rule and baseline re-baselining facts;
  0.11.0 stays within 40 content lines with its six changes and compatibility
  facts; 0.9.0 through 0.1.0 stay compressed to the historical budget with
  migration facts intact; tiny releases (0.1.2, 0.5.1, 0.9.2) are not padded.

## README.md (npm landing page)

[npm README guidance](https://docs.npmjs.com/about-package-readme-files) makes
the root README the package page; keep it a landing page, not a contract dump.

- Order: title, one-sentence promise, short intro, screenshot, current release
  + npm + Changelog links, install, quick start (CLI + small Node API sample),
  user benefits, Agents/CI pointer, concise PDF/email/print summary,
  privacy/limits, migration, why it exists, docs map, development, contributing,
  license.
- Keep agent detail out: option matrices, `--capabilities`/`--json` contracts
  and limits belong in `llms.txt`, `docs/AGENT-INTERFACE.md`, `docs/PDF.md`,
  `docs/EMAIL.md`, `--capabilities` and `--json`; mention and link briefly.
- Links: Changelog, npm package, `llms.txt`, `docs/README.md`,
  `docs/AGENT-INTERFACE.md`, `docs/PDF.md`, `docs/CI.md`, `SECURITY.md`,
  `CONTRIBUTING.md`, `AGENTS.md`, `LICENSE`; use absolute canonical GitHub links
  (or another form that renders on GitHub and npm) for repo docs.
- Scanning: short paragraphs, front-loaded facts, 2-7 parallel bullets per
  list, sentence-case headings, no release-mechanics or byte-delta chatter;
  never duplicate the changelog section.

## GitHub Release description

The workflow never creates the GitHub Release; the maintainer drafts it after
approval. Shape:

```md
## v<version>

One or two sentences on what users get and what matters when upgrading.

- Highlight 1.
- Highlight 2.
- Highlight 3.

Upgrade: <migration or breaking note, or "No breaking changes.">
Full release notes: <canonical changelog link with the exact version anchor>
```

Never paste the full changelog, internal file names, declaration/test counts,
benchmark host details, hashes or host-matrix pins into the release body.

## Writing for humans and agents

- Headings/links: one H1; sentence-case descriptive headings; no skipped levels
  or empty headings; descriptive link text (no "click here"), matching the page
  title or a short phrase, never raw URLs as link text
  ([W3C 2.4.4](https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html),
  [Google cross-references](https://developers.google.com/style/link-text)).
- Prose: active voice, second person ("you"), short sentences/paragraphs,
  parallel list items, expand acronyms, `GLOSSARY.md` terms, front-loaded
  actions and limits ([W3C writing tips](https://www.w3.org/WAI/tips/writing/),
  [Google highlights](https://developers.google.com/style/highlights),
  [Microsoft scannable content](https://learn.microsoft.com/en-us/style-guide/scannable-content/)).
- Code/dates: code font for flags, paths, keys, commands; unambiguous dates (ISO
  in changelog headings); no PDF/UA, WCAG or accessibility over-claims.
- Agents without machine-speak: keep heading grammar, category names, anchors
  and canonical URLs stable; keep `README` -> `docs/README.md` -> `llms.txt` ->
  `CHANGELOG` / `docs/AGENT-INTERFACE.md` discoverable; keep `llms.txt` as H1,
  blockquote summary and concise link index
  ([llms.txt v2.1](https://llmstxt.org/), [AGENTS.md](https://agents.md/)).
  Prose stays for people, not encoded labels.

## Examples and anti-patterns

Good entry shape: a `## [x.y.z] - YYYY-MM-DD` heading; 1-2 sentences on user
impact and compatibility with a docs link; then `### Added` and imperative
bullets such as "- Add opt-in custom PDF paper via `--pdf-paper <width>x<height>`;
needs `--pdf`, not `--pdf-format`; narrow paper may wrap wide matrices."

Anti-patterns: commit-log/PR/session dumps; byte tables, declaration/tarball
counts, hashes or benchmark host pins; vague entries ("various fixes") without
a user-visible change or link; non-category headings (`### Known gaps`), empty
categories, renamed version headings or changed dates; GitHub Releases that
paste the full changelog or internal evidence.

## Human judgment vs automated gate

Automated (`scripts/release-docs.mjs` via `npm run release:housekeeping`; unit
coverage in `test/tooling/release-docs.test.ts`): CHANGELOG header, empty
Unreleased, heading/exact ISO date/SemVer format/order, latest matches
`package.json`, allowed categories/Breaking-first order, non-empty categories,
`**Breaking:**` markers rejected outside `### Breaking`, footer reference
definitions excluded from content-line budgets and release parsing, content-line
budgets (latest non-empty, hard max 40), README line budget, required
links/files and writer-guide references.

Human/reviewer: factual accuracy, user relevance, priority/order, plain
language, migration completeness, over-claims, release-note highlights and
whether README still works as a landing page. Before handoff run
`node scripts/release-docs.mjs`, release-docs unit tests, `npm run check` (or
targeted docs/tooling tests while iterating) and `npm run release:housekeeping`
after `npm run build`; record results in release evidence.

## Sources

- [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/), [Common Changelog](https://common-changelog.org/), [Semantic Versioning 2.0.0](https://semver.org/)
- [GitHub READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes), [releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases), [generated notes](https://docs.github.com/en/repositories/releasing-projects-on-github/automatically-generated-release-notes)
- [npm README](https://docs.npmjs.com/about-package-readme-files), [package.json](https://docs.npmjs.com/cli/v11/configuring-npm/package-json)
- [Google style](https://developers.google.com/style/headings), [Microsoft style](https://learn.microsoft.com/en-us/style-guide/scannable-content/), [W3C WAI](https://www.w3.org/WAI/tips/writing/), [WCAG 2.4.4](https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html)
- [llms.txt](https://llmstxt.org/), [AGENTS.md](https://agents.md/)
