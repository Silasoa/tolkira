# TDD-Red run — pdf-os-sandbox (B-029, issue #51)

Date: 2027-01-01. Branch `main`, HEAD `1f38c60`, clean tree before these test
edits. Tasks `2.1`–`2.4` only: tests plus this record and task ticks; no
production code, docs, specs, scripts, package metadata, allowlist or sibling
change was edited (`git diff --exit-code -- src scripts package.json
package-lock.json THIRD-PARTY-NOTICES.md` empty). No commit.

## Files added or changed

Added:

- `test/pdf/pdf-sandbox.test.ts` (559 lines) — mocked `playwright-core` API
  contract (declaration, default/false unchanged launch and call order, true
  single sandboxed launch, composition with landed print options, invalid types
  before import/launch, sandbox failure guidance/no fallback, missing engine
  before launch, missing browser install guidance from one sandboxed launch,
  post-launch error/timeout/close behavior, default failure path raw).
- `test/cli/pdf-sandbox-cli.test.ts` (928 lines) — mocked `renderPdf` CLI
  contract (plan field only when enabled, source `CliOptions`/`CliPlan`/args
  declarations, value forms/parse-time errors, missing `--pdf` across all
  surfaces before reads/writes, broken input/existing `--out` untouched, empty
  `--pdf` path precedence, help/bare usage/version precedence, capabilities
  stability and combined-option rejection, absent-key/title-forwarding guard,
  lone and composed forwarding, byte-identical non-PDF outputs, post-write size
  warning success/failure behavior, sandbox-guidance/install-guidance failure
  write order, no partial/temp PDF).
- `test/docs/pdf-sandbox-docs.test.ts` (1,041 lines at Red time; historical) —
  help/capabilities guards, exact new-claim assertions across every canonical
  current-doc surface
  (`README.md`, `llms.txt`, `docs/README.md`, `docs/AGENT-SNIPPET.md`,
  `docs/PDF.md`, `docs/AGENT-INTERFACE.md`, `docs/CI.md`,
  `docs/COMPATIBILITY.md`, `docs/LIMITATIONS.md`, `docs/PRODUCT.md`,
  `docs/ARCHITECTURE.md`, `DESIGN.md`, `docs/BACKLOG.md`,
  `docs/DROP-IN-VALIDATION.md`, `docs/adr/0007-optional-pdf-engine.md`,
  `SECURITY.md`, `docs/CHANGELOG.md` `[Unreleased]`), landed sibling
  preservation (paper/footer/header/page numbers/size warning/capabilities/
  resolved B-022/B-028/B-030), reworded `PdfOptions` sentences, provisional SUID
  check, stale-list scan including `docs/CI.md`, `docs/COMPATIBILITY.md`,
  `docs/I18N.md` and `GLOSSARY.md` (historical CHANGELOG sections and
  `docs/research/**` excluded), `GLOSSARY.md` term-only check, packaged docs
  list and no PDF catalog keys.
- `test/e2e/pdf-sandbox.spec.ts` (145 lines) — Chromium-only gated smoke using
  `writePdf` and `extraArgs: ['--pdf-sandbox']`; positive success smoke gated by
  `TOLKIRA_PDF_SANDBOX_E2E=1`, optional root/unsupported negative control gated
  by `TOLKIRA_PDF_SANDBOX_E2E=negative`, both skipped unless the gate value
  matches and always skipped when `browserName !== 'chromium'`. `test/e2e/helpers.ts`
  and `test/e2e/pdf.spec.ts` were not edited.

Changed (additive guards only; no assertion deleted, skipped or loosened):

- `test/pdf/pdf-size-warning-api.test.ts` (217 lines): added `chromiumSandbox`
  to `PDF_OPTION_KEYS` (appended after `footer`, matching the source/declaration
  order expected by `test/pdf/pdf-sandbox.test.ts`) and renamed the option/source
  guard title; key-equality and no-size-or-warning regex guards kept unchanged;
  hardcoded `dist/pdf.d.ts` (`cdbf0562…`) and declaration-manifest (`6c30b2d7…`)
  pins deliberately left at baseline for the guarded measured re-pin in task 4.3
  (not fabricated).
