# Tasks

Tasks `1.1` (tracking issue [#51](https://github.com/Silasoa/tolkira/issues/51)
posted 2027-01-01 after IR PASS, verified in `pir-dxr-evidence.md`), `1.2` and
`1.4` are complete (recorded in `baseline-evidence.md` and
`pir-dxr-evidence.md`). Task `1.3` (coordinator blind PIR/DXR re-review over
the rebased artifacts) is complete: after two fixer rounds, PIR and DXR both
PASS at `a6b9012` (recorded in `pir-dxr-evidence.md`). Tasks `2.x`–`5.x` are
complete: implementation `596df0e`, docs/pins `dcb8b11`, lint fix `daff065`,
host rows `5197f0a`, Linux proof/negative control `8c60514`, full gate
`ae6f358`; 5.1–5.5 recorded in `sandbox-evidence.md`, `evidence.md`,
`gate-evidence.md` and `docs/DROP-IN-VALIDATION.md`. Tasks `6.1`–`6.3` are
complete: blind reviews CR/STR/SEC/CMP PASS, SCR/DAR PASS after one fixer round
(`34b7feb`, gate note `527d7e9`), recorded in `review-evidence.md`;
pre-archive sibling rebase and final verification recorded in
`gate-evidence.md`. The change stays unarchived and issue #51 open until the
0.11.0 release closeout. The maintainer
approved all six 0.11.0 "PDF delivery controls" specs on 2027-01-01 (card
`spec-approval-011`, "Alle 6 Specs freigeben (Empfohlen)"), covering D1–D6; no
product decision remains unapproved. Workers never post/push/close/archive/
tag/stage or publish from this change without coordinator direction, and never
add `Co-authored-by`, model names or secrets. Code, comments, tests, docs and
commits are English.

0.10.0 was released on 2026-12-31. This change is approved for implementation
as part of the 0.11.0 "PDF delivery controls" batch; 0.11.0 release
scope/approval stays separate. Canonical implementation and archive order for
the six 0.11.0 PDF-delivery siblings is `pdf-paper-size` -> `pdf-footer-text`
-> `pdf-size-warning` -> `pdf-os-sandbox` (this change) -> `tagged-pdf` ->
`email-default-wrap`; never concurrent, and all pin-changing changes are
sequential. Only one implementer owns this change. Shared files have a single
writer at a time (see below), and each later change rebases its MODIFIED
requirement blocks, docs/help text and parity pins on already-landed sibling
changes before implementation and before archive, preserving every landed
sibling option/status and sibling docs/backlog resolution and removing stale
"custom paper unsupported"/"only deviations" and closed-option-list claims;
never archive a delta that drops a landed sibling option. This change is
fourth: its pre-implementation rebase on landed `pdf-paper-size`,
`pdf-footer-text` and `pdf-size-warning` is complete at HEAD `8513941`; the
measured baseline is recorded in `baseline-evidence.md` and re-measured at
pre-archive rebase. 0.10.0 values quoted in design/specs are historical only.

Execution discipline: vertical slices in a TDD pair (TDD-Red writes failing
acceptance/edge tests from this spec, then Implementer makes them green without
weakening, skipping or deleting a Red test and adds missing tests). Every task
is at most 2 hours. No new runtime/dev dependency and no new dist, tarball or
package entry (enumerated new test files are permitted); no refactor; no
report/CSS/client/catalog/capabilities change. No task edits
`openspec/specs/**` or archives this change; the coordinator handles archive
after approval and after the pre-archive sibling rebase.

Single-writer / sequential-only files: `src/pdf.ts`, `src/cli.ts`,
`src/cli/args.ts`, `src/cli/options.ts`, `src/cli/plan.ts`,
`src/cli/execute.ts`, `test/e2e/helpers.ts`,
`test/cli/cli-equivalence.test.ts`, `test/fixtures/build/parity.json`,
`test/tooling/build-parity.test.ts`, `test/tooling/report-surfaces.test.ts`,
`test/report/display-uri-hardening-s9.test.ts`, `docs/PDF.md`,
`docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`, `docs/BACKLOG.md`,
`docs/DROP-IN-VALIDATION.md`, help/docs surfaces and the docs/parity pins
listed in section 4. Never run two writers on these at once, and never run
them concurrently with another parity-changing change.

## 1. Governance, pre-implementation gates and baseline

- [x] 1.1 Coordinator opens one GitHub tracking issue for `pdf-os-sandbox` after
  one independent IR review (`docs/agents/review.md` /
  `docs/agents/issue-tracker.md`); body cites B-029, this change path, the
  exact semantics in `design.md` D1-D6, canonical sibling order/rebase rule,
  non-goals and verification; apply one `area:*` label (`area:cli-api`, the
  touched CLI/API/PDF-launcher surface), one `priority:*` label and `accepted`
  until 1.4 (no `ready-for-agent` before explicit approval; 1.4 approval
  recorded 2027-01-01, so the posted issue carries `ready-for-agent` with
  `area:cli-api`, `priority:p2` like the sibling batch, noting the backlog
  row's Report/P3). Verify with
  `gh issue view 51 --json number,title,body,labels`
  and no duplicate existing issue; remember #13 is closed provenance, not open
  work. (Posted 2027-01-01 as [#51](https://github.com/Silasoa/tolkira/issues/51)
  after IR PASS; verified OPEN with matching labels in `pir-dxr-evidence.md`.
  max 1 h)
- [x] 1.2 Record the measured pre-change baseline and rebase in
  `openspec/changes/pdf-os-sandbox/baseline-evidence.md` (max 2 h): verify the
  branch/HEAD at implementation time after the already-landed earlier siblings
  (`pdf-paper-size`, `pdf-footer-text`, `pdf-size-warning` in canonical order)
  and the clean tree; record measured `--capabilities` bytes/SHA, `--help` and
  bare-usage bytes/SHA, `test/fixtures/build/parity.json` declaration hashes
  (including `dist/pdf.d.ts` and landed sibling declarations/options),
  declaration manifest hash, public hashes, `declarationCount`,
  `distEntries`/`tarballEntries` counts, bundle sizes/ceilings, default
  report/PDF hashes and related docs tests. Rebase this change's MODIFIED
  requirement blocks (`Keep the PDF A4 and header-free`, `Keep the PDF API
  small`, `Expose renderPdf`, `Keep default outputs and opt-in boundaries`),
  docs/help text, tests and parity pins on the landed siblings: preserve every
  landed sibling option/behavior/status (`paper`, `footer`, the CLI-only PDF
  size-warning post-write behavior and later landed options) and sibling
  docs/backlog resolutions, include `--pdf-sandbox`
  in the additive CLI opt-in inventory alongside landed sibling flags, extend
  the execute-time guard/forwarding to landed sibling options, and remove stale
  "custom paper unsupported"/"only deviations"/closed-option-list/pending-rebase
  wording while keeping the list additive for upcoming `tagged-pdf` and other
  siblings. 0.10.0 values are historical only and not copied as normative
  literals. Verify
  `git diff --exit-code -- src test scripts package.json package-lock.json` is
  empty at spec handoff and `openspec validate pdf-os-sandbox --strict` has zero
  warnings. (Baseline and rebase recorded at HEAD `8513941`; sibling options/
  statuses preserved; validation exit 0 zero warnings.)
- [x] 1.3 Coordinator runs PIR and DXR as two blind parallel reviewers over
  the rebased `openspec/changes/pdf-os-sandbox/{proposal.md,design.md,specs/**/spec.md}`;
  verify additive sibling preservation and the D6 order/rebase rules; resolve
  blockers in the artifacts and re-review until both PASS; record verdicts and
  decisions in `openspec/changes/pdf-os-sandbox/pir-dxr-evidence.md`. Verify
  `openspec validate pdf-os-sandbox --strict` exits 0 with zero warnings.
  (PIR and DXR both PASS at `a6b9012` after two fixer rounds; recorded in
  `pir-dxr-evidence.md`. max 2 h)
- [x] 1.4 Coordinator presents the decisions (D1 names/defaults/validation,
  D2 launch/no-fallback/error guidance and missing-engine/browser split, D3
  mandatory canonical docs surfaces/security claims and provisional SUID
  wording, D4 non-root Linux verification plan/CI policy/DROP-IN red-host
  exception, D5 parity re-pin scope and both help/usage pins, D6 sibling
  order/single-writer/pre-implementation and pre-archive rebase) to the user
  and records explicit spec approval in `pir-dxr-evidence.md` before any
  production code is touched. 0.11.0 release scope/approval stays separate.
  (Approved 2027-01-01, card `spec-approval-011`, "Alle 6 Specs freigeben
  (Empfohlen)"; the six-spec approval card covers D1–D6, no product decision
  is unapproved; no `pdf-os-sandbox` production commit exists at prep HEAD
  `8513941`. max 1 h)

## 2. TDD-Red (tests only, no production code)

- [x] 2.1 Add `test/pdf/pdf-sandbox.test.ts` (mocked `playwright-core`, no
  browser; follow `pdf.test.ts`/`pdf-header-s18.test.ts`) covering the API
  contract before implementation on the rebased tree (max 2 h):
  - source/declaration test that `PdfOptions` declares `chromiumSandbox?:
    boolean` and keeps every landed sibling option;
  - omitted and explicit `false`: launch exactly `{ headless: true }` with no
    `chromiumSandbox` key; default print options/bytes unchanged; call order
    and close unchanged;
  - `true`: launch exactly `{ headless: true, chromiumSandbox: true }` once;
    print options/HTML/wait/bytes unchanged compared with the same call without
    it;
  - composition with `format`, `header` (`title` with `header`), `pageNumbers`,
    `timeoutMs` and every landed sibling print option (`--pdf-paper`/`paper`,
    `--pdf-footer`/`footer`; any later sibling such as tagged PDF when it lands
    before implementation): only launch option differs and no sibling value is
    dropped; the CLI-only PDF size warning is a post-write behavior and is
    covered in CLI tests, not `renderPdf` options;
  - invalid `chromiumSandbox` types (null, number, string, object, array,
    function) reject naming `chromiumSandbox` before launch;
  - launch failure with `true` (e.g. mocked "Running as root without
    --no-sandbox is not supported"): rejects with guidance naming non-root,
    Linux sandbox support (user namespaces or verified host-supported
    mechanism; do not require unproven SUID-helper wording), container and omit
    option; launch called once and never without sandbox; `newPage`/`pdf` not
    called;
  - missing `playwright-core` fails before launch with the existing install
    guidance (launch not called); a missing Chromium browser error thrown by
    the single sandboxed launch maps to install guidance with launch called
    once with `chromiumSandbox: true` and no retry/fallback;
  - post-launch failure (`newPage`, `setContent`, `pdf`, timeout) keeps the
    existing error/close behavior, no relaunch/fallback;
  - default no-sandbox failure path stays unchanged.
- [x] 2.2 Add `test/cli/pdf-sandbox-cli.test.ts` (mocked `renderPdf`, never
  launches a browser) covering the CLI contract before implementation
  (max 2 h):
  - plan has no `pdfSandbox` property by default and `pdfSandbox: true` only
    with `--pdf-sandbox --pdf`;
  - value forms `--pdf-sandbox=false|true|1|` reject exit 2 naming the option,
    not unknown; without `--pdf` across no-output/`--out`/`--email`/`--json`/
    `--ci github`/`--ci markdown --ci-out`/`--manifest`/`--index`/`--baseline`
    exits 2 naming `--pdf-sandbox` and `--pdf`, writes nothing, no read/parse;
  - broken input + existing `--out` target untouched before any read/write;
    `--pdf '' --pdf-sandbox` keeps the empty-path `--pdf` error;
  - forwarding and execute guard: no `chromiumSandbox` key absent even with
    format/header (and `title` only with header)/page numbers/timeout/locale and
    landed sibling options; `--pdf run.pdf --pdf-sandbox` alone passes
    `{ chromiumSandbox: true }` (not `undefined`; `writePdf` option guard in
    `src/cli/execute.ts`, currently checking `timeoutMs`/`format`/`paper`/
    `footer`/`header`/`pageNumbers`, updated for `sandbox !== undefined` and
    never `title !== undefined`: `title` stays unchanged and is forwarded only
    with `header`, `--title` alone creates no options), combined with every
    existing and landed sibling option in valid combinations forwards all
    values without dropping any;
  - landed CLI-only PDF size-warning sibling behavior stays post-write and is
    unchanged by `--pdf-sandbox` (success path warning unchanged; sandbox
    failure path writes no PDF/warning, report stays, no partial PDF);
  - mocked sandbox-guidance rejection with `--out --pdf --email --history --ci
    markdown --ci-out --manifest --index --pdf-sandbox`: exit 1, one stderr
    line `tolkira: Cannot render PDF for <path>: <guidance>`, report stays,
    later outputs/stdout skipped, no partial/temp PDF, no retry; mocked
    install-guidance rejection keeps install guidance and same write order;
  - `--capabilities` byte-identical to measured baseline and free of
    `pdf-sandbox`/`pdfSandbox`; `--capabilities --pdf-sandbox` exits 2 with
    the capabilities-alone message; `--help --pdf-sandbox`/`--version
    --pdf-sandbox` precedence;
  - `--help` lists `--pdf-sandbox`, default off, needs `--pdf`, mentions OS
    sandbox, and preserves landed sibling help lines;
  - report/email/JSON/CI/history/manifest/index/stdout bytes unchanged by the
    flag relative to the same run without it.
- [x] 2.3 Add doc/declaration/e2e guards before implementation (max 2 h):
  - `test/docs/pdf-sandbox-docs.test.ts` asserting the help line and mandatory
    exact claims across every canonical current-doc surface touched by PDF
    delivery/security: `README.md`, `llms.txt`, `docs/README.md`,
    `docs/AGENT-SNIPPET.md`, `docs/PDF.md`, `docs/AGENT-INTERFACE.md`
    (including the `renderPdf` option table), `docs/CI.md` (PDF flags and
    write order), `docs/COMPATIBILITY.md` (PDF flags and limit summary
    preserving landed sibling paper/footer claims and leaving later siblings
    additive), `docs/LIMITATIONS.md`, `docs/PRODUCT.md`,
    `docs/ARCHITECTURE.md`, `DESIGN.md`, `docs/BACKLOG.md`,
    `docs/DROP-IN-VALIDATION.md`, `docs/adr/0007-optional-pdf-engine.md`,
    `SECURITY.md`, plus the `docs/CHANGELOG.md` `[Unreleased]` bullet; assert
    default unsandboxed boundary, opt-in OS sandbox, no fallback,
    root/container limits, provisional SUID wording not documented as
    available, Windows/macOS behavior, offline/escaping invariants, the landed
    size-warning facts including plain English in every locale, and the
    reworded `PdfOptions` size-warning sentences retaining "adds no size or
    warning option"/silent API/CLI-only while no current doc keeps "`PdfOptions`
    is unchanged" (existing `test/docs/pdf-size-warning-docs.test.ts` stays
    green); note packaged docs; `GLOSSARY.md` is stale-list/term-checked only
    (it already defines the landed "PDF size warning" term, which stays
    accurate and needs no edit; no new sandbox term is added; exact new-claim
    assertions exclude it);
  - stale-list scan in that test over the current-doc surfaces including
    `docs/CI.md`, `docs/COMPATIBILITY.md` and `GLOSSARY.md` (excluding
    historical `docs/CHANGELOG.md` sections and `docs/research/**`) finds no
    open-B-029, "not OS-sandboxed", "no opt-in OS sandbox", "custom paper
    unsupported", "no custom paper", "no custom footer" or "only deviations"
    claims;
  - capabilities pins stay unchanged in the new test and existing
    `test/docs/pdf-format-docs-s17.test.ts`,
    `test/docs/pdf-header-docs-s18.test.ts`, `test/cli/capabilities.test.ts`;
  - add a Chromium-only sandbox e2e smoke (`test/e2e/pdf-sandbox.spec.ts` or
    an env-gated case using the `writePdf` helper) enabled only with
    `TOLKIRA_PDF_SANDBOX_E2E=1`, skipping non-Chromium projects
    (`browserName !== 'chromium'`) even when enabled, asserting valid PDF/exit
    0/no temp files and including an optional root/unsupported negative case
    when the environment flag indicates it; keep `test/e2e/pdf.spec.ts` default
    matrix unchanged;
  - add a focused parity/declaration test or update existing parity/declaration
    guards (`test/tooling/package-pdf.test.ts`, `test/tooling/build-parity.test.ts`,
    `test/report/display-uri-hardening-s9.test.ts`,
    `test/tooling/report-surfaces.test.ts` and landed
    `test/pdf/pdf-size-warning-api.test.ts`; add `chromiumSandbox` to its
    `PDF_OPTION_KEYS` source/declaration key lists, keep/rename its
    no-size-or-warning option/source/declaration guard around `:172–180` and
    `:211–214` without weakening it, and note that its hardcoded
    `dist/pdf.d.ts` (`cdbf0562…`) and declaration-manifest (`6c30b2d7…`) pins
    are replaced with measured values in task 4.3 after build; the warning
    stays CLI-only and `renderPdf` silent) so the expected `PdfOptions`
    declaration (`chromiumSandbox?: boolean` plus landed sibling options),
    measured CLI declarations and both `--help`/bare usage pins are checked;
    confirm no default report/PDF/capabilities pin changes.
- [x] 2.4 Run focused tests
  (`npx vitest run test/pdf/pdf-sandbox.test.ts
  test/cli/pdf-sandbox-cli.test.ts test/docs/pdf-sandbox-docs.test.ts` and the
  gated Chromium smoke where a browser is available; non-Chromium projects
  skip) and record RED failures in
  `openspec/changes/pdf-os-sandbox/red-run.md`: prove failures are for the
  missing behavior, not setup/type errors; list commands, failing/passing
  counts and corrected test defects; verify no production/test weakening or
  sibling option drop occurred. (max 1 h)

## 3. Implement the vertical slice (TDD-GREEN)

- [x] 3.1 Implement the API in `src/pdf.ts` per design D1/D2 on the rebased
  tree (max 2 h): add `chromiumSandbox?: boolean` to `PdfOptions`; validate
  non-boolean values before `loadChromium()` with `Invalid chromiumSandbox:
  use true or false.`; compute `sandbox = options.chromiumSandbox === true`;
  launch with `{ headless: true, chromiumSandbox: true }` when true and exactly
  `{ headless: true }` when false/omitted; keep missing `playwright-core`
  install guidance before launch and missing Chromium browser install guidance
  from the single sandboxed launch (no retry/fallback); wrap other sandbox
  launch failures in the fixed single-line `SANDBOX_GUIDANCE` error with
  `{ cause: error }` (non-root, Linux sandbox support/user namespaces or
  verified mechanism, container, omit option; no raw command line/path echo;
  SUID helper not presented as available); no retry/fallback; preserve every
  landed sibling option; keep page/print/timeout/close behavior untouched.
  Update landed `test/pdf/pdf-size-warning-api.test.ts` for `chromiumSandbox`:
  add it to `PDF_OPTION_KEYS` (source and built declaration key lists), and
  keep/rename the no-size-or-warning guard (option keys and source/declaration
  regexes around `:172–180` and `:211–214`) without weakening it; its hardcoded
  `dist/pdf.d.ts` (`cdbf0562…`) and declaration-manifest (`6c30b2d7…`) pins are
  replaced with the measured post-build values in the guarded parity re-pin
  (task 4.3); `renderPdf` stays silent and the warning CLI-only.
  Verify focused `test/pdf` tests and existing `pdf.test.ts` /
  `pdf-header-s18.test.ts` / `pdf-format-s17.test.ts` plus landed sibling PDF
  tests (`test/pdf/pdf-paper.test.ts`, `test/pdf/pdf-footer.test.ts`,
  `test/pdf/pdf-size-warning-api.test.ts`, green once its measured pins are
  set in task 4.3) are green; confirm no default print-option or launch-call
  change.
- [x] 3.2 Implement CLI plumbing in `src/cli/args.ts`, `src/cli/options.ts`,
  `src/cli/plan.ts`, `src/cli/execute.ts` and the help line in `src/cli.ts`
  per design D1/D6 (max 2 h): boolean `pdf-sandbox`; `--pdf-sandbox requires
  --pdf` check before path/input steps beside landed sibling PDF checks;
  `pdfSandbox?: boolean` on `CliOptions`/`CliPlan` only when true; update the
  `writePdf` option guard in `src/cli/execute.ts` (`sandbox !== undefined` plus
  every landed sibling option `timeoutMs`/`format`/`paper`/`footer`/`header`/
  `pageNumbers`; `title` is NOT part of the guard and is forwarded only with
  `header`, never `title !== undefined`) so lone `--pdf-sandbox` builds
  `{ chromiumSandbox: true }` and `writePdf` forwards `chromiumSandbox: true`
  only when enabled while passing no new key otherwise; add the help line
  after landed sibling PDF flag lines (`--pdf-footer`) with default off and
  `--pdf` requirement and preserve landed sibling help lines and options. Do
  not edit `src/cli/capabilities.ts`. Verify `npx vitest run
  test/cli/pdf-sandbox-cli.test.ts test/cli/pdf-header-cli-s18.test.ts
  test/cli/pdf-format-cli-s17.test.ts test/cli/pdf-paper-cli.test.ts
  test/cli/pdf-footer-cli.test.ts test/cli/pdf-size-warning.test.ts
  test/cli/pdf-size-warning-order.test.ts test/cli/cli-pdf.test.ts
  test/cli/cli-plan-options.test.ts test/cli/cli-options-execute.test.ts
  test/cli/cli-execute.test.ts test/cli/capabilities.test.ts` is green (no
  separate "landed sibling CLI tests" placeholder remains). Keep the landed
  `test/pdf/pdf-size-warning-api.test.ts` declaration/option guard intact:
  its `PDF_OPTION_KEYS`/pin update is coordinated in task 3.1 and its measured
  `dist/pdf.d.ts`/manifest pins are set in task 4.3; do not weaken its
  no-size-or-warning checks.
- [x] 3.3 Run the focused unit/CLI tests and the gated Chromium sandbox smoke
  on a supported local host (e.g. Windows; non-Chromium projects skip) plus the
  unchanged `test/e2e/pdf.spec.ts` default PDF matrix on Chromium; verify valid
  PDF, unchanged default outputs and no temp/partial files. Commit the vertical
  slice(s) locally after `npm run hygiene` with an explicit-file staged
  conventional message referencing the change/issue and no `Co-authored-by`;
  no push. (max 2 h)

## 4. Documentation, parity and pins

- [x] 4.1 Update docs per design D3 (max 2 h) — mandatory updates across every
  canonical current-doc surface touched by PDF delivery/security, preserving
  landed sibling options/statuses and docs/backlog resolutions:
  - `docs/PDF.md`: CLI contract/example for `--pdf-sandbox`, API options table
    row and validation for `chromiumSandbox`, Security rewrite (default
    `chromiumSandbox: false` boundary and container/VM advice; opt-in OS
    sandbox as defense-in-depth; host requirements including provisional SUID
    wording, root/container limits, no fallback, Windows/macOS behavior,
    unchanged offline/escaping invariants), Limits removal of the open B-029
    wording; preserve landed paper/footer, header/page-number and size-warning
    docs (including shared `--max-size`, line/order, rounding facts and plain
    English in every locale including `--locale de`); reword the landed
    size-warning sentence "`PdfOptions` is unchanged and adds no size or
    warning option; the warning is CLI-only." to drop "is unchanged"/
    "unchanged" while retaining "adds no size or warning option", silent API
    and CLI-only warning (for example "`PdfOptions` adds no size or warning
    option; the warning is CLI-only."), keeping
    `test/docs/pdf-size-warning-docs.test.ts:263` green;
  - `SECURITY.md`: PDF sandbox paragraph (opt-in, default unchanged, no
    fallback, root/container requirements with provisional helper wording,
    fixed guidance without raw Chromium detail);
  - `docs/LIMITATIONS.md`: Print and PDF row updated and stale "(B-029)"
    removed; Linux sandbox support wording provisional where needed;
  - `docs/AGENT-INTERFACE.md`: PDF examples/bullets, `PdfOptions` paragraph,
    options table row (preserve landed sibling rows), capabilities modifier
    rule (byte-identical, rejects `--capabilities --pdf-sandbox`), PDF summary
    limits bullet; reword the landed "`PdfOptions` is unchanged and adds no
    size or warning option." sentence to drop "is unchanged" while retaining
    "`PdfOptions` adds no size or warning option", silent API and CLI-only
    warning, keeping `test/docs/pdf-size-warning-docs.test.ts` green (its
    `:263` option guard covers `docs/PDF.md`; the AGENT-INTERFACE
    silent/warning assertions around `:290–293` cover that rewording) and
    preserving landed size-warning facts including plain English in every
    locale;
  - `docs/CI.md`: update the PDF flags list and PDF write-order/security/limit
    summary to add `--pdf-sandbox` (off by default, no fallback, root/container
    limits), remove stale open-B-029/no-opt-in/no-custom-paper/no-custom-footer
    claims, and preserve landed sibling paper/footer flags, shared `--max-size`
    warning prose (including plain English in every locale) and write order;
  - `docs/COMPATIBILITY.md`: update the PDF flags list and limit summary to add
    `--pdf-sandbox` and correct stale absence/closed-option claims against the
    landed paper/footer behavior, preserving every landed sibling option/status
    and leaving later siblings additive;
  - `README.md`, `llms.txt`, `docs/README.md`, `docs/AGENT-SNIPPET.md`:
    required PDF export/security summary and option/default updates, stale
    claims removed;
  - `docs/PRODUCT.md` (PDF export + remove B-029 from Deferred/later),
    `docs/ARCHITECTURE.md` (`src/pdf` and CLI PDF sections),
    `docs/adr/0007-optional-pdf-engine.md` (opt-in sandbox consequence, B-029
    resolved), `DESIGN.md` PDF fact, `docs/BACKLOG.md` (resolve B-029, update
    PDF slice note without dropping landed sibling resolutions),
    `docs/DROP-IN-VALIDATION.md` host-row record; `GLOSSARY.md` is
    stale-list/term-checked only: it already defines the landed "PDF size
    warning" term (`GLOSSARY.md:34–42`, pinned by the size-warning docs test),
    which stays accurate and needs no edit; no new sandbox term is added and
    no edit is required unless the term check or scan flags it; add
    `docs/CHANGELOG.md` `[Unreleased]` bullet describing the opt-in PDF sandbox
    consistent with sibling entries (no version bump/tag); note packaged docs
    (`package.json` `files`, including `docs/CI.md` and
    `docs/COMPATIBILITY.md`) change content but not entry counts.
  - Run `npx vitest run test/docs/pdf-sandbox-docs.test.ts
    test/docs/pdf-format-docs-s17.test.ts test/docs/pdf-header-docs-s18.test.ts
    test/docs/pdf-paper-docs.test.ts test/docs/pdf-footer-docs.test.ts
    test/docs/pdf-size-warning-docs.test.ts test/docs/agent-interface-docs.test.ts`
    and `npm run format:check`; fix only stale assertions to the approved
    behavior, never weaken guards; confirm the stale-list scan covers the
    canonical surfaces including `docs/CI.md`, `docs/COMPATIBILITY.md` and
    `GLOSSARY.md`, exact new-claim assertions exclude `GLOSSARY.md` (existing
    "PDF size warning" term already defined and owned by the size-warning docs
    test), and historical CHANGELOG sections and `docs/research/**` are
    excluded.
- [x] 4.2 Update help/doc pins after 3.2/4.1 (max 1 h):
  `test/cli/cli-equivalence.test.ts` pins both `--help` and bare usage to the
  same measured changed bytes and SHA-256; update both pins to that same
  value and keep `--version` and capabilities rows equal to the measured
  baseline. Keep `test/cli/capabilities.test.ts` and S17/S18 capabilities
  byte/SHA pins equal to the baseline; verify the `docs/AGENT-INTERFACE.md`
  capabilities JSON example stays byte-equal to `capabilitiesJson()`; run the
  focused CLI/docs/pin suites green including the landed
  `test/docs/pdf-{paper,footer,size-warning}-docs.test.ts`,
  `test/cli/pdf-{paper,footer}-cli.test.ts` and
  `test/cli/pdf-size-warning*.test.ts` suites.
- [x] 4.3 Guarded parity re-pin after `npm run build` (max 2 h): rebase on
  the already-landed sibling parity pins and record the measured baseline and
  pre-update public/declaration/report hashes and counts; run
  `npm run parity:update` with the coordinator-approved 0.11.0 baseline label
  (via `npm run`, never direct `node` on Windows; keep required baseline
  tokens such as `2b57000`/`0.9.0` that the parity test expects); inspect
  `test/fixtures/build/parity.json` diff relative to the latest landed
  siblings: only measured `dist/pdf.d.ts` and measured CLI declaration hashes
  (`dist/cli/args.d.ts`, `dist/cli/options.d.ts`, `dist/cli/plan.d.ts` or the
  measured equivalent), the declaration-manifest hash, bundle
  `preChangeBytes`/`ceilingBytes` and the baseline label may change; public
  declaration hashes, report hash and dist/tarball/declaration counts must
  equal the baseline (if not, stop and report). Update
  `test/tooling/build-parity.test.ts` (`EXPECTED_MANIFEST_SHA256`,
  `EXPECTED_PUBLIC_HASHES` only if measured, `EXPECTED_REPORT_SHA256` and
  `expectedPreChangeBytes`), `test/report/display-uri-hardening-s9.test.ts`
  in place/line-neutral only for measured changes: manifest prefix `:1929`
  (`^6c30b2d7`) and bundle ceilings `:1937–1944` (cli `525_873`, index
  `449_233`, compat `19_136`/`306`; locate by `ceilingBytes`), keeping report
  prefix/public/display-path prefixes equal to baseline unless measured and
  the file pinned at **2,069 lines** (allowlist untouched);
  `test/tooling/report-surfaces.test.ts` only if `dist/index.d.ts` changed,
  and landed `test/pdf/pdf-size-warning-api.test.ts`: add/confirm
  `chromiumSandbox` in `PDF_OPTION_KEYS` (source and built declaration key
  lists), replace its hardcoded `dist/pdf.d.ts` (`cdbf0562…`) and
  declaration-manifest (`6c30b2d7…`) pin expectations with the measured
  post-change values from the parity fixture, and keep/rename its
  no-size-or-warning guard around `:172–180` and `:211–214` without weakening
  it (silent `renderPdf`, CLI-only warning); any recorded bundle sizes in
  docs.
  Verify no new dist/tarball/package entry and no dependency change
  (`git diff --exit-code package.json package-lock.json
  THIRD-PARTY-NOTICES.md`), enumerated new test files permitted, run
  `npm run package:check`, and record measured values in
  `openspec/changes/pdf-os-sandbox/evidence.md`.
- [x] 4.4 Commit docs/pins/parity locally after `npm run hygiene`; stage
  explicit files; no push. (max 1 h)

## 5. Verification evidence and gates

- [x] 5.1 Non-root Linux sandbox verification (max 2 h): prepare/use a pinned
  Linux host or container (non-root user) with the project `playwright-core`
  `1.66.1` and Chromium headless shell and working Linux sandbox support (for
  example unprivileged user namespaces, or another verified host-supported
  mechanism, plus a runtime/seccomp policy that permits it; SUID-helper wording
  stays provisional until this proof verifies it). Run the gated Chromium-only
  sandbox smoke (`TOLKIRA_PDF_SANDBOX_E2E=1`; non-Chromium projects skip)
  and/or the built CLI `--out report.html --pdf run.pdf --pdf-sandbox`; assert
  exit 0, valid PDF (paper/insets/archive text and images as applicable),
  report/other outputs unchanged, no fallback and no temp files. Capture proof
  the sandbox is active (for example Chromium process command line without
  `--no-sandbox` and/or renderer `Seccomp: 2`/namespace evidence), and record
  host/container pin, OS/kernel, non-root uid, user-namespace or verified
  mechanism setup, container/seccomp note, Node, `playwright-core`, Chromium
  versions, exact commands and results in
  `openspec/changes/pdf-os-sandbox/sandbox-evidence.md`. If the proof verifies
  a Linux mechanism, update docs only to verified behavior (never document
  SUID as available before proof); if the pinned headless shell cannot sandbox
  on an available Linux host, stop and report a blocker; do not fall back or
  weaken docs. (Verified in a pinned Debian 12 container as non-root uid 1000
  with unprivileged user namespaces and a custom seccomp policy permitting
  `unshare`/`clone`; built CLI exit 0, valid A4 PDF, report/email/manifest/index
  unchanged, no temp files, sandbox-active namespace/cmdline evidence and
  verified user-namespace mechanism recorded in `sandbox-evidence.md`; current
  docs updated to verified wording with no SUID availability claim. max 2 h)
- [x] 5.2 Linux root/sandbox-restricted negative control (max 1 h): in a root
  container or a sandbox-restricted non-root environment (user namespaces or
  verified mechanism unavailable) where reproducible, run
  `tolkira test-results/ --out report.html --pdf run.pdf --email email.html
  --json --manifest manifest.json --index index.md --pdf-sandbox`; assert
  exit 1, one stderr line naming `run.pdf` and the sandbox/host guidance,
  `report.html` stays, email/JSON/manifest/index/stdout are skipped, no
  `run.pdf` or temp/partial PDF remains and no fallback launch occurs. Record
  the environment pin, command and output in `sandbox-evidence.md`; if no such
  environment is reproducible, record why and note the mocked launch-failure
  test as the failure-contract proof. If the negative control is reproducible
  in CI, keep an env-gated test for it; do not add privileged containers to
  CI. (Reproduced in the root container with default Docker seccomp: exit 1, one
  stderr line naming `run.pdf` and sandbox guidance, `report.html` kept,
  email/JSON/manifest/index/stdout skipped, no `run.pdf`/temp/partial PDF, no
  fallback launch; recorded in `sandbox-evidence.md`. max 1 h)
- [x] 5.3 Windows/macOS behavior record (max 1 h): rerun the sandbox smoke on
  Windows (or cite/refresh the recorded 2026-12-31 probe on Chromium/
  playwright-core 1.66.1) and on macOS if a host is available; otherwise
  record the explicit not-run reason and the expected OS-sandbox behavior.
  Record versions, commands, results and that Windows/macOS use their OS
  sandbox without the Linux root/userns constraint in `sandbox-evidence.md`.
  This is supplementary to 5.1, never a substitute. (Windows CLI default and
  `--pdf-sandbox` runs and the gated Chromium e2e rerun passed; non-Chromium
  projects skipped; macOS not run because no macOS host is available, with
  expected OS-sandbox behavior recorded in `sandbox-evidence.md`. max 1 h)
- [x] 5.4 DROP-IN PDF host rows (max 2 h): because the PDF launch path
  changes, run the required five pinned host rows from
  `docs/DROP-IN-VALIDATION.md` with the built or packed CLI; a written exception
  is permitted only for a red host with explicit maintainer approval per the
  protocol. Compare default `--pdf` shape/page count/images/insets/text with
  the recorded baseline, confirm default report/summary/email/JSON bytes
  unchanged, optionally verify `--pdf-sandbox` on a supported host, and record
  host pins and PASS results in `docs/DROP-IN-VALIDATION.md` and change
  evidence; commit no host screenshots, artifacts or local paths. (All six
  variants/rows passed on the built `dist/cli.js` at HEAD `daff065` on Windows
  11 Pro `10.0.26300` x64, Node `v26.15.1`, `playwright-core` `1.66.1`,
  Chromium headless shell `161.0.8219.4`; default report/summary/email/JSON
  unchanged vs recorded baseline, default PDF shape/bytes/text unchanged, and
  all six `--pdf-sandbox` smoke runs exited 0 with same shape/bytes/text and
  unchanged report/summary; recorded in `evidence.md` and
  `docs/DROP-IN-VALIDATION.md`. Linux proof remains task 5.1/5.2. max 2 h)
- [x] 5.5 Full local gate (max 2 h): run in the foreground `npm run hygiene`,
  `npm run check`, `npm run test:e2e` (Chromium/Firefox/WebKit at 320/390/768/
  1024/1440 px plus 320 px at 200% text; default PDF smoke unchanged; gated
  sandbox spec separately where env set and skipping non-Chromium projects) and
  `npm run package:check`; record results, test counts, measured bundle
  sizes/headroom, capabilities bytes/SHA equal to baseline, new `--help` and
  bare-usage bytes/SHA both equal and pinned, declaration counts equal to
  baseline, default report/PDF/asset hashes equal to baseline and every parity
  diff cause in `openspec/changes/pdf-os-sandbox/gate-evidence.md`.

## 6. Reviews, fixer and final handover

- [x] 6.1 Blind review batch (coordinator; max 2 h): spawn independent
  reviewers over spec + diff: SCR, CR, DAR, STR plus triggered SEC (sandbox
  boundary, no fallback, missing engine/browser split, error text leakage,
  security docs claims and canonical docs updates), CMP (user-facing PDF
  parity/vision) and PCA only if triggered (record not-triggered reason if the
  change is small; otherwise review bundle/launch cost). SCR/DAR also check
  that landed sibling options/statuses/docs resolutions are preserved and no
  closed option list or stale custom-paper-unsupported claim returned. Record
  findings/verdicts in `openspec/changes/pdf-os-sandbox/review-evidence.md`; a
  failing review spawns a separate fixer (not the implementer of record) to
  resolve blockers; every finding is fixed, filed as an IR-reviewed issue or
  recorded with a trigger in `docs/BACKLOG.md`; re-run affected checks after
  fixes.
- [x] 6.2 Pre-archive sibling rebase (coordinator; max 2 h): before archive,
  verify the change against the latest landed siblings in canonical order
  (`pdf-paper-size`, `pdf-footer-text`, `pdf-size-warning`, plus any sibling
  that landed earlier). Rebase MODIFIED requirement blocks (including the
  additive opt-in flag inventory containing `--pdf-sandbox` and every landed
  sibling flag), docs/help text on all canonical current-doc surfaces, tests
  and parity pins from the latest baseline; preserve every landed sibling
  option/status and sibling docs/backlog resolutions; remove any stale
  "custom paper unsupported"/"only deviations" claims; never archive a delta
  that drops a landed sibling option. Re-run affected pin/parity/docs/PDF
  tests and `openspec validate pdf-os-sandbox --strict` (zero warnings); record
  the rebase check and results in `openspec/changes/pdf-os-sandbox/gate-evidence.md`.
- [x] 6.3 Final verification and handover (coordinator; max 1–2 h): confirm
  `openspec validate pdf-os-sandbox --strict` exits 0 with zero warnings,
  `npm run hygiene`, `npm run check`, `npm run test:e2e` and
  `npm run package:check` are green, `sandbox-evidence.md` records the
  non-root Linux proof/negative control/Windows-macOS notes, DROP-IN evidence
  (or red-host maintainer-approved exception) is recorded, pre-archive rebase
  evidence is complete and no landed sibling option was dropped, no
  guard/pin/cap was weakened, capabilities and sandbox-off surfaces are
  unchanged relative to the measured baseline, no dependency, new
  dist/tarball/package entry or out-of-scope work crept in, and the
  PR/approval packet references the tracking issue and B-029. Never close the
  issue, archive, tag, stage or publish without explicit user approval; 0.11.0
  release scope/approval remains separate and is not yet approved.
