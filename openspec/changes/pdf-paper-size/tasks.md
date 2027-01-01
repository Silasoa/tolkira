# Tasks

Planning contract only until maintainer approval and PIR/DXR review. This
change is first in the canonical six-change 0.11.0 "PDF delivery controls"
order: `pdf-paper-size` → `pdf-footer-text` → `pdf-size-warning` →
`pdf-os-sandbox` → `tagged-pdf` → `email-default-wrap`, never concurrent; all
pin-changing changes are sequential. Shared files have a single writer at a
time (`src/pdf.ts`, `src/cli.ts`, `src/cli/args.ts`, `src/cli/options.ts`,
`src/cli/plan.ts`, `src/cli/execute.ts`, `test/e2e/helpers.ts`,
`test/cli/cli-equivalence.test.ts`, parity fixture/build-parity/display-uri/
report-surfaces pins, `docs/PDF.md`, `docs/AGENT-INTERFACE.md`,
`docs/LIMITATIONS.md`, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md` and the
help/docs surfaces). Each later change must rebase its MODIFIED requirement
blocks, docs/help text and parity pins on already-landed sibling changes before
implementation and before archive, preserving every landed sibling
option/requirement/status and removing stale "custom paper unsupported"/"only
deviations" claims; never archive a delta that drops a landed sibling option.
Workers write only this change's files, never touch sibling change folders or
unrelated tracked files, never commit during planning, and never add model
names, `Co-authored-by`, secrets or generated artifacts. No production code
before task 1.3 approval.

Execution discipline: one vertical slice at a time in a TDD pair (TDD-Red
writes failing acceptance/edge tests from this spec, then the Implementer makes
them green without weakening, skipping or deleting a Red test and adds missing
tests). Every task is a chunk of at most two hours and includes its test or
observable verification. Never edit `openspec/specs/**` or archive this change;
the coordinator handles archive after approval. Measure the pre-change baseline
at implementation start; 0.10.0 values in `design.md` are indicative only.
`test/report/display-uri-hardening-s9.test.ts` is at its 2069/2069 `overLimit`
pin: update in place, line-neutral, and never edit the allowlist.

## 1. Governance, pre-implementation gates and baseline

- [x] 1.1 Coordinator confirms B-030 tracking: B-030 is the local backlog row
  (linked to closed issue #13 as provenance) and no open remote issue exists
  yet. If an issue will be posted, draft it from this change, run one
  independent IR review per `docs/agents/review.md` /
  `docs/agents/issue-tracker.md`, fix blockers, then post with one `area:*`
  (`area:cli-api`), one `priority:*` and `accepted` until 1.3; verify with
  `gh issue view <n> --json number,title,body,labels` (max 1 h).
- [x] 1.2 Coordinator runs PIR and DXR as two blind parallel reviewers over
  `openspec/changes/pdf-paper-size/{proposal.md,design.md,specs/**/spec.md}`
  (`docs/agents/review.md`); resolve blockers in the artifacts and re-review
  until both PASS. Record verdicts, decisions and any accepted deviations in
  `openspec/changes/pdf-paper-size/pir-dxr-evidence.md`; confirm
  `openspec validate pdf-paper-size --strict` exits 0 with zero warnings and
  `git status` shows no production changes (max 2 h).
- [x] 1.3 Coordinator presents D1–D6 (CLI/API shapes, 30–5000 mm/two-decimal
  bounds, parse-time vs value-error taxonomy, conflict semantics,
  orientation/landscape boundary, default/byte/capabilities invariants, docs
  surfaces and pin rules) to the user and records explicit spec approval in
  `openspec/changes/pdf-paper-size/pir-dxr-evidence.md` before any production
  code is written. Verify the approval line exists and no production commit
  predates it (max 1 h).
- [x] 1.4 Record the measured pre-change baseline at implementation start in
  `openspec/changes/pdf-paper-size/baseline-evidence.md`: clean HEAD/branch,
  whether the canonical order held (this change first; no sibling landed
  concurrently), `--help`/bare usage bytes/SHA, `--capabilities` bytes/SHA,
  default A4/Letter `renderPdf` print options and observed MediaBoxes, default
  report HTML/JSON summary/email/CI/PDF/manifest pins, bundle sizes,
  declaration/public hashes (`dist/index.d.ts` and compat expected unchanged),
  parity fixture values, `test/report/display-uri-hardening-s9.test.ts`
  2069/2069 pin, current test counts and installed Playwright/Chromium
  versions. Do not copy 0.10.0 literals as normative; verify `git diff --exit-code
  -- src test scripts package.json package-lock.json` is empty at spec handoff
  (max 2 h).
- [x] 1.5 Record the cross-sibling coordination state in
  `baseline-evidence.md`: canonical six-change order, shared-file single writer,
  that later siblings must rebase MODIFIED requirement blocks/docs/help/parity
  pins on landed changes and preserve every landed option (never archive a
  delta that drops a landed sibling option), and that this change must keep its
  own MODIFIED requirements/docs/pins inclusive rather than closed lists.
  Confirm no pin-changing sibling runs concurrently; if a sibling landed first
  despite the order, rebase this change's MODIFIED blocks/docs/help/parity pins
  on that recorded baseline before implementation and before archive (max 1 h).

## 2. TDD-Red (tests only, no production code)

- [x] 2.1 Add `test/pdf/pdf-paper.test.ts` covering design D1/D2 before
  implementation: `PdfOptions` declaration/source contains
  `paper?: { widthMm: number; heightMm: number }`; valid boundaries
  (`30x30`, `5000x5000`, fractional/integer values), invalid API values (null,
  array, function, missing/own/inherited properties, non-number, `NaN`,
  `Infinity`, zero, negative, below 30, above 5000, >2 decimals) reject naming
  `paper` before `chromium.launch`; conflict with `format` (`'a4'`, `'letter'`
  and invalid) rejects naming both `paper` and `format`; `{ paper: undefined }`,
  `{ format: undefined, paper: valid }`, `{}` and `{ format: 'a4' }` behavior;
  mapping asserts exact print options (`width`/`height` mm strings, no `format`
  key, `printBackground`, `preferCSSPageSize`, `displayHeaderFooter`), header/
  title/pageNumbers/timeout composition, default and Letter options/bytes
  unchanged, engine byte view unchanged and package-root `renderPdf` parity.
  Run `npx vitest run test/pdf/pdf-paper.test.ts` and record RED (max 2 h).
- [x] 2.2 Add `test/cli/pdf-paper-cli.test.ts` covering the CLI contract before
  implementation: plan `pdfPaper` only when passed (`Object.hasOwn` absent
  otherwise) and `pdfFormat` absent; accepts `--pdf-paper 100x150`,
  `--pdf-paper=100x150`, valid boundaries `30x30`, `5000x5000`,
  `100.5x150.25`, `215.9x279.4`, `100.00x150.0`; **parse-time vs value-error
  taxonomy**: missing value (`--pdf-paper` at end), option-followed value
  (`--pdf-paper --pdf ...`, ambiguous), space-form `--pdf-paper -100x150`
  (ambiguous) and bare `--help --pdf-paper` exit 2 from `parseArgs`; assert
  the `planCli` failure message / first `tolkira:` stderr line names
  `--pdf-paper` without syntax/bounds wording (full `runCli` stderr appends
  `USAGE` with the help line, so do not assert whole-stderr absence);
  values reaching `parsePdfPaper` (ordinary space-form values, malformed, zero,
  negative via `--pdf-paper=-100x150`/`--pdf-paper=-1x150`, non-finite,
  out-of-range, precision, `--pdf-paper=`, hostile control/newline row such as
  `100\nx150`) exit 2 naming `--pdf-paper` with the exact syntax/bounds message
  and a one-lined value with no raw control/newline, before reading broken
  input or replacing an existing output; value-bearing `--help --pdf-paper
  nonsense` and `--version --pdf-paper nonsense` exit 0; `--pdf-paper` without
  `--pdf` across no-output/`--out`/`--json`/`--email`/`--ci github`/`--ci
  markdown --ci-out`/`--manifest`/`--index` exits 2 naming `--pdf-paper` and
  `--pdf`, writes nothing, does not satisfy the output rule; conflict with
  `--pdf-format a4|letter` (both raw values present, including invalid values)
  exits 2 naming both and `cannot be combined`, before value parsing or
  reads/writes, no precedence; composition with `--out`, `--email`, `--json`,
  `--ci`/`--ci-out`, `--manifest`, `--index`, `--locale`, `--static`, `--title`,
  `--pdf-header`, `--pdf-page-numbers`, `--pdf-timeout` passes
  `{ paper: { widthMm, heightMm } }` plus other options, including a
  paper-only option set (`writePdf` undefined-options guard includes
  `paper !== undefined`; `src/cli/execute.ts:210-218`), and keeps non-PDF
  output/manifest/stdout bytes equal to the same run without paper (no paper
  field in manifest); default call options `undefined` and default
  report/summary bytes equal the measured baseline; help line is immediately
  after the `--pdf-format` line; `--capabilities --pdf-paper 100x150` exit 2 and
  capabilities bytes/SHA equal to the measured baseline and free of
  `paper`/`pdfPaper`. Run `npx vitest run test/cli/pdf-paper-cli.test.ts` and
  record RED (max 2 h).
- [x] 2.3 Add focused Chromium PDF e2e coverage in
  `test/e2e/pdf-paper.spec.ts` (or extend `test/e2e/pdf.spec.ts` only if it
  stays within its 600-line soft budget; add optional `paper?: string` to
  `writePdf` in `test/e2e/helpers.ts` and use existing `readPdf`): keep existing
  A4 default and Letter MediaBox/inset assertions green; assert custom
  `100x150` MediaBox ≈283.46 × 425.20 pt (±2 pt), fractional `100.5x150.25`
  ≈284.88 × 425.91 pt (±2 pt), `215.9x279.4` ≈612 × 792 pt (±2 pt) if kept
  concise, orientation `150x100` width > height, 12 mm insets ±2 pt, embedded
  screenshots/archive text, no `about:blank`/URL/temp path/browser footer,
  CLI/API page-count/MediaBox parity and `--pdf-header --pdf-page-numbers`
  composition; add non-engine CLI exit-2/no-file assertions for invalid and
  conflicting `--pdf-paper` inputs, including a parse-time missing/ambiguous
  value case. Chromium-only PDF tests must skip non-Chromium projects with the
  existing message; timeout 120–180 s. Record the UXR decision in test/evidence
  comments or `red-run.md` (narrow custom paper is a print/delivery limit; e2e
  checks 100x150 archive text/screenshots, not mobile readability). Run the
  focused Chromium spec and record RED (max 2 h).
- [x] 2.4 Add `test/docs/pdf-paper-docs.test.ts` before implementation: `--help`
  line tokens/placement **immediately after the `--pdf-format` line**
  (`--pdf-paper`, `<width>x<height>`, millimetres, 30–5000, two decimals,
  100x150, `--pdf`, `--pdf-format` exclusion); `docs/PDF.md` and
  `docs/AGENT-INTERFACE.md` document CLI/API paper contract, mapping,
  orientation/landscape boundary, narrow-paper matrix limitation,
  `preferCSSPageSize` semantics, validation, parse-time/value-error taxonomy and
  conflict; `docs/AGENT-INTERFACE.md` PDF option table (~line 1133) names
  `--pdf-paper` and `renderPdf(html, { timeoutMs, format, paper, header,
  pageNumbers, title })`; complete current-state surfaces have the required
  updates: `README.md`, `llms.txt`, `docs/README.md`, `docs/AGENT-SNIPPET.md`,
  `docs/PDF.md`, `docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`,
  `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/COMPATIBILITY.md`,
  `DESIGN.md`, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md` (host-row record
  added during validation), `docs/I18N.md` (reviewed; no PDF catalog keys),
  `docs/adr/0007-optional-pdf-engine.md` and `GLOSSARY.md` (reviewed); current
  "custom paper not exposed"/"no custom paper" claims removed from current docs
  (leave historical `docs/CHANGELOG.md` sections and `docs/research/**` alone);
  `docs/PDF.md` and `docs/AGENT-INTERFACE.md` keep `custom paper` and
  `landscape` wording plus a Chromium-only statement matching the S17
  `/Chromium[- ]only/i` guard (existing `Chromium only` is valid; use
  hyphenated `Chromium-only` when editing that line; never weaken the guard);
  `--capabilities` stays
  byte-identical to the measured baseline, free of `pdf-paper`/`pdfPaper` and
  rejects `--capabilities --pdf-paper 100x150`. Keep existing S17/S18 doc guards
  green without weakening. Run the new and existing docs tests and record RED
  (max 2 h).