- `test/tooling/package-pdf.test.ts` (293 lines): added the
  `chromiumSandbox?: boolean` expectation to the existing built-declaration
  guard and renamed its title; paper/footer and public-hash guards unchanged.

Pinned files unchanged: `test/e2e/helpers.ts` 519 lines;
`test/report/display-uri-hardening-s9.test.ts` 2,069 lines;
`test/cli/cli-execute.test.ts` 1,503 lines; `test/cli/cli-equivalence.test.ts`
untouched (help/bare-usage pins stay baseline for task 4.2); `scripts/size-ratchet-allowlist.json` untouched.

## Commands and results

### Focused new RED tests

`npx vitest run test/pdf/pdf-sandbox.test.ts test/cli/pdf-sandbox-cli.test.ts test/docs/pdf-sandbox-docs.test.ts`

- **3 files failed, 27 failed | 4 passed (31 tests).**
- `test/pdf/pdf-sandbox.test.ts`: 10 tests, **7 failed | 3 passed**.
  - Failures are missing behavior: source `PdfOptions` lacks `chromiumSandbox`;
    `renderPdf(html, { chromiumSandbox: true })` launches exactly
    `{ headless: true }` instead of adding `chromiumSandbox: true`; composition
    has the same launch mismatch; invalid `chromiumSandbox` values (null fails
    first) return PDF bytes instead of rejecting naming the option; sandboxed
    launch failure rethrows the raw root error instead of single-line guidance;
    missing Chromium browser launch call lacks `chromiumSandbox: true`; post-launch
    error/timeout cases launch without `chromiumSandbox` (raw error/close
    behavior itself already works).
  - Passing guards for existing behavior: omitted/explicit `false` launch is
    exactly `{ headless: true }` with unchanged print options/bytes/call
    order/close; missing `playwright-core` fails before launch with existing
    install guidance; default no-sandbox launch failure stays raw and unchanged.
- `test/cli/pdf-sandbox-cli.test.ts`: 14 tests, **13 failed | 1 passed**.
  - Failures are missing behavior: `planCli`/`parseArgs` reject `--pdf-sandbox`
    as an unknown option (plan field, value forms, missing `--pdf` across
    surfaces, empty `--pdf` path ordering, forwarding, byte-identity, size
    warning/failure write-order, capabilities rejection and help/version
    precedence); source `CliOptions`/`CliPlan` lack `pdfSandbox?: boolean` and
    `args.ts` lacks the boolean option; help lacks the line; `--capabilities
    --pdf-sandbox` returns unknown-option instead of capabilities-alone.
  - Passing guard for existing behavior: omitted flag forwards no
    `chromiumSandbox` key even with format/header/page numbers/timeout/locale
    and landed paper/footer options, and `--title` alone still creates no
    options.
- `test/docs/pdf-sandbox-docs.test.ts`: 7 tests, **7 failed**.
  - Failures are missing behavior/content: help/bare usage lack `--pdf-sandbox`;
    capabilities rejection is unknown-option; `docs/PDF.md` and
    `docs/AGENT-INTERFACE.md` lack the sandbox contract/table row/validation/
    security/limits text; canonical surfaces lack the flag and still carry
    stale claims; `PdfOptions` sentences still say `is unchanged`; stale-list
    scan flags `not OS-sandboxed`, `B-029 tracks`, `sandbox is B-029`,
    `Revisit the sandbox ... (B-029)`, `(container or VM (B-029))`, `B-027 and
    B-029` and `PdfOptions is unchanged`; product Deferred/later still lists
    B-029; BACKLOG has no resolved B-029/PDF-slice update.

### Landed declaration/parity guard updates (expected RED notes)

