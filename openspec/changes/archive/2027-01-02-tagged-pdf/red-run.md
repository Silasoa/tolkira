# TDD-Red run — tagged-pdf (B-027, issue #52)

Date: 2027-01-01. Branch `main`, HEAD `1c9cc72`, clean tree before these test
edits. Tasks `2.1`–`2.5` only: tests, this record and the task ticks; no
production code, docs, specs, scripts, package metadata, allowlist or sibling
change was edited (`git diff --exit-code -- src scripts package.json
package-lock.json THIRD-PARTY-NOTICES.md` empty). No commit.

## Files added or changed

Added:

- `test/pdf/pdf-tagged.test.ts` (612 lines) — mocked `playwright-core` API
  contract: `PdfOptions` keys/order (`tagged` after `chromiumSandbox`) and
  best-effort/off-default JSDoc, no size/warning/outline option; omitted and
  explicit `false` exact pre-change print options/launch/bytes/views/call order;
  lone `tagged: true`; composition with landed `paper`/`footer`, header/footer
  templates, 12 mm inset row, `format`, `pageNumbers`, `title`, `timeoutMs`,
  `chromiumSandbox` launch; invalid non-boolean `tagged` types rejected naming
  `tagged` before engine import/launch; combined-invalid precedence after
  `chromiumSandbox`; `page.pdf` rejection with engine error, single browser
  close and no fallback; accepting-but-ignoring engine bytes untouched with no
  size warning; package-root `renderPdf` parity and unknown/outline option not
  forwarded.
- `test/cli/pdf-tagged-cli.test.ts` (938 lines) — mocked `renderPdf` CLI
  contract: `pdfTagged` absent by default and true only with
  `--pdf-tagged --pdf`; source `CliOptions`/`CliPlan`/args declarations with
  landed fields preserved; `=value`/empty forms exit 2 naming `--pdf-tagged`,
  not unknown; missing `--pdf` across no-output/`--out`/`--email`/`--json`/`--ci
  github`/`--ci markdown --ci-out`/`--manifest`/`--index`/`--history`/`--baseline`
  before reads/writes; broken input and existing report/PDF targets untouched;
  empty `--pdf` path error precedence; short help line placement after
  `--pdf-sandbox` and before `--email` with tokens only; help/version
  precedence; `--capabilities` 1,464 B / `fa405b04…` byte identity, no
  enumeration/`modifiers`, `--capabilities --pdf-tagged` rejection and landed
  rejections; absent flag preserves previous options/landed keys; lone and
  composed forwarding of `{ tagged: true }` with landed sibling options (never
  `--pdf-paper` with `--pdf-format`); report/email/JSON/CI/history/manifest/
  index bytes equal to the same run without the flag; larger tagged PDF triggers
  the landed advisory size warning with no new cap/order preserved; tagged
  render failure exits 1 naming the PDF path, keeps the report, skips later
  outputs and leaves no temp PDF.
- `test/docs/pdf-tagged-docs.test.ts` (970 lines) — help/bare-usage short line
  and placement, capabilities pins/rejection/modifiers/`reportWarnMb` shared
  prose, full non-claims in `docs/PDF.md`/`docs/LIMITATIONS.md`/
  `docs/AGENT-INTERFACE.md`, tagged CLI/API contract and option rows/validation/
  failure/limits, canonical current surfaces and packed `llms.txt` PDF index/
  rules sections, stale "tagged PDF is B-027"/"tagged PDF absent" scan excluding
  historical CHANGELOG sections and `docs/research/**`, BACKLOG B-027 resolution
  with historical B-019 preserved, `[Unreleased]` CHANGELOG only, landed
  sibling facts/statuses preserved (paper/narrow, footer/12 mm/literal/200 cap,
  shared `--max-size` warning/plain English/silent API, sandbox/default false/no
  fallback/user namespaces/no SUID helper, resolved B-022/B-028/B-029/B-030).