- [x] 2.5 Confirm the new tests fail for the intended missing behavior (not
  setup/type errors): record commands, failing/passing counts and any corrected
  test defects in `openspec/changes/pdf-paper-size/red-run.md`; verify no
  production or existing test assertion was weakened or deleted. Keep edits
  inside `overLimit`-pinned files line-neutral; specifically
  `test/report/display-uri-hardening-s9.test.ts` stays at 2069 lines or fewer
  (max 1 h).

## 3. Implement the vertical slice (TDD-GREEN)

- [x] 3.1 Implement `PdfOptions.paper` and validation/mapping in `src/pdf.ts`
  per design D1/D2: conflict check before value validation
  (`Invalid paper: cannot combine with format; use one.`), object/own-property/
  finite/range/two-decimal validation
  (`Invalid paper: use widthMm and heightMm as numbers from 30 to 5000 mm with up to 2 decimals.`),
  `width`/`height` mm strings with no `format` key, unchanged
  `printBackground`/`preferCSSPageSize`/`displayHeaderFooter`/header/footer
  templates/timeouts/default A4/Letter paths and byte view; update JSDoc
  without changing public export names. Verify `npx vitest run
  test/pdf/pdf-paper.test.ts test/pdf/pdf.test.ts
  test/pdf/pdf-format-s17.test.ts test/pdf/pdf-header-s18.test.ts` is green
  (max 2 h).