`npx vitest run test/pdf/pdf-size-warning-api.test.ts test/tooling/package-pdf.test.ts`

- **2 files failed, 3 failed | 8 passed (11 tests).**
  - `test/pdf/pdf-size-warning-api.test.ts` (2 failed | 1 passed): source and
    built `dist/pdf.d.ts` key lists now expect `chromiumSandbox`; both fail on
    the unmodified source/baseline build. Its hardcoded `dist/pdf.d.ts`
    (`cdbf0562…`) and declaration-manifest (`6c30b2d7…`) assertions still pass
    against the baseline fixture/build and are intentionally not changed here.
    Implementer note: task 3.1 adds the option and keeps `chromiumSandbox`
    after `footer`; its measured hash pins and this test's title/pin update are
    sequenced to task 4.3 after `npm run build` (per design D5/PIR note), so
    this file is expected red between 3.1 and 4.3; do not fabricate hashes.
  - `test/tooling/package-pdf.test.ts` (1 failed | 7 passed): the built
    `dist/pdf.d.ts` guard now expects `chromiumSandbox?: boolean` and fails
    until the build in task 4.3 regenerates `dist/`; the public
    `dist/index.d.ts` hash pin is unchanged and still passes. This is an
    expected stale-build red, not a source failure; it will be green after the
    task 4.3 build and measured parity re-pin.

### Existing focused sibling suite (unchanged assertions, green)

`npx vitest run test/pdf/pdf.test.ts test/pdf/pdf-format-s17.test.ts test/pdf/pdf-header-s18.test.ts test/pdf/pdf-paper.test.ts test/pdf/pdf-footer.test.ts test/cli/cli-pdf.test.ts test/cli/cli-plan-options.test.ts test/cli/cli-options-execute.test.ts test/cli/cli-execute.test.ts test/cli/capabilities.test.ts test/cli/pdf-format-cli-s17.test.ts test/cli/pdf-header-cli-s18.test.ts test/cli/pdf-paper-cli.test.ts test/cli/pdf-footer-cli.test.ts test/cli/pdf-size-warning.test.ts test/cli/pdf-size-warning-order.test.ts test/docs/pdf-format-docs-s17.test.ts test/docs/pdf-header-docs-s18.test.ts test/docs/pdf-paper-docs.test.ts test/docs/pdf-footer-docs.test.ts test/docs/pdf-size-warning-docs.test.ts test/docs/agent-interface-docs.test.ts`

- **22 files passed, 316 passed | 0 failed.** No landed sibling option/help/
  capabilities/size-warning assertion was weakened or dropped; all default
  report/PDF/capabilities pins are untouched.

### Gated Chromium sandbox e2e (RED, browser available on this host)

- `TOLKIRA_PDF_SANDBOX_E2E=1 npx playwright test test/e2e/pdf-sandbox.spec.ts --project=chromium --reporter=line`
  — **1 failed, 1 skipped**: positive smoke fails in `writePdf` because the
  unimplemented CLI exits 2 (`Unknown option '--pdf-sandbox'`) instead of 0;
  negative control skipped.
- `TOLKIRA_PDF_SANDBOX_E2E=negative npx playwright test test/e2e/pdf-sandbox.spec.ts --project=chromium --reporter=line`
  — **1 failed, 1 skipped**: negative control expects exit 1 with sandbox
  guidance but collapses to exit 2 unknown option; positive smoke skipped.
- Default ungated `npx playwright test test/e2e/pdf-sandbox.spec.ts --project=chromium --reporter=line`
  — **2 skipped**.
- `TOLKIRA_PDF_SANDBOX_E2E=1 npx playwright test test/e2e/pdf-sandbox.spec.ts --project=firefox --reporter=line`
  — **2 skipped** (non-Chromium skip holds even when enabled).
