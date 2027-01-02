# Tasks

Tasks `1.1`–`4.4` are complete: `1.1` posted tracking issue
[#50](https://github.com/Silasoa/tolkira/issues/50) after IR PASS (verified in
`pir-dxr-evidence.md`); the maintainer approved all six 0.11.0 "PDF delivery
controls" specs on 2027-01-01 (card `spec-approval-011`, "Alle 6 Specs
freigeben (Empfohlen)"), PIR/DXR PASS and the pre-implementation rebase on
landed `pdf-paper-size`/`pdf-footer-text` are recorded in
`pir-dxr-evidence.md`, and the measured implementation-start baseline at HEAD
`615bf8a` is recorded in `evidence.md`. Tasks `2.x` recorded RED before
implementation; `3.x`/`4.x` landed in commits `2179246`/`32fcf1b`/`259f61a`;
focused `executePlan` order tests live in separate
`test/cli/pdf-size-warning-order.test.ts` because `test/cli/cli-execute.test.ts`
is pinned at 1,503 lines; the intentional
`test/docs/featureless-messages-docs-s8.test.ts` guard update (`Last verified`
2026-12-31 → 2027-01-01) is recorded. Task `5.2` is complete (host rows 1–5
PASS, host record `226fcad`). Task `5.1` is complete (full gate evidence in
`evidence.md`, HEAD `e8aeec3`). Tasks `5.3` (blind review batch: all seven
engaged roles PASS after one fixer round) and `5.4` (final contract/rebase/
evidence check) are complete and recorded in `evidence.md`.

Sequence and shared files (canonical for all six 0.11.0 PDF-delivery
siblings): implementation/archive order is `pdf-paper-size` → `pdf-footer-text`
→ `pdf-size-warning` → `pdf-os-sandbox` → `tagged-pdf` → `email-default-wrap`,
never concurrent; all pin-changing changes are sequential. Shared files have a
single writer at a time (`src/pdf.ts`, `src/cli.ts`, `src/cli/args.ts`,
`src/cli/options.ts`, `src/cli/plan.ts`, `src/cli/execute.ts`,
`test/e2e/helpers.ts`, `test/cli/cli-equivalence.test.ts`, parity fixture/
build-parity/display-uri/report-surfaces pins, `docs/PDF.md`,
`docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`, `docs/BACKLOG.md`,
`docs/DROP-IN-VALIDATION.md`, help/docs surfaces). Each later change rebases
its MODIFIED requirement blocks, docs/help text and parity pins on already-
landed sibling changes before implementation and before archive, preserving
every landed sibling option/status; never archive a delta that drops a landed
sibling option. This change is third; its pre-implementation rebase on landed
`pdf-paper-size` and `pdf-footer-text` (their PDF flags, `--help` lines,
`docs/PDF.md`/`AGENT-INTERFACE`/`LIMITATIONS`/`BACKLOG` text and parity
baseline) is complete, and it re-checks them before archive. The pre-change
baseline is the tree measured at implementation start at HEAD `615bf8a`; 0.10.0
literals quoted here are historical only. No version bump, tag, stage or
publish is authorized.

## 1. Governance, pre-implementation gates and contract approval