- `test/e2e/pdf-tagged.spec.ts` (374 lines) — Chromium-only e2e: tagged vs
  untagged from the same fixture with `%PDF`, `/StructTreeRoot`, `/MarkInfo`,
  `/Marked true`, `/StructParents`, `/ParentTree`, `/StructElem`, default
  untagged marker absence, parity of pages/MediaBox/insets/images/whitespace-
  normalized text and unchanged report HTML; CLI/API tagged parity; composition
  with header/page numbers/footer text/Letter and custom paper; gated OS
  sandbox composition reusing `TOLKIRA_PDF_SANDBOX_E2E=1`; offline API tagged
  render with zero network requests and an inline image.

Changed (additive only; no assertion deleted, skipped or loosened):

- `test/pdf/pdf-sandbox.test.ts` (556 lines): appended `tagged` after
  `chromiumSandbox` to `PDF_OPTION_KEYS`; sibling-presence/chromiumSandbox and
  no size/warning-option assertions unchanged.
- `test/pdf/pdf-size-warning-api.test.ts` (218 lines): appended `tagged` after
  `chromiumSandbox` to `PDF_OPTION_KEYS` and updated the guard title additively;
  no size/warning-option guard and hardcoded baseline `dist/pdf.d.ts` /
  declaration-manifest pins left unchanged (not fabricated; measured re-pin is
  task 4.4 after `npm run build`).
- `test/cli/capabilities.test.ts` (433 lines): added `--pdf-tagged` to the
  capabilities rejection option matrix, short-help token assertions, and
  capabilities omission checks; existing schema/key/value assertions unchanged.
- `test/e2e/helpers.ts` (521 lines, below helper hard 600, above soft 400
  advisory): `tagged?: boolean` option and `if (options.tagged)
  args.push('--pdf-tagged')` pass-through only; all landed `paper`/`footer`/
  `sandbox`/other options preserved.

Pinned files unchanged: `test/e2e/pdf-tagged.spec.ts` is new; `test/e2e/helpers.ts`
521 lines; `test/report/display-uri-hardening-s9.test.ts` 2,069 lines;
`test/cli/cli-execute.test.ts` 1,503 lines; `test/cli/cli-equivalence.test.ts`
untouched (help/bare-usage pins stay baseline for task 4.3);
`scripts/size-ratchet-allowlist.json` untouched.

## Commands and results

### Focused new RED tests

`npx vitest run test/pdf/pdf-tagged.test.ts`

- **1 file failed; 8 failed | 2 passed (10 tests).**
- Passing baseline guards: omitted/explicit `false` print options/launch/bytes/
  views/call order unchanged; combined-invalid precedence passes at baseline
  because landed option validation already runs first and protects the pinned
  `tagged` order once added.
- Failing is missing behavior: `PdfOptions` has 8 keys without `tagged` and no
  tagged JSDoc; `tagged: true` is ignored so print options lack `tagged` and
  launch/composition comparisons fail; invalid `tagged` values return PDF bytes
  instead of rejecting `Invalid tagged: use true or false.` before engine
  import/launch; `page.pdf` rejection with `tagged: true` still fails on print
  options; accepting-but-ignoring engine test returns the default bytes instead
  of the tagged-requested mocked bytes and does not forward `tagged`; package-
  root parity does not reject invalid `tagged`.

`npx vitest run test/pdf/pdf-sandbox.test.ts test/pdf/pdf-size-warning-api.test.ts`

- **2 files failed; 3 failed | 10 passed (13 tests).**
- Expected red notes: both updated exact-key guards expect `tagged` after
  `chromiumSandbox`, so source `src/pdf.ts` and built `dist/pdf.d.ts` key lists
  fail on the unmodified baseline (8 keys vs 9). Its hardcoded baseline
  `dist/pdf.d.ts` / declaration-manifest hash assertions still pass against the
  old build; measured hash pins and built key list are intentionally deferred to
  task 4.4 after `npm run build` (do not fabricate hashes). The remaining 10
  landed sandbox/size-warning guards pass unchanged.

`npx vitest run test/cli/pdf-tagged-cli.test.ts`

- **1 file failed; 11 failed | 1 passed (12 tests).**
- Passing baseline guard: absent flag forwards no `tagged` key and preserves
  previous options/landed sibling keys.