- [x] 3.2 Implement CLI plumbing per design D1: `--pdf-paper` string option and
  `parsePdfPaper` in `src/cli/args.ts` (strict regex, 30–5000 bounds,
  `oneLine` error message); in `src/cli/options.ts` keep parse-time failures in
  `parseArgs` (missing value at end, option-followed/space-form ambiguous
  values such as `--pdf-paper --pdf ...` and `--pdf-paper -100x150`, and bare
  `--help --pdf-paper`; only the plan message/first error line lacks
  syntax/bounds wording because full `runCli` stderr appends `USAGE`
  containing the help line) distinct from `parsePdfPaper` value errors with
  exact syntax/bounds wording; add `--pdf-paper requires --pdf`; conflict check when
  both raw option values are present
  (`parsed.values['pdf-paper'] !== undefined &&
  parsed.values['pdf-format'] !== undefined`) before value parsing; add
  `pdfPaper` on `CliOptions` and `CliPlan` only when set; copy in
  `src/cli/plan.ts`; in `src/cli/execute.ts` `writePdf` adds `paper` to its
  options and its undefined-options guard includes `paper !== undefined`
  (`src/cli/execute.ts:210-218`) while keeping the no-option `undefined` call
  and all other options; add the help line in `src/cli.ts` **immediately after
  the `--pdf-format` line**. Preserve value-bearing help/version precedence and
  do not edit `src/cli/capabilities.ts` or report/email/JSON/CI/manifest paths.
  Verify `npx vitest run test/cli/pdf-paper-cli.test.ts
  test/cli/cli-pdf.test.ts test/cli/pdf-format-cli-s17.test.ts
  test/cli/pdf-header-cli-s18.test.ts test/cli/cli-plan.test.ts
  test/cli/cli-plan-options.test.ts` is green (max 2 h).