- [x] 1.1 Coordinator opens one GitHub tracking issue for `pdf-size-warning`
  after one independent IR review (`docs/agents/review.md` /
  `docs/agents/issue-tracker.md`); the body cites B-028, this change path, the
  exact D1/D2 semantics in `design.md`, non-goals (no hard cap/abort/discard,
  no streaming, no API option, no new flag) and verification; apply one
  `area:*` (suggest `area:cli-api` or the PDF area), one `priority:*` and
  `accepted` until 1.3 (no `ready-for-agent` before explicit approval; 1.3
  approval recorded 2027-01-01, so the draft issue proposes `ready-for-agent`).
  Posted 2027-01-01 as [#50](https://github.com/Silasoa/tolkira/issues/50) after
  IR PASS, verified with `gh issue view 50 --json number,title,body,labels` and
  no duplicate existing issue; recorded in `pir-dxr-evidence.md`. #13 is closed
  provenance.
- [x] 1.2 Coordinator runs PIR and DXR as two blind parallel reviewers over
  `openspec/changes/pdf-size-warning/{proposal.md,design.md,specs/**/spec.md}`;
  resolve blockers in the artifacts and re-review until both PASS; record
  verdicts and exact decisions in
  `openspec/changes/pdf-size-warning/pir-dxr-evidence.md`. Verify
  `openspec validate pdf-size-warning --strict` exits 0 with zero warnings.
  (PIR and DXR PASS recorded in `pir-dxr-evidence.md`; validation re-run after
  the rebase exits 0 with zero warnings.)
- [x] 1.3 Coordinator presents D1 (shared `--max-size` default 10 MB, strict
  above, rounding example, no separate PDF flag/API option/quiet mode,
  capabilities unchanged, `reportWarnMb` shared prose), D2/D3 (exact PDF
  warning line, stderr-only English in all locales, ordering/suppression,
  API-silence test, help and measured `dist/cli.js` parity re-pins) and D4
  (per-document docs assignments, stale-claim removal, rows 1–5 host checks) to
  the user and records explicit spec approval in `pir-dxr-evidence.md` before
  any production code is touched. Verify the approval line exists and
  `git log` shows no production commit predating it. (Approved 2027-01-01, card
  `spec-approval-011`, "Alle 6 Specs freigeben (Empfohlen)"; no
  `pdf-size-warning` production commit exists at prep HEAD `615bf8a`.)

## 2. Baseline and TDD-Red (tests only, no production code)

- [x] 2.1 Verify the canonical sequence: confirm `pdf-paper-size` and
  `pdf-footer-text` are landed (or record the current tree status and do not
  implement concurrently); record the measured implementation-start baseline
  after those siblings (HEAD, package version, `--help` and bare usage
  bytes/SHA-256 with sibling PDF flags, `--version`, `--capabilities`
  bytes/SHA-256 and `docs/AGENT-INTERFACE.md` JSON block, `docs/PDF.md`/
  `AGENT-INTERFACE`/`LIMITATIONS`/`BACKLOG` sibling text, `dist/cli.js`/
  `dist/index.js`/compat sizes, declaration manifest/public hashes,
  `report.sha256`, default email/CI/report pins, catalog/client bundle hashes)
  in `openspec/changes/pdf-size-warning/evidence.md`. Do not re-pin historical
  0.10.0 literals; measure the current tree. (Landed siblings confirmed; baseline
  recorded at HEAD `615bf8a`; no concurrent implementation.)
- [x] 2.2 Add CLI/API tests before implementation:
  - `test/cli/pdf-size-warning.test.ts` with a mocked `../../src/pdf.js`
    `renderPdf` returning synthetic `Uint8Array` bytes (no browser launch):
    `--max-size 1` boundary with 1,048,575 (below), 1,048,576 (at) and
    1,048,577 (above) bytes — no PDF warning below/at, exactly one PDF size
    warning line above with the exact copy
    `tolkira: warning: PDF is <size> MB, above the <threshold> MB threshold; large screenshots or attachments inflate the PDF and can exceed CI artifact, mail or memory limits. Reduce scope or attachments, or use browser print for a filtered view.\n`,
    actual size one-decimal MiB labelled MB and raw threshold (`PDF is 1.0 MB,
    above the 1 MB threshold; ...`; document that 1,048,577 bytes rounds to
    `1.0 MB` while strict comparison triggered); readable actual-size case
    (2 MiB + 1 byte with `--max-size 1` shows `2.0 MB, above the 1 MB
    threshold`); default threshold case (10,485,760 bytes silent, 11 MiB warns
    `11.0 MB` against `10 MB`); stderr-only (stdout confirmation unchanged),
    exit 0 and written PDF bytes byte-identical to the mock; no discard/
    compression/rewrite. Invariance cases: full run with `--out`, `--pdf`,
    `--email`, `--history`, `--json`, `--ci markdown --ci-out`, `--manifest`,
    `--index` and `--locale de` produces identical report/PDF/email/history/
    CI/index/manifest bytes and JSON/CI stdout to the same run with
    `--max-size` raised to suppress the warning, warning stays English under
    `--locale de`, `--fail-on` triggered still exits 3; PDF-only run gets both
    warnings when both HTML and PDF exceed and only the PDF warning when HTML
    is below; no `--pdf` emits no PDF warning; `renderPdf` rejection and PDF
    write failure exit 1 with no PDF size warning line and no partial PDF;
    invalid `--max-size` still exits 2 before reads/writes and no new PDF size
    flag is accepted. Assert exactly one PDF size warning line when other
    warnings may also be present. Run
    `npx vitest run test/cli/pdf-size-warning.test.ts` and record RED.
  - `test/pdf/pdf-size-warning-api.test.ts` deterministic muted/fake-engine API
    test (reuse the `vi.doMock('playwright-core', …)` fake-engine pattern from
    `test/pdf/pdf.test.ts`; fake `page.pdf()` returns fixed bytes): assert
    `renderPdf(html, options)` returns exactly those bytes, writes nothing to
    stdout or stderr (spy `process.stdout.write`/`process.stderr.write` and
    assert no calls), writes no file, emits no warning; assert `PdfOptions` and
    `src/pdf.ts` add no size or warning option (interface/declaration check and
    existing declaration hashes unchanged); assert the API exposes only the
    existing options and the CLI warning remains CLI-only. This regression
    guard may pass at baseline; record that separately from the RED CLI/docs
    failures. Run `npx vitest run test/pdf/pdf-size-warning-api.test.ts` and
    record result.
- [x] 2.3 Extend `test/cli/cli-execute.test.ts` warning-order coverage (or add
  a focused `executePlan` case there) with a PDF above threshold: assert event
  order early input warning before generate/parse; after report/PDF/email/
  history writes the report HTML size warning (when HTML exceeds), then the
  PDF size warning, then the skipped-attachment warning; before `--ci-out`,
  index, manifest and stdout; assert HTML-below/PDF-above emits only the PDF
  warning and PDF-below emits none. Add later-write-failure cases: email or
  history write failure after the PDF write exits 1 and suppresses the PDF
  warning; `--ci-out`, index or manifest write failure occurs after the
  warning block so the PDF warning has already been emitted, with existing exit
  1/later-output behavior. Keep existing report warning and skipped-attachment
  tests green. Run the focused test and record RED. (Focused `executePlan` cases
  live in separate `test/cli/pdf-size-warning-order.test.ts` because
  `test/cli/cli-execute.test.ts` is pinned at 1,503 lines; RED recorded in
  `red-run.md`.)
- [x] 2.4 Add `test/docs/pdf-size-warning-docs.test.ts` with per-document
  assertions matching D4 (not all facts in every doc): `--help` `--max-size`
  line stays in the Options block, mentions report or PDF and default 10,
  preserves landed sibling PDF flag lines and lists no new PDF size flag;
  `docs/PDF.md` full behavior (shared default, strict above, one-decimal
  MiB-as-MB rounding example 1,048,577 B -> `1.0 MB` above `1 MB`, exact
  warning line/copy, reduction hint, stderr-only plain English in every locale,
  ordering/suppression/later failure timing, unchanged PDF bytes/stdout/exit,
  no cap/abort/discard/compression/streaming, silent `renderPdf` byte return/
  no option, raising `--max-size` silences); `docs/AGENT-INTERFACE.md` contract
  table row, PDF section, `reportWarnMb` shared prose with capabilities JSON
  block byte-identical to `capabilitiesJson()`, Current limits bullet, CLI
  warnings English; `docs/LIMITATIONS.md` Print and PDF row and accurate Early
  input warning; `docs/PRODUCT.md` Size warnings/Deferred; `docs/ARCHITECTURE.md`
  CLI/PDF/test layout; `docs/I18N.md` English MB/no catalog/rounding;
  `README.md`, `llms.txt`, `docs/README.md`, `docs/AGENT-SNIPPET.md`,
  `GLOSSARY.md`, `DESIGN.md`, `docs/adr/0007-optional-pdf-engine.md` summary/
  agent/glossary/design facts; `docs/BACKLOG.md` B-028 resolution and
  `docs/CHANGELOG.md` `[Unreleased]` entry (historical sections excluded).
  Stale-claim scan over current canonical surfaces at HEAD `615bf8a` (exclude
  historical `docs/CHANGELOG.md` sections and `docs/research/**`): `docs/PDF.md`
  lines 290-291/374-375/482-483, `docs/LIMITATIONS.md` line 43,
  `docs/PRODUCT.md` line 305, `README.md` line 319, `GLOSSARY.md` lines 28-30,
  `docs/AGENT-SNIPPET.md` lines 134-151, `llms.txt` lines 35-40/115-132,
  `docs/README.md` line 17, `DESIGN.md` lines 392-424/528-533, ADR 0007 lines
  85-94 (locate by content/tokens after edits). Preserve landed
  `pdf-paper-size`/`pdf-footer-text` wording and facts. Keep existing doc
  guards intact; update only intentionally changed assertions without
  weakening unrelated guards. Run focused docs tests and record RED.
- [x] 2.5 Confirm new tests fail for the intended missing behavior (not
  setup/type errors; API guard may pass), record commands, failing/passing
  counts and any corrected test defects in
  `openspec/changes/pdf-size-warning/red-run.md`, and verify no production/
  test weakening occurred.

## 3. Implement the vertical slice (TDD-GREEN)

- [x] 3.1 Implement the warning in `src/cli/execute.ts` per design D1/D2:
  make `writePdf` return `Promise<number>` with `bytes.byteLength` after the
  atomic write succeeds; capture `pdfBytes` in `executePlan`; in the existing
  post-write warning block, after the report HTML warning and before the
  skipped-attachment warning, emit the exact single PDF size warning line when
  `pdfBytes !== undefined && pdfBytes > plan.maxSizeMb * 1024 * 1024`, using
  `formatMegabytes(pdfBytes)` and `${plan.maxSizeMb}`. Keep the warning block
  after report/PDF/email/history writes and before `--ci-out`/index/manifest/
  stdout so email/history failures suppress the warning and later write
  failures occur after it. Leave `src/pdf.ts`, `src/cli/args.ts`, `options.ts`,
  `plan.ts`, `capabilities.ts`, `warnings.ts`, write order, exit codes and all
  output paths unchanged. Verify `npx vitest run
  test/cli/pdf-size-warning.test.ts test/cli/cli-execute.test.ts
  test/cli/cli-pdf.test.ts test/cli/cli-size-warning.test.ts
  test/cli/pdf-format-cli-s17.test.ts test/cli/pdf-header-cli-s18.test.ts
  test/render/size-diagnostics.test.ts` is green.
- [x] 3.2 Help lines are already rebased on landed `pdf-paper-size` and
  `pdf-footer-text` (`--pdf-format`, `--pdf-paper`, `--pdf-timeout`,
  `--pdf-header`, `--pdf-page-numbers`, `--pdf-footer`); update only the
  `--max-size` usage line in `src/cli.ts` to
  `      --max-size <mb>  Warn when the report or PDF exceeds this size (default 10)`
  in the same Options block with adjacent alignment; preserve every landed
  sibling PDF flag line and add no new flag. Verify relative to the rebased
  pre-change help output (3,922 B / `401aa092…`) only that line differs;
  existing help-line guards stay green and doc test passes. Run
  `npx vitest run test/cli/cli-pdf.test.ts
  test/docs/pdf-size-warning-docs.test.ts` green.
- [x] 3.3 Verify API/declaration/catalog/surface invariance: `src/pdf.ts` and
  `PdfOptions` untouched; run `npx vitest run
  test/pdf/pdf-size-warning-api.test.ts test/pdf/pdf.test.ts
  test/pdf/pdf-header-s18.test.ts test/tooling/package-pdf.test.ts` green;
  `npm run i18n:check` green; no catalog or client bundle diff; existing
  PDF unit/CLI tests and default report/email/CI pins equal the measured
  pre-change baseline; no new dependency. Commit the conventional slice
  referencing B-028/change without `Co-authored-by`.

## 4. Documentation and intentional pin updates

- [x] 4.1 Update docs per design D4 per-document assignments (current surfaces
  only; exclude historical CHANGELOG sections and `docs/research/**`):
  `docs/PDF.md` full behavior/line/rounding example 1,048,577 B -> `1.0 MB`
  above `1 MB`/ordering and email-history suppression/later failure timing/
  limits; `docs/AGENT-INTERFACE.md` PDF export bullet, size-warning contract
  table row `not applicable; the API returns HTML/PDF bytes`, `reportWarnMb`
  prose with capabilities JSON block byte-identical, Current limits PDF bullet,
  CLI warnings English; `docs/LIMITATIONS.md` Print and PDF row + Last verified
  (Early input warning row accurate); `docs/PRODUCT.md` Size warnings and
  Deferred/later; `docs/ARCHITECTURE.md` CLI/PDF/test-layout note; `docs/I18N.md`
  plain English `MB`/rounding/no catalog key; `README.md` limits/PDF section;
  `llms.txt` PDF summary and rule; `docs/README.md` PDF entry;
  `docs/AGENT-SNIPPET.md` PDF paragraph; `GLOSSARY.md` early-warning/post-render
  `--max-size` text and PDF warning term; `DESIGN.md` PDF/CLI bullets;
  `docs/adr/0007-optional-pdf-engine.md` advisory slice note; `docs/BACKLOG.md`
  B-028 row/Resolved/PDF slice paragraph; `docs/CHANGELOG.md` `[Unreleased]`
  bullet. Remove stale claims listed in task 2.4 while preserving landed
  `pdf-paper-size`/`pdf-footer-text` options, wording and resolved B-030/B-022
  entries. Verify focused docs tests and existing doc guards green.
- [x] 4.2 Re-pin `--help` and bare usage bytes/SHA-256 in
  `test/cli/cli-equivalence.test.ts` to the measured new values after the
  rebase on landed sibling help lines; verify only the `--max-size` line
  differs from the rebased baseline and no landed sibling PDF flag/help line
  was dropped. Keep `--version`, `--capabilities` (bytes/SHA and schema), the
  `docs/AGENT-INTERFACE.md` capabilities JSON block, `test/cli/
  cli-attachment-roots.test.ts` capability pins, `test/docs/
  pdf-format-docs-s17.test.ts` and `test/docs/pdf-header-docs-s18.test.ts`
  capability pins equal to the measured pre-change baseline. Verify
  `npx vitest run test/cli/cli-equivalence.test.ts test/cli/capabilities.test.ts
  test/docs/agent-interface-docs.test.ts test/docs/pdf-format-docs-s17.test.ts
  test/docs/pdf-header-docs-s18.test.ts test/docs/pdf-size-warning-docs.test.ts`
  green.
- [x] 4.3 Build and re-pin build parity on the already-landed sibling baseline:
  run `npm run build`, record measured bundle sizes, then run
  `npm run parity:update -- "--baseline=pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`
  through npm (keep the `2b57000` and `0.9.0` tokens asserted by
  `test/tooling/build-parity.test.ts` and the landed sibling-label convention;
  never invoke the script directly on Windows). Inspect `test/fixtures/build/parity.json` diff relative to the
  implementation-start baseline: expect only `dist/cli.js` bundle
  `preChangeBytes`/`ceilingBytes` changes; declaration count/hashes, manifest
  hash, public hashes, report sha, compat and index bundles stay equal to that
  baseline (standard +2% ceiling `floor(preChangeBytes * 1.02)`; never raise a
  ceiling manually). Update `expectedPreChangeBytes['dist/cli.js']` in
  `test/tooling/build-parity.test.ts` and the four bundle ceiling pins in
  `test/report/display-uri-hardening-s9.test.ts` only where measured changed;
  keep declaration prefix, report prefix and public/display-path hashes equal
  to the baseline. Update any recorded bundle sizes in `DESIGN.md`/
  `docs/ARCHITECTURE.md` to measured values. Verify no landed sibling option/
  pin was dropped; verify main `pdf-export` `Generate an opt-in PDF` still
  lists every landed PDF flag. Run `npx vitest run
  test/tooling/build-parity.test.ts test/report/display-uri-hardening-s9.test.ts
  test/tooling/report-surfaces.test.ts test/render/render-characterization.test.ts`
  green.
- [x] 4.4 Verify packaging/dependency surface unchanged: `npm run package:check`;
  `git diff --exit-code package.json package-lock.json THIRD-PARTY-NOTICES.md`;
  confirm no new source file, declaration, dist entry or tarball entry, no
  catalog/client bundle diff, no generated/local artifacts tracked. Record
  measured numbers, help bytes/SHA and bundle headroom in
  `openspec/changes/pdf-size-warning/evidence.md`.

## 5. Gate, host validation, reviews and evidence

- [x] 5.1 Run the full gate in the foreground: `npm run hygiene`, `npm run
  check`, `npm run test:e2e` (Chromium, Firefox and WebKit at 320/390/768/1024/
  1440 px plus 320 px at 200% text zoom; existing Chromium-only PDF specs skip
  on Firefox/WebKit as before). All must be green; record test counts, measured
  bundle sizes/headroom, help bytes/SHA, capabilities bytes/SHA unchanged
  relative to the measured pre-change baseline, parity declaration counts and
  default report/email/CI hashes equal to the baseline in `evidence.md`.
- [x] 5.2 Run the print/PDF checks on the five required DROP-IN rows 1–5 in
  `docs/DROP-IN-VALIDATION.md` on the built `dist/cli.js` with the optional
  `playwright-core`/Chromium engine pin recorded: row 1 Seed-Test legacy JSON +
  compat shim (story/group), row 2 official Cucumber-js legacy JSON + Messages,
  row 3 Playwright movies-app JSON, row 4 Spring PetClinic Surefire directory,
  row 5 Cucumber-JVM JSON, reusing the pinned host inputs from
  `%TEMP%\tolkira-0.8.0-host-row1`..`row5` (or latest pinned captures). State
  which host suites, Maven and Docker were not re-invoked because producer
  artifacts did not change (re-run if an artifact changed); do not modify host
  repos or commit outputs. Default host PDFs must stay valid with the same
  shape/page count/MediaBox/default print options and byte length versus the
  implementation-start baseline; do NOT assert byte-identical/SHA equality for
  real Chromium output (mocked/fake-engine unit tests may stay byte-equal).
  For the forced warning, run with a tiny `--max-size` (for example `0.001`) on
  a real host PDF: stderr contains the report HTML warning line first and then
  the PDF size warning line in that order — assert the ordered warning lines,
  never a single stderr line (or choose a threshold between the HTML and PDF
  sizes if testing a PDF-only warning). Verify exit 0, valid PDF with unchanged
  shape/byte length/pages/MediaBox versus the default run, machine stdout
  unchanged, capabilities unchanged. Record host/engine pins, findings and
  results in `evidence.md` and append them to `docs/DROP-IN-VALIDATION.md`; or
  record a written approved exception per the documented protocol for a
  narrower set. Run the CMP parity comparison reviewer per
  `docs/agents/review.md`; file any durable follow-up per
  `docs/agents/issue-tracker.md`.
- [x] 5.3 Run the blind review batch on spec + diff: SCR, CR, DAR and STR plus
  triggered SEC (numeric-only stderr warning, no path/HTML/input surface), PCA
  (size comparison and formatting path, no hot-path regression) and CMP
  (user-facing PDF/CLI delivery behavior); record why ILA and UXR are not
  triggered (no catalog/localized change, no report shell or visual change). A
  FAIL spawns a separate fixer worker (not the implementer of record);
  coordinator re-runs `npm run hygiene`, `npm run check` and `npm run test:e2e`,
  then re-reviews until all PASS; record verdicts in `evidence.md`.
- [x] 5.4 Final contract verification: `openspec validate pdf-size-warning
  --strict` exits 0 with zero warnings and `openspec validate --specs` reports
  no new warnings or failures; update the tracking issue and B-028 evidence;
  create one logical conventional commit (or per-slice commits) referencing the
  change/issue with no generated/local artifacts or `Co-authored-by`; confirm
  `git status` clean. Before archive, rebase on any landed sibling changes and
  verify main specs/help/docs preserve every landed sibling option/status; never
  archive a delta that drops a landed sibling option.

## Workflow follow-up

- Coordinator closes the tracking issue and archives `pdf-size-warning` only
  after explicit user approval; workers never close issues, merge, archive,
  tag, stage or publish.
- The next release (possibly 0.11.0) remains unversioned in this change;
  version bump, changelog heading, release host matrix, tag, stage/publish and
  any GitHub release require explicit per-version user approval.