- Failing is missing behavior: `--pdf-tagged` is rejected as an unknown option
  or absent from plan/source declarations/help, so plan field, value forms,
  missing `--pdf` across surfaces, empty `--pdf` ordering, help placement,
  capabilities-alone rejection, lone/composed forwarding, byte identity of
  non-PDF outputs, size-warning boundary/order and tagged render-failure write
  order all fail; `--capabilities` itself stays at the measured 1,464 B /
  `fa405b04…` baseline.

`npx vitest run test/docs/pdf-tagged-docs.test.ts`

- **1 file failed; 6 failed | 0 passed (6 tests).**
- Failing is missing content/behavior: help lacks the short `--pdf-tagged` line;
  `--capabilities --pdf-tagged` returns unknown option instead of the
  capabilities-alone message; primary docs lack the tagged scope/non-claims,
  option rows, API/CLI validation, failure and limits; canonical surfaces and
  packed `llms.txt` lack `--pdf-tagged`/tagged facts; stale absence/B-027
  claims remain in PDF.md, LIMITATIONS.md, AGENT-INTERFACE.md, PRODUCT.md,
  ADR 0007 and BACKLOG (open row/PDF-slice/B-019 paragraph); BACKLOG B-027 row
  and PDF-slice paragraph do not resolve B-027; `[Unreleased]` lacks the
  tagged-pdf entry.

`npx vitest run test/docs/pdf-tagged-docs.test.ts test/cli/capabilities.test.ts test/docs/pdf-format-docs-s17.test.ts test/docs/pdf-header-docs-s18.test.ts test/docs/agent-interface-docs.test.ts`

- **2 failed files | 3 passed (5 files); 8 failed | 16 passed (24 tests).**
- `test/cli/capabilities.test.ts`: 2 failed (new tagged short-help and option
  rejection assertions find unknown option) | 5 passed.
- `test/docs/pdf-tagged-docs.test.ts`: 6 failed.
- Existing S17/S18/agent-interface docs guards: 3 files passed (11 tests), no
  unrelated guard weakened or dropped.

### Existing sibling/landed regression suite (green)

`npx vitest run test/pdf/pdf.test.ts test/pdf/pdf-format-s17.test.ts test/pdf/pdf-header-s18.test.ts test/pdf/pdf-paper.test.ts test/pdf/pdf-footer.test.ts test/cli/cli-pdf.test.ts test/cli/pdf-format-cli-s17.test.ts test/cli/pdf-header-cli-s18.test.ts test/cli/pdf-paper-cli.test.ts test/cli/pdf-footer-cli.test.ts test/cli/pdf-size-warning.test.ts test/cli/pdf-size-warning-order.test.ts test/cli/pdf-sandbox-cli.test.ts test/cli/cli-execute.test.ts test/cli/cli-options-execute.test.ts test/cli/cli-equivalence.test.ts test/cli/cli-attachment-roots.test.ts test/docs/pdf-paper-docs.test.ts test/docs/pdf-footer-docs.test.ts test/docs/pdf-size-warning-docs.test.ts test/docs/pdf-sandbox-docs.test.ts test/docs/pdf-format-docs-s17.test.ts test/docs/pdf-header-docs-s18.test.ts test/docs/agent-interface-docs.test.ts test/tooling/package-pdf.test.ts`

- **25 files passed; 304 passed | 1 skipped (305 tests).** No landed sibling
  default/option/help/capabilities factor regressed and the pinned files still
  run.

### Chromium-only tagged e2e (RED, browser available on this host)

`npx playwright test test/e2e/pdf-tagged.spec.ts --project=chromium --reporter=line`

- **4 failed | 1 skipped (5 tests):**
  - Three CLI tests fail in `writePdf` because the unimplemented CLI exits 2
    with `Unknown option '--pdf-tagged'` instead of 0.
  - API offline tagged test renders untagged output (tagged ignored) and fails
    `offline tagged /structTreeRoot` (expected `> 0`, received `0`).
  - OS-sandbox composition test skipped unless `TOLKIRA_PDF_SANDBOX_E2E=1`
    (existing gated-host convention); all tests use the existing
    `browserName !== 'chromium'` skip message `the PDF engine is Chromium`.
- Generated `test-results/` artifacts were removed; no browser artifacts or
  PDFs are committed.

### Static checks on the Red tree

- `npx tsc --noEmit` — exit 0 (no type/setup errors after the corrections
  below).
