# Spec Delta

## ADDED Requirements

### Requirement: Verify the opt-in Chromium sandbox for PDF

Unit and CLI tests SHALL cover the sandbox with mocked engines: omitted/`false` keeps `{ headless: true }`; `true` maps once to the sandbox launch with no fallback; invalid types reject before launch; failure and install guidance, CLI write order and no partial output are asserted. Default PDF smoke SHALL stay unchanged. Windows/macOS behavior SHALL be recorded. No dependency SHALL be added.

#### Scenario: Launch mapping without a browser

- **WHEN** the mocked-engine PDF unit and CLI tests run in `npm run check`
- **THEN** `chromiumSandbox` omitted or `false` launches exactly
  `{ headless: true }` with unchanged print options and bytes
- **AND** `chromiumSandbox: true` launches exactly
  `{ headless: true, chromiumSandbox: true }` once and combines with existing
  and landed sibling print/timeout/header/footer/paper options (and later
  landed siblings such as tagged PDF when present) without changing them; the
  CLI-only PDF size warning remains a post-write behavior, not a
  launch/print option
- **AND** a non-boolean `chromiumSandbox` rejects naming the option before
  launch
- **AND** a launch failure with sandbox enabled rejects with the guidance and
  the launch call count is one with no un-sandboxed call; missing
  `playwright-core` fails before launch with install guidance, while a missing
  Chromium browser detected by the single sandboxed launch maps to install
  guidance with no retry or fallback
- **AND** CLI tests cover plan/forwarding (including the execute-time option
  guard for lone `--pdf-sandbox` and every landed sibling option), flag
  validation, help/capabilities stability preserving landed sibling behavior
  and the failure write order with no partial PDF or PDF size warning
- **AND** no browser is launched by the unit/CLI suite

#### Scenario: Default browser gate stays unchanged

- **WHEN** `npm run test:e2e` runs without the sandbox gate enabled
- **THEN** the existing Chromium-only `test/e2e/pdf.spec.ts` default PDF smoke
  passes unchanged on the unsandboxed default path
- **AND** the sandbox e2e smoke is skipped unless explicitly enabled for a
  supported host via `TOLKIRA_PDF_SANDBOX_E2E=1`
- **AND** even when enabled it skips non-Chromium projects
  (`browserName !== 'chromium'`) because the PDF engine is Chromium-only
- **AND** no new CI job or privileged container is required by this change

#### Scenario: Windows and macOS behavior recorded

- **WHEN** the sandbox smoke runs on Windows or macOS (or a host is
  unavailable)
- **THEN** the change evidence records the version/command/result or the
  explicit not-run reason
- **AND** it notes that Windows/macOS use their OS sandbox without the Linux
  root/user-namespace constraint
- **AND** this evidence is supplementary to the Linux proof, never a
  substitute

### Requirement: Prove the opt-in sandbox on Linux and record DROP-IN evidence

Implementation SHALL record a non-root Linux host or container run with the supported Playwright/Chromium engine proving the sandbox is active (not merely requested), and a root or sandbox-restricted negative control SHALL fail clearly per the contract where reproducible. PDF DROP-IN host rows SHALL be run; a written exception is permitted only for a red host with explicit maintainer approval. Evidence SHALL record host pins, commands and results.

#### Scenario: Active non-root Linux sandbox proof

- **WHEN** the gated sandbox smoke/CLI runs on a pinned non-root Linux host or
  container with `playwright-core` `1.66.1` and the Chromium headless shell
  and working Linux sandbox support (for example unprivileged user namespaces,
  or another verified host-supported mechanism, with a container/runtime
  policy that permits it)
- **THEN** `--pdf --pdf-sandbox` and `renderPdf(html, { chromiumSandbox: true
  })` exit/return successfully with a valid PDF and unchanged archive/options,
  and no fallback launch occurs
- **AND** the change evidence in `openspec/changes/pdf-os-sandbox/` records
  the host/container pin, OS/kernel, non-root uid, user-namespace or verified
  mechanism setup, container/seccomp note, Node, `playwright-core` and
  Chromium versions, exact commands and results
- **AND** the evidence proves the sandbox is active (for example the Chromium
  process command line has no `--no-sandbox` and/or renderer isolation/seccomp
  status is recorded), not merely that the option was passed
- **AND** SUID-helper wording stays provisional and is not documented as
  available unless this proof verifies that mechanism; if the proof verifies
  another mechanism, docs describe only verified behavior
- **AND** if the pinned headless shell cannot run sandboxed on an available
  supported Linux host, the change stops and reports a blocker instead of
  falling back, weakening the contract or claiming support

#### Scenario: Root or sandbox-restricted negative control