- [x] 3.3 Keep `--capabilities` byte-identical per design D3: confirm
  `src/cli/capabilities.ts` is untouched, add only additive `--pdf-paper`
  rejection/help/absence assertions in `test/cli/capabilities.test.ts` if
  needed, and verify `test/cli/capabilities.test.ts`,
  `test/cli/cli-attachment-roots.test.ts`,
  `test/cli/pdf-format-cli-s17.test.ts`, `test/cli/pdf-header-cli-s18.test.ts`,
  `test/docs/pdf-format-docs-s17.test.ts` and
  `test/docs/pdf-header-docs-s18.test.ts` keep their capability bytes/SHA equal
  to the measured pre-change baseline (do not re-pin them) (max 1 h).
- [x] 3.4 Run focused Chromium e2e PDF tests from 2.3 green, then the focused
  unit/CLI/docs PDF suite; confirm no non-target report/email/JSON/CI/default
  PDF pin changed relative to the measured baseline (fix or record any
  intentional pin only after inspection). Confirm `dist/index.d.ts` assumption
  in source/declaration reasoning: `PdfOptions` lives in `src/pdf.ts` and
  `src/index.ts` only re-exports the type. Commit the slice locally after
  `npm run hygiene` with a conventional message referencing the change/B-030,
  no push, no `Co-authored-by` (max 2 h).