- Gate convention recorded for the implementer/coordinator: `1` runs the
  supported-host success smoke, `negative` runs the root/unsupported negative
  control, unset skips both. The positive smoke uses the existing `writePdf`
  helper with `extraArgs: ['--pdf-sandbox']`, so no helper growth was needed.
- Generated `test-results/` artifacts from these local runs were removed; no
  browser artifacts or screenshots are committed.

### Static checks on the Red tree

- `npm run typecheck` — pass (after correcting the test defects below).
- `npx oxfmt --check` on the six edited/added test files — pass.
- No browser was used by the unit/CLI/docs suites (mocked `playwright-core` /
  mocked `renderPdf`).

## Corrected test defects

1. Initial `test/pdf/pdf-sandbox.test.ts` passed `{ chromiumSandbox: true }` /
   `{ ...options, chromiumSandbox: true }` object literals directly to
   `renderPdf`, causing `tsc --noEmit` TS2353 errors because the pre-change
   `PdfOptions` type does not yet declare the option. Added a local
   `type SandboxPdfOptions = PdfOptions & { chromiumSandbox?: boolean }` and
   assertions where needed, so typecheck passes on the Red tree and failures are
   runtime assertions for the missing behavior.
2. Initial `test/docs/pdf-sandbox-docs.test.ts` used the text helper on a
   `string[]` (`pkg.files`), caught by `npm run typecheck`; corrected to a
   per-file `toContain` loop. Removed an initial mistaken assertion that looked
   for a 40-character slice of the warning copy with `<size>` blanked (docs carry
   the `<size>` placeholder; the exact warning-copy regex is kept). Narrowed
   some doc-context requirements to the design D3 claims (container `or`/`/` VM
   variants accepted, provisional SUID checked only where mentioned, Windows/
   macOS pinned in `docs/PDF.md` security rather than every summary surface).
3. No production-type or setup failures remain in the focused RED files; all
   remaining failures assert missing behavior/content.

## Preservation and scope verification

- No production code, docs, scripts, package files, allowlist or sibling change
  folder edited; no dependency or new dist/tarball/package entry added.
- No existing test assertion deleted, skipped or loosened; the two landed guard
  files only gained additive `chromiumSandbox` expectations/title updates.
- Line counts recorded at Red time (historical; later edits may change them):
  `test/pdf/pdf-sandbox.test.ts` 559,
  `test/cli/pdf-sandbox-cli.test.ts` 928, `test/docs/pdf-sandbox-docs.test.ts`
  1,041, `test/e2e/pdf-sandbox.spec.ts` 145; `test/e2e/helpers.ts` 519;
  `test/report/display-uri-hardening-s9.test.ts` 2,069;
  `test/cli/cli-execute.test.ts` 1,503. All new files are below the hard
  ratchet limits (unit 1,200 / e2e 1,000; helper 519 < 600) and none is in the
  allowlist; CLI/docs new files are over the unit soft advisory (800) but below
  hard and are not pinned.
- Composition covers landed sibling print options `paper` and `footer` plus
  existing `format`/`header`/`title`/`pageNumbers`/`timeoutMs`; no `tagged-pdf`
  sibling has landed at this baseline (no `--pdf-tagged`/`tagged` source
  option), so no tagged assertion was invented. `--pdf-sandbox` forwards
  `{ chromiumSandbox: true }` alone (not `undefined`), keeps `title` forwarded
  only with `header`, and preserves `{ footer: '' }` presence.
- Capabilities baseline pins remain `1,464` B /
  `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28` in the new
  guard; `test/cli/cli-equivalence.test.ts` help/bare-usage pins were not
  re-pinned (task 4.2 owns both pins and `--version` stays baseline).
- `test/docs/pdf-size-warning-docs.test.ts` was not edited and remains green on
  the Red tree; the new docs guard expects only the approved rewordings
  (`PdfOptions` sentence drops `is unchanged`/`unchanged`, keeps `adds no size or
  warning option`, silent API and CLI-only warning). Existing S17/S18,
  capabilities and size-warning docs guards were not edited.