- **WHEN** `--pdf --pdf-sandbox` runs as root or in a Linux environment whose
  sandbox privileges (user namespaces or verified mechanism) are removed (for
  example a restricted container) where that environment is reproducible
- **THEN** the CLI exits 1, names the PDF path and sandbox/host guidance on
  stderr, keeps an already written report, skips email/history/`--ci-out`/
  index/manifest/stdout and leaves no partial or temporary PDF
- **AND** no silent no-sandbox fallback occurs
- **AND** if no such environment is reproducible in the change, the evidence
  records why and the mocked launch-failure test remains the failure contract
  proof

#### Scenario: DROP-IN host rows

- **WHEN** the required `docs/DROP-IN-VALIDATION.md` host rows are run for
  the PDF launch change, or a written exception is recorded only for a red host
  with explicit maintainer approval per the protocol
- **THEN** the host pins and PASS results are recorded in the change evidence
  and `docs/DROP-IN-VALIDATION.md`
- **AND** default `--pdf` shape/page count/images/insets/text are unchanged
  from the previous baseline, preserving landed sibling defaults (paper,
  footer, header/page numbers) and the CLI-only advisory PDF size warning
  behavior, with optional `--pdf-sandbox` evidence on a supported host
- **AND** no host screenshots, generated artifacts or local paths are
  committed

### Requirement: Keep sandbox-off surfaces unchanged and re-pin only measured surfaces

Relative to the measured baseline after landed `pdf-paper-size`, `pdf-footer-text` and `pdf-size-warning`, sandbox-off output SHALL keep the default surfaces unchanged and preserve landed sibling options/status and the CLI-only PDF size warning. Only measured `dist/pdf.d.ts`, CLI declarations, manifest, help and bundle sizes SHALL be re-pinned in one guarded update. No guard SHALL be weakened; no dependency or new dist/tarball/package entry SHALL be added.

#### Scenario: Unchanged default surfaces

- **WHEN** build outputs and fixtures before and after the change are compared
  on the measured pre-change baseline
- **THEN** report HTML, summary JSON, CI, email, history, manifest, index,
  default PDF options/bytes, client/CSS/catalog/i18n assets and capabilities
  are byte-identical
- **AND** `declarationCount`, `distEntries`, `tarballEntries`, public
  declaration hashes (unless measured/inspected), report hashes, landed sibling
  help/capabilities/`--max-size` rejection behavior, capabilities/`reportWarnMb`
  shared prose and resolved sibling statuses equal the baseline
- **AND** landed sibling options/fields are preserved in declarations (for
  example `paper` and `footer` remain declared in `dist/pdf.d.ts`, and landed
  `pdfPaper`/`pdfFooter` fields remain in the shipped CLI declarations), while
  measured `dist/pdf.d.ts` and CLI declaration hashes
  (`dist/cli/{args,options,plan}.d.ts`) and the declaration manifest are
  re-pinned as allowed below rather than required equal to the file-hash
  baseline
- **AND** the enumerated new test files (`test/pdf/pdf-sandbox.test.ts`,
  `test/cli/pdf-sandbox-cli.test.ts`, `test/docs/pdf-sandbox-docs.test.ts` and
  the gated Chromium sandbox e2e) are permitted and are not dist, tarball or
  package entries
- **AND** `package.json`, `package-lock.json` and `THIRD-PARTY-NOTICES.md` show
  no new or changed dependency
- **AND** only `dist/pdf.d.ts`, the measured CLI declaration hashes,
  declaration manifest, help text and measured `dist/cli.js`/`dist/index.js`
  bundle sizes differ, within the existing bundle rule

#### Scenario: Guarded parity re-pin

- **WHEN** `npm run build` then `npm run parity:update` runs with the
  coordinator-approved 0.11.0 baseline label, keeping required baseline tokens
  (`0.9.0` and `2b57000`) and never invoking the script directly on Windows
- **THEN** the pre-update declaration/public/report hashes and dist/tarball
  counts are recorded and verified after the update, with only the measured
  declaration hashes (`dist/pdf.d.ts` and measured CLI declarations),
  declaration manifest, bundle sizes/ceilings and baseline label changing
- **AND** `test/tooling/build-parity.test.ts` gets the measured manifest,
  public hashes (only if measured changed), `expectedPreChangeBytes` and report
  hash (unchanged unless measured), and
  `test/report/display-uri-hardening-s9.test.ts` keeps its
  report/declaration/public prefixes equal to measured values (manifest prefix
  at `:1929`, bundle ceilings at `:1937–1944`, edited in place/line-neutral and
  still 2,069 lines)