## 4. Documentation, tooling and intentional pin updates

- [x] 4.1 Update current-state docs per design D5: `docs/PDF.md` (paper
  examples, mapping, bounds/precision, conflict, requires-`--pdf`, parse-time
  vs value-error wording, orientation/landscape boundary, narrow-paper matrix
  limit, `preferCSSPageSize` semantics, API table/`PdfOptions` paragraph,
  Limits/B-030 resolved; keep `custom paper` and `landscape` wording plus a
  Chromium-only statement matching the S17 `/Chromium[- ]only/i` guard
  (hyphenated when touching that line)); `docs/AGENT-INTERFACE.md` (CLI bullets/examples, API
  `PdfOptions.paper`, PDF option table ~line 1133 and
  `renderPdf(html, { timeoutMs, format, paper, header, pageNumbers, title })`,
  modifier list, replace "no custom paper" scope summary, keep capabilities JSON
  example equal to live, existing S17/S18 wording, custom paper/landscape and a
  Chromium-only statement matching the S17 /Chromium[- ]only/i guard);
  `docs/LIMITATIONS.md` Print and PDF row; `docs/PRODUCT.md` PDF export/Deferred
  later; `docs/ARCHITECTURE.md` `src/pdf`/CLI synopsis/contract/`renderPdf`
  option list; `docs/COMPATIBILITY.md`, `docs/AGENT-SNIPPET.md`, `DESIGN.md`,
  `README.md`, `docs/README.md`, `llms.txt`; `docs/BACKLOG.md` B-030
  resolution/PDF slice history and landscape-unscheduled note;
  `docs/adr/0007-optional-pdf-engine.md` later-slice/current-state update
  preserving historical slice-1 text; review/update `docs/I18N.md` (no PDF
  catalog keys) and `GLOSSARY.md` if needed; `docs/CHANGELOG.md` `[Unreleased]`
  entry only if the coordinator requests it (leave historical sections and
  `docs/research/**` alone). Run `npx vitest run
  test/docs/pdf-paper-docs.test.ts test/docs/pdf-format-docs-s17.test.ts
  test/docs/pdf-header-docs-s18.test.ts test/docs/agent-interface-docs.test.ts`
  and the full `test/docs` suite green; never weaken unrelated doc guards
  (max 2 h).
