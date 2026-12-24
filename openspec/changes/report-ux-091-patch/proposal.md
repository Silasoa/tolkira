# Proposal

## Why

0.9.0 shipped S24–S26 (incident panel follows shared filters, collapsible panel,
search-cap/note hygiene, fresh-load deep-link focus, canonical filter URLs and
slowest-panel hiding under shared filters) and left bounded follow-ups in those
exact areas: baseline `?change=` panel visibility, hidden-target deep links
(UI-6), `<div>` incident-row hash focus, tabs roving tabindex, visible-scoped
Expand/Collapse all and the German singular slowest note. At the same time,
dependencies and Dependabot policy fell behind the maintainer's explicit
"keep dependencies current" preference: grouped PR #40 failed only on a
Playwright range guard test (CI job `159075785167`: 4,194 tests passed, 1 failed),
not on `fast-check` 5.0.1, while Playwright 1.66.1 and `fast-xml-parser` 5.12.2
are current stable on npm.

Tracking issue: none exists yet for 0.9.1; meta-issue #38 (0.9.0
`ci-gate-agent-model`) is closed and archived. The coordinator will open one
tracking issue for `report-ux-091-patch` after independent IR review
(`docs/agents/review.md` / `docs/agents/issue-tracker.md`), before implementation.

## What Changes

1. **Baseline `?change=` panel awareness** — In client-scripted non-static
   baseline reports, `#incident` follows the incident scenario row's effective
   visibility under shared filters AND the active baseline change filter
   (`?change=new-failure|fixed|changed`), and the opt-in slowest scenarios panel
   hides whenever either a shared filter or a non-`all` change filter is active.
   Static/no-JS and unfiltered print/PDF behavior and server HTML stay unchanged.
2. **Deep-link conflict reveal and incident row focus (UI-6, client-only)** —
   When a URL hash names a scenario row (`#scenario-*`, including the incident
   `<div>` row) hidden by filter state, the client clears the conflicting filter
   state to reveal, scroll to and focus that target on initial load (after the
   baseline filter applies) and on `hashchange`, updating URL state via
   `replaceState` without loops or losing unrelated parameters. Non-scenario
   targets such as `#incident` are still never forced visible through active
   filters (S24/S25 safety preserved). Hashing the non-`<details>` incident
   scenario `<div>` row focuses `#incident` (`tabindex="-1"`) instead of the
   unfocusable `<div>` or changing server markup.
3. **Tabs roving tabindex and visible-scoped Expand/Collapse all (client-only)** —
   View tabs get roving `tabindex` (`0` on the active tab, `-1` on inactive tabs)
   initialized client-side so server tab markup stays byte-identical, synced
   with click and ArrowLeft/ArrowRight/Home/End navigation. Expand all and
   Collapse all affect only currently visible scenario `<details>` rows (not
   `[hidden]` rows or rows inside hidden groups), keeping `searchNote` counts
   accurate and incident panel toggle state untouched.
4. **German singular slowest note** — `report.slowestNote` gains ICU `one`/`other`
   branches so one shown row no longer reads `Die 1 langsamsten...` (German uses
   `Das 1 langsamste Szenario nach Szenariodauer.` for `one` and
   `Die # langsamsten nach Szenariodauer.` for `other`); English copy and `{count}`
   placeholder parity stay unchanged. Catalogs are regenerated via `npm run assets`.