- `npx oxfmt --check` on the eight added/changed test files — pass.
- No browser is launched by the unit/CLI/docs suites (mocked
  `playwright-core`/mocked `renderPdf`).

## Failure reasons per new file (summary)

- `test/pdf/pdf-tagged.test.ts`: missing `PdfOptions.tagged`, missing print
  option forwarding/validation/no-fallback behavior and marker-agnostic byte
  pass-through; two baseline guards pass.
- `test/cli/pdf-tagged-cli.test.ts`: missing CLI arg/option/plan/execute/help/
  failure plumbing; absent-flag guard passes.
- `test/docs/pdf-tagged-docs.test.ts`: missing help/docs/capability rejection
  and stale B-027/absence claims; all six tests red.
- `test/e2e/pdf-tagged.spec.ts`: CLI unknown option and missing tagged PDF
  structure markers; sandbox test gated and skipped.

## Corrected test defects

1. `test/cli/pdf-tagged-cli.test.ts`: initial `missing()` helper had inverted
   `stat` polarity (returned true when a file existed); corrected to resolve
   `false` / reject `true`. Also removed an accidental self-comparison entry in
   the source-field loop (`pdfFormat` ternary) and used `'pdfHeader'`.
2. `test/pdf/pdf-tagged.test.ts`: direct object literals containing `tagged`
   passed to `renderPdf` caused TS2353 against the pre-change `PdfOptions`;
   switched those calls to a local `type TaggedPdfOptions = PdfOptions & {
   tagged?: boolean }` variable that is assignable to `PdfOptions`, so
   `tsc --noEmit` passes on the Red tree and failures are runtime assertions.
3. `test/e2e/pdf-tagged.spec.ts`: removed an unused `node:path` import; kept
   marker helpers local to the spec and extended `test/e2e/helpers.ts` by only
   the two-line `tagged?: boolean` pass-through.
4. `test/docs/pdf-tagged-docs.test.ts`: removed an unused `MANUAL_VALIDATION`
   constant, broadened runtime-detection matching to `accepting-but-ignoring`
   wording, removed an over-broad stale-claim regex that could reject legitimate
   unsupported-version wording, widened canonical-doc context windows, and
   aligned canonical-surface assertions with the spec (full non-claims only in
   primary docs, short help and packed `llms.txt`; canonical surfaces require
   `--pdf-tagged`, best-effort/Chromium facts and preserved sibling flags).

## Preservation and scope verification

- No production code (`src/**`, `scripts/**`, `package.json`,
  `package-lock.json`, `THIRD-PARTY-NOTICES.md`), docs, `openspec/specs/**`,
  sibling change folder or allowlist edited; no dependency added.
- No existing test assertion was deleted, skipped or loosened; the two landed
  declaration guards only gained the additive `tagged` key after
  `chromiumSandbox`; capabilities gained additive help/rejection/omission
  assertions; helper gained only the `tagged?: boolean` pass-through.
- Line counts at Red time: new tests 612 (unit), 938 (CLI), 970 (docs), 374
  (e2e); changed `test/pdf/pdf-sandbox.test.ts` 556,
  `test/pdf/pdf-size-warning-api.test.ts` 218, `test/cli/capabilities.test.ts`
  433, `test/e2e/helpers.ts` 521 (<600 hard; above 400 soft advisory). CLI/docs
  new files are above the unit soft 800 advisory and below hard 1,200; unit and
  e2e new files are below soft budgets. `display-uri-hardening-s9.test.ts`
  stays 2,069 lines and `cli-execute.test.ts` stays 1,503 lines; both are
  untouched.
- Implementer note: `test/pdf/pdf-size-warning-api.test.ts`'s built
  `dist/pdf.d.ts` key/hash expectations are expected stale red until task 4.4
  rebuilds and re-pins measured declarations/manifest; `cli-equivalence.test.ts`
  help/bare-usage pins are intentionally untouched for task 4.3. Capabilities
  pins remain at the measured pre-change baseline (`1,464` B / `fa405b04…`).
- Changes left uncommitted in the working tree: four new test files, four
  modified test files, this `red-run.md` and tasks `2.1`–`2.5` ticks.