- [x] 4.2 Re-pin intentional help bytes after 3.2/4.1: re-pin only `--help` and
  bare usage in `test/cli/cli-equivalence.test.ts` to the measured new
  bytes/SHA-256; keep `--version` and `--capabilities` rows equal to the
  measured baseline. Verify `--pdf-paper` remains immediately after the
  `--pdf-format` line, value-bearing help/version precedence still exits 0 and
  bare `--help --pdf-paper` exits 2. Keep the capabilities docs example and all
  capability pins in `test/docs/*`/`test/cli/cli-attachment-roots.test.ts`
  equal to baseline; update any modifier-list doc-guard test only for the
  additive `--pdf-paper` wording. Run those focused tests green (max 1 h).
- [x] 4.3 Re-pin build parity/declarations after `npm run build`: record the
  measured pre-change baseline (public hashes, declaration manifest/counts,
  dist/tarball counts, bundle sizes, report hash, help/capabilities) in
  `baseline-evidence.md`; run
  `npm run parity:update -- "--baseline=pdf-paper custom paper over 0.10.0 release on 0.9.0 baseline 2b57000"`
  via npm (never directly on Windows; keep the `2b57000`/`0.9.0` tokens; if a
  sibling landed despite the canonical order, adapt the descriptive prefix
  while measuring/recording the actual implementation-start tree). Inspect the
  diff: `test/fixtures/build/parity.json` should change only expected
  declarations (`dist/pdf.d.ts`, `dist/cli/{args,options,plan}.d.ts`), manifest
  hash, measured bundle sizes/ceilings and the baseline label;
  `dist/index.d.ts`, `EXPECTED_PUBLIC_HASHES['dist/index.d.ts']`, compat
  declarations, report hash and machine-output pins stay at baseline unless
  actually measured (an unexpected public hash change is diagnosed, not blind
  re-pinned). Update `test/tooling/build-parity.test.ts`
  (`EXPECTED_MANIFEST_SHA256`, `expectedPreChangeBytes`,
  `EXPECTED_REPORT_SHA256` equal to the measured pre-change report hash; leave
  `EXPECTED_PUBLIC_HASHES` at baseline unless measured),
  `test/report/display-uri-hardening-s9.test.ts` **in place and line-neutral**
  (2069/2069 `maxLines`; manifest prefix and four bundle ceiling pins from the
  new fixture; keep public hash, report prefix and `dist/display-path.d.ts`
  prefix at baseline unless measured; never edit the allowlist) and keep
  `test/tooling/report-surfaces.test.ts` at baseline unless measured. Keep the
  +2% ceiling rule; never raise a ceiling manually; record measured bundle
  deltas under the B-088 2% stop rule. Verify `npx vitest run
  test/tooling/build-parity.test.ts
  test/report/display-uri-hardening-s9.test.ts
  test/tooling/report-surfaces.test.ts test/render/render-characterization.test.ts`
  is green (max 2 h).
- [x] 4.4 Verify packaging and dependency surface: run `npm run package:check`;
  `git diff --exit-code package.json package-lock.json
  THIRD-PARTY-NOTICES.md`; confirm measured declaration/dist/tarball counts and
  no new source/dist/tarball entry (unless measured and explained), no new
  dependency, no generated/local artifacts or local paths tracked. Record
  measured numbers in `openspec/changes/pdf-paper-size/evidence.md`
  (max 1 h).

## 5. Gate, DROP-IN validation, reviews, evidence and handover

- [ ] 5.1 Full local gate in the foreground: `npm run hygiene`, `npm run check`,
  `npm run test:e2e` (Chromium, Firefox, WebKit; 320/390/768/1024/1440 px plus
  320 px at 200 % text zoom; Chromium PDF custom cases) and
  `npm run package:check`. Record commands/results, test counts, measured
  bundle sizes/headroom, capabilities bytes/SHA (equal to baseline), help
  bytes/SHA (new), default A4/Letter options/MediaBox/PDF bytes (equal to
  baseline), default report/summary/email/CI/manifest bytes (equal to baseline),
  declaration/parity counts, `dist/index.d.ts`/compat/report-surfaces/public
  hash baseline status, custom MediaBox evidence and the UXR narrow-paper
  decision in `openspec/changes/pdf-paper-size/evidence.md` or
  `gate-evidence.md` (max 2 h).