5. **Dependency currency and Dependabot policy** (separate slice/commit from
   client UX work):
   - `fast-xml-parser` range `^5.12.1` -> `^5.12.2` and lockfile `5.12.2` (upstream
     release notes list only GitHub Actions workflow bumps, zero runtime source
     diff); external runtime tree in CycloneDX SBOM reflects the bumped lockfile
     versions; packed tarball entry list (97 entries) and `THIRD-PARTY-NOTICES.md`
     unchanged.
   - `fast-check` exact devDependency `4.11.1` -> `5.0.1` (latest on npm; explicitly
     supported by `@fast-check/vitest@0.6.2`); fixed seeds, bounded runs and all
     property assertions stay intact.
   - Playwright `playwright` -> `^1.66.1` and `@playwright/test` -> `^1.66.1`
     (lockfile 1.66.1; npm `latest` is 1.66.1), optional `playwright-core` peer
     range widened to `^1.65.0 || ^1.66.0`, missing-engine install guidance updated
     to `playwright-core@^1.66.0`, and the single WebKit 1.66 slow-layout test
     (`falls back above the ANSI byte boundary` in `parity-metadata.spec.ts`) given
     a WebKit-scoped 120 s per-test timeout with a measured-layout comment —
     global timeouts and every test assertion stay unchanged.
   - `.github/dependabot.yml`: remove all `ignore` rules (Playwright
     `>=1.66.0 <2.0.0` removed, none added for `fast-check`), set
     `groups.dev-dependencies.update-types: ['minor', 'patch']` so minor/patch
     dev updates group together and major updates arrive as separate PRs; keep
     7-day cooldown and the `github-actions` entry unchanged.
   - Close stale PR #40 via `gh pr close 40 --comment ...` (coordinator step, only
     after the dependency/Dependabot slice lands on `main`), noting supersession.
   - Record a short dependency-currency policy in `CONTRIBUTING.md` and
     `docs/BACKLOG.md` (prefer current stable versions, prompt Dependabot review,
     minor/patch grouping with separate majors over version ignores; hold a pin
     only with a measured reproduction and concrete lift trigger).
6. **Release preparation for 0.9.1** — `package.json`/lockfile `0.9.1`,
   `src/version.ts` `0.9.1`, `README.md` `Current release` and a `docs/CHANGELOG.md`
   `## [0.9.1]` section, with deliberate re-pinning of affected build, report,
   manifest and version test pins (details in `design.md`). Tagging, staging,
   publishing and archiving require explicit user per-version approval.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `report-rendering`: MODIFIED `Incident panel follows active filters`,
  `Hide the slowest panel under shared filters` and
  `Focus fresh-load deep-link targets after load`; ADDED requirements for
  scenario deep-link filter-conflict reveal on load/hashchange, loop-free
  baseline/shared-client panel coordination within the baseline script byte
  budget, visible-row-scoped Expand/Collapse all, and client-initialized roving
  tab tabindex with unchanged server markup.
- `localisation`: MODIFIED `Localize the new report and email labels` for the
  `report.slowestNote` ICU plural copy and 1-row vs 2-row scenarios.
- `test-infrastructure`: MODIFIED `Property-test input parsers with bounded
  deterministic runs` for exact `fast-check` `5.0.1`; ADDED requirement for
  aligned current dependency ranges/lockfile pins and Dependabot guard tests.
- `release`: REMOVED `Pin and lint the workflow dependencies` and ADDED
  `Keep dependencies current and lint the workflows` (carries over every
  actionlint/zizmor/40-hex/token-scope/cooldown rule verbatim while replacing
  the obsolete Playwright-ignore scenario with the Dependabot no-ignore +
  minor/patch `update-types` group contract, per OpenSpec's rule that MODIFIED
  cannot drop/rename an existing scenario title); ADDED `Reflect runtime patch
  bumps in the CycloneDX SBOM without bundling them`.
- `pdf-export`: MODIFIED `Use an optional Chromium engine` for the widened
  optional `playwright-core` peer range and updated missing-engine install
  guidance.

## Impact

- Client-only browser behavior changes are confined to
  `scripts/baseline-client.ts` (`BASELINE_SCRIPT`, budget 6,000 B, currently
  3,133 B) and `src/render/report-client.ts` (`CLIENT_SCRIPT`, budget 17,500 B,
  currently 16,999 B), bundled by `npm run assets` into `src/render/client-bundle.ts`.
  `REPORT_CSS`, `src/render/scenarios.ts`, `src/render/incident.ts`, server tab
  markup and `renderIncident(..., staticMode=true)` output stay byte-identical;
  static report HTML bytes and golden fixture DOM markup outside embedded client
  script/CSP blocks stay unchanged. CSP `script-src` hashes are computed per
  report from inline script bytes (`src/render/chunks.ts`), so no hardcoded CSP
  hash pins exist; default non-static report hashes, golden HTML snapshots,
  client-script SHA pins and `dist` parity sizes/manifest/report SHA pins do
  change and must be re-pinned intentionally in the same commits.