- **AND** the landed `test/pdf/pdf-size-warning-api.test.ts` declaration/option
  guard is updated: `PDF_OPTION_KEYS` gains `chromiumSandbox` (source and built
  declaration key lists), its hardcoded `dist/pdf.d.ts` hash (`cdbf0562…`) and
  declaration-manifest hash (`6c30b2d7…`) pins are replaced with the measured
  post-change values, and its no-size-or-warning guard (option-key exclusion
  and source/declaration regex checks, around `:172–180` and `:211–214`) is
  kept or renamed without weakening; `renderPdf` stays silent and the warning
  stays CLI-only
- **AND** every changed pin names its inspected cause; no pin is dropped,
  skipped or loosened

#### Scenario: Help, docs and capabilities guards

- **WHEN** doc and CLI guard tests run
- **THEN** `test/docs/pdf-sandbox-docs.test.ts` pins the help line and the
  required updates across every canonical current-doc surface (`README.md`,
  `llms.txt`, `docs/README.md`, `docs/AGENT-SNIPPET.md`, `docs/PDF.md`,
  `docs/AGENT-INTERFACE.md` including the `renderPdf` option table,
  `docs/CI.md` PDF flags/write order, `docs/COMPATIBILITY.md` PDF flags/limit
  summary preserving landed sibling paper/footer claims and any later landed
  sibling, `docs/LIMITATIONS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`,
  `DESIGN.md`, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md`,
  `docs/adr/0007-optional-pdf-engine.md`, plus `SECURITY.md`, and the
  `docs/CHANGELOG.md` `[Unreleased]` bullet) for the documented default
  boundary, opt-in sandbox, no-fallback, root/container limits, no unproven
  Linux helper (including SUID) presented as available, Windows/macOS
  behavior and unchanged offline/escaping invariants, noting packaged docs;
  exact new-claim assertions exclude `GLOSSARY.md`, which is
  stale-list/term-checked only (the landed "PDF size warning" term is already
  defined and stays accurate, no new sandbox term is added, no edit required
  unless flagged)
- **AND** those docs preserve landed sibling facts/statuses: `--pdf-paper`/
  `paper` validation/conflict/orientation and narrow 30 mm/6 mm content box,
  `--pdf-footer`/`footer` literal sanitize/cap/escape and literal caller-text
  caveat, 12 mm-inset combined footer row and long/wide/narrow limits, header
  and page numbers, advisory PDF size warning (shared `--max-size`, exact
  line, ordering, rounding example, plain English in every locale including
  `--locale de`, silent API, no cap/streaming), `--capabilities`
  byte-identity/`reportWarnMb` shared prose and resolved B-030/B-022/B-028
  entries
- **AND** the landed "`PdfOptions` is unchanged and adds no size or warning
  option" text in `docs/PDF.md`/`docs/AGENT-INTERFACE.md` is reworded to drop
  `is unchanged`/`unchanged` while retaining "adds no size or warning option",
  silent API and CLI-only warning, keeping
  `test/docs/pdf-size-warning-docs.test.ts` green (its `:263` option guard
  covers `docs/PDF.md`; the AGENT-INTERFACE silent/warning assertions around
  `:290–293` cover that rewording)
- **AND** a stale-list scan over those current-doc surfaces including
  `docs/CI.md`, `docs/COMPATIBILITY.md` and `GLOSSARY.md` finds no open-B-029,
  "not OS-sandboxed", "no opt-in OS sandbox", "custom paper unsupported",
  "no custom paper", "no custom footer" or "only deviations" claims, excluding
  historical `docs/CHANGELOG.md` sections and `docs/research/**`
- **AND** `test/cli/cli-equivalence.test.ts` re-pins both `--help` and bare
  usage to the same measured changed bytes/SHA while `--version` stays
  unchanged and landed sibling help lines/order (`--pdf-paper` after
  `--pdf-format`, `--pdf-footer` after `--pdf-page-numbers`, `--max-size` line)
  stay intact
- **AND** `test/cli/capabilities.test.ts`, `test/docs/pdf-format-docs-s17.test.ts`,
  `test/docs/pdf-header-docs-s18.test.ts`,
  `test/docs/pdf-paper-docs.test.ts`, `test/docs/pdf-footer-docs.test.ts`
  and `test/docs/pdf-size-warning-docs.test.ts` stay green with capabilities
  bytes/SHA equal to the measured baseline and reject
  `--capabilities --pdf-sandbox` while keeping `--capabilities --max-size 5`
  and landed sibling rejections; `test/report/display-uri-hardening-s9.test.ts`
  is updated only for measured manifest/bundle pins, in place/line-neutral and
  still 2,069 lines
- **AND** the default remains documented as unsandboxed