- [ ] 5.2 PDF DROP-IN validation and parity comparison: because this changes
  the PDF print surface, run the relevant PDF rows in
  `docs/DROP-IN-VALIDATION.md` per the documented protocol (built CLI or packed
  tarball as required; five pinned host inputs or a written approved exception)
  and record host, pin and PASS result in `docs/DROP-IN-VALIDATION.md` and
  evidence without rewriting history: default A4/Letter MediaBox, insets, pages
  and screenshots unchanged; `--pdf-paper 100x150` and a fractional custom
  value produce the expected mm→pt MediaBox (±2 pt), 12 mm insets, screenshots,
  header/page numbers and CLI/API parity; no temp files or committed artifacts.
  Run the CMP parity comparison per `docs/agents/review.md` (official Cucumber
  HTML formatter, MCHR, Allure 3, Playwright/legacy) for the user-facing PDF
  option and record findings; file any durable follow-up per
  `docs/agents/issue-tracker.md` (max 2 h).
- [ ] 5.3 Independent blind review batch on spec + diff (coordinator; parallel
  batch): SCR, CR, DAR and STR, plus triggered SEC (CLI/API validation boundary,
  parse-time vs value-error reflection, `oneLine` safety, Chromium
  `width`/`height` injection, no URL/date/path leak, no network/dependency
  change), PCA (bundle/ceiling delta, O(1) validation, page-volume note) and
  CMP (user-facing PDF option parity). Record UXR as not triggered: no report
  shell/CSS/mobile UI change; narrow custom paper wrap/clip is a documented
  print/delivery limit (UXR decision recorded in design D2; e2e checks 100x150
  archive text/screenshots), and ILA as not triggered (no UI/catalog/localized
  string change). A FAIL spawns a separate fixer worker (not the implementer of
  record); the fixer resolves blockers and the coordinator re-runs `npm run
  hygiene`, `npm run check` and `npm run test:e2e`, then re-reviews until all
  PASS. Every finding is fixed, filed or recorded in `docs/BACKLOG.md` with a
  written reason; record verdicts and fix rounds in
  `openspec/changes/pdf-paper-size/review-evidence.md` (max 2 h).
- [ ] 5.4 Final contract verification and handover: confirm
  `openspec validate pdf-paper-size --strict` exits 0 with zero warnings and
  `openspec validate --specs` reports no new warnings/failures; confirm the
  gate is green, no guard/pin/cap was weakened, default A4/Letter and
  non-PDF output/capabilities bytes equal the measured baseline,
  `dist/index.d.ts` and compat/public/report-surfaces/display-uri public hash
  stayed at baseline (or measured explanation recorded), display-uri test is
  line-neutral at ≤2069 lines, no sibling folders or out-of-scope files were
  touched, and B-030/evidence notes are updated. Confirm the canonical
  six-change order/single-writer rules held; if any sibling change landed in
  the meantime, rebase this change's MODIFIED requirement blocks/docs/help
  parity pins on it before handover/archive, preserving every landed sibling
  option/requirement/status and removing stale claims; never archive a delta
  that drops a landed sibling option. Prepare the PR/approval packet; workers
  never close the issue, archive, tag, stage or publish without explicit user
  approval (max 1 h).

## Workflow follow-up

- Coordinator archives `pdf-paper-size` only after explicit user approval; no
  worker closes the tracking issue, merges or archives.
- The possible 0.11.0 release, version bump, changelog release heading, tag,
  stage/publish and any sibling PDF-delivery changes require explicit
  per-version user approval; this change makes no release decision.
- Landscape as a named option and a paper preset registry remain unscheduled
  non-goals; B-022 custom footer text, B-027 tagged PDF, B-028 size cap and
  B-029 sandbox stay separate sibling changes in the canonical order.