- Dependencies/lockfile/optional peer: `package.json` and `package-lock.json`
  change `fast-xml-parser` (plus transitive lockfile `fast-xml-builder`,
  `is-unsafe`, `xml-naming`), `fast-check` (plus `pure-rand` compatibility
  metadata if present — dry run showed `pure-rand` 8.4.2 unchanged),
  `playwright`/`@playwright/test`/`playwright-core` and optional peer range
  `^1.65.0 || ^1.66.0`. `fast-xml-parser`, `markdown-it` and `playwright-core`
  remain external in `tsdown` (`neverBundle` from `dependencies`/optional
  peers). The release CycloneDX SBOM (`npm sbom --omit=dev`) changes component
  versions for `fast-xml-parser` 5.12.2 and transitive `fast-xml-builder` 1.3.4,
  `is-unsafe` 2.0.4, `xml-naming` 0.3.1 (16 runtime components total, verified
  via temp-dir dry run); `fast-check` and `playwright-core` are `dev`/`devOptional`
  and excluded. `npm audit` and Dependabot open alerts stay 0.
- Dependency/peer text surface: `src/pdf.ts` `INSTALL_GUIDANCE`, `.github/workflows/ci.yml`
  grep check and `test/package-pdf.test.ts`, `test/cli-pdf.test.ts`,
  `test/build-parity.test.ts`, `test/report-surfaces.test.ts`,
  `test/workflow-config.test.ts` pins, plus `README.md`, `llms.txt`,
  `docs/PDF.md`, `docs/AGENT-INTERFACE.md`, `docs/AGENT-SNIPPET.md`. Frozen
  fixtures (`test/fixtures/playwright/*.json`, `test/attachments.ts` producer
  version samples), historical research/changelog/backlog entries and archived
  specs keep their historical 1.65.0/1.65.1/4.11.1/5.12.1 strings.
- Playwright 1.66.1 and `fast-xml-parser` 5.12.2 require drop-in host validation:
  re-run the JUnit XML row (row 4, Spring PetClinic pin `500158f…`), the PDF
  optional-peer host validation and the relevant `docs/DROP-IN-VALIDATION.md`
  rows, recording host pins and results; full host matrix runs before any
  release tag. Playwright browser binaries update on CI via the existing
  `npx playwright install --with-deps` step.
- Review set: SCR, CR, DAR, STR, UXR (report shell/client/tabs/keyboard), ILA
  (German catalog, `docs/I18N.md`), SEC (dependency changes — mandatory per
  `docs/agents/review.md` — and inline script/CSP safety), PCA (byte budgets),
  CMP (user-facing report parity preservation check). Pre-implementation PIR +
  DXR must pass before any code; TDD-Red/Implementer pair per slice. User-facing
  spec approval is required before production code.

## Out of Scope (Non-goals)

- Combined `src/`/`test/` structure cleanup, folder moves, test-helper splits
  and `AGENTS.md` size/governance ratchet (deferred to the following structure
  release, B-057).
- Incident panel noise / open-attachment overload / triage dedup / 70 px
  repetition redesign; slowest-row print `break-inside` changes; tag `<select>`
  clipping at 320 px/200% (B-070, D10); B-068 producer-text redaction; new
  locales or RTL support; new report features; new `client.*` keys.
- Playwright prereleases (`1.67.0-alpha` / `next`), bumping `@fast-check/vitest`
  off `0.6.2`, or long-lived Dependabot version `ignore` rules.
- Closing issues, merging PRs, tagging, staging/publishing npm packages,
  publishing GitHub Releases or archiving the OpenSpec change without explicit
  user per-version approval.
