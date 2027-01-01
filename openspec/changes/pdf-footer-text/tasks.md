# Tasks

Tasks `1.1`–`1.5` are complete, including `1.2` (tracking issue #49 opened
after IR review; recorded in `baseline-evidence.md` and
`pir-dxr-evidence.md`). Implementation tasks `2.x`–`4.4` are complete (commits
`c212831`, `0b23efb`, `435d90c`). Task `5.1` is complete (full gate rerun
recorded in `evidence.md`, commit `47c11f0`); task `5.2` is complete (host rows
PASS, with the current inset re-check at `a4968a5` superseding the pre-inset
`a91dd95` record). Tasks `5.3` (blind review batch, two fixer rounds, all seven
roles PASS) and `5.4` (final contract/rebase/evidence check) are complete and
recorded in `evidence.md`. This is the contract for
`pdf-footer-text` (B-022), prepared on 2026-12-31; the maintainer approved all
six 0.11.0 "PDF delivery controls" specs on 2027-01-01 (card
`spec-approval-011`, "Alle 6 Specs freigeben (Empfohlen)"). Workers never tag,
stage, publish, close issues or archive.

Canonical sequence for all six 0.11.0 PDF-delivery siblings:
implementation and archive order is `pdf-paper-size` -> `pdf-footer-text` ->
`pdf-size-warning` -> `pdf-os-sandbox` -> `tagged-pdf` -> `email-default-wrap`;
never run them concurrently, and all pin-changing changes are sequential. The
pre-change baseline is the tree measured at implementation start AFTER the
siblings landed before this change (landed `pdf-paper-size`; HEAD `64cd87d`);
0.10.0 release values are historical/indicative only.

Rebase rule: each later change SHALL rebase its MODIFIED requirement blocks,
docs/help text and parity pins on already-landed sibling changes before
implementation and before archive, preserving every landed sibling option and
status and never archiving a delta that drops a landed sibling option (for
example `PdfOptions.paper`/`--pdf-paper` landed in `pdf-paper-size`). The
parity baseline label is the coordinator-approved label keeping the `0.9.0`
and `2b57000` tokens, rebased on landed siblings (candidate pattern
`pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0
baseline 2b57000`). This change has completed its pre-implementation rebase on
landed `pdf-paper-size`.

Canonical current-doc surfaces touched by this change: `README.md`, `llms.txt`,
`docs/README.md`, `docs/AGENT-SNIPPET.md`, `docs/PDF.md`,
`docs/AGENT-INTERFACE.md` (including its `renderPdf` option table),
`docs/LIMITATIONS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`,
`docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md`, `docs/I18N.md` (if copy
relevant), `docs/adr/0007-optional-pdf-engine.md`, `GLOSSARY.md`, plus the
touched current docs `docs/CI.md`, `docs/COMPATIBILITY.md`, `SECURITY.md` and
the `docs/CHANGELOG.md` `[Unreleased]` entry only. Historical
`docs/CHANGELOG.md` sections and `docs/research/**` are excluded from
stale-wording assertions. Preserve landed `--pdf-paper`/`PdfOptions.paper`
wording, validation/conflict facts and narrow-paper statements in those
surfaces while adding `--pdf-footer`/`PdfOptions.footer`.

Execution discipline: every slice runs in a TDD pair (TDD-Red writes failing
acceptance/edge tests from this spec; Implementer makes them green without
weakening, skipping or deleting a Red test and adds missing tests). Every task
includes at least one test or fixture; chunks are at most 2 hours. No new
runtime or dev dependency. No task edits `openspec/specs/**` or archives this
change. Workers never close issues, merge, archive, tag, stage or publish;
commits use a conventional prefix with change/issue reference, no
`Co-authored-by`, no model names, no secrets or local paths, and
`npm run hygiene` before every commit.

Shared files with one writer at a time: `src/pdf.ts`, `src/cli.ts`,
`src/cli/args.ts`, `src/cli/options.ts`, `src/cli/plan.ts`,
`src/cli/execute.ts`, `test/e2e/helpers.ts`,
`test/cli/cli-equivalence.test.ts`, parity fixture/build-parity/display-uri/
report-surfaces pins (`test/fixtures/build/parity.json`,
`test/tooling/build-parity.test.ts`,
`test/report/display-uri-hardening-s9.test.ts`,
`test/tooling/report-surfaces.test.ts`), `docs/PDF.md`,
`docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`, `docs/BACKLOG.md`,
`docs/DROP-IN-VALIDATION.md` and help/docs surfaces. Never run two writers on
these at once.

## 1. Governance, baseline and pre-implementation gates

- [x] 1.1 Record the measured pre-change baseline in
  `openspec/changes/pdf-footer-text/baseline-evidence.md` (max 2 h): verify the
  clean tree and starting commit at implementation time AFTER the siblings that
  precede this change have landed (landed `pdf-paper-size` at HEAD `64cd87d`;
  0.10.0 release is dated 2026-12-31); record measured `--help` and bare usage
  bytes/SHA (including landed sibling help lines), `--capabilities` bytes/SHA,
  default report/summary/email/PDF pins (PDF = print options + deterministic
  fake-engine bytes; not raw Chromium hashes), landed sibling PDF option pins,
  existing `test/fixtures/build/parity.json` values (declaration manifest hash,
  public hashes, declaration/dist/tarball counts, bundle `preChangeBytes`/
  ceilings, baseline label), and `package.json`/`package-lock.json`/
  `THIRD-PARTY-NOTICES.md` hashes; run the existing focused PDF tests green
  before edits (`npx vitest run test/pdf/pdf-header-s18.test.ts
  test/pdf/pdf-format-s17.test.ts test/pdf/pdf.test.ts
  test/cli/pdf-header-cli-s18.test.ts test/cli/pdf-format-cli-s17.test.ts
  test/cli/cli-pdf.test.ts` plus landed sibling PDF tests
  `test/pdf/pdf-paper.test.ts` and `test/cli/pdf-paper-cli.test.ts`) as the
  baseline fixture/test check. Verify `git diff --exit-code -- src test scripts
  package.json package-lock.json` is empty at spec handoff.
- [x] 1.2 Coordinator opens one GitHub tracking issue after one independent IR
  review (`docs/agents/review.md` / `docs/agents/issue-tracker.md`) (max 2 h):
  body cites B-022, this change path, exact semantics from `design.md`,
  non-goals and verification, and notes issue #13 as grouped provenance only;
  apply one `area:*` (suggest `area:cli-api` or `area:report`), one
  `priority:*` (`priority:p3` for B-022, or the agreed 0.11.0 priority) and
  `accepted` until approval (no `ready-for-agent` before explicit approval).
  Verify with `gh issue view <n> --json number,title,body,labels` and no
  duplicate existing issue.
- [x] 1.3 Coordinator runs PIR and DXR as two blind parallel reviewers over
  `openspec/changes/pdf-footer-text/{proposal.md,design.md,specs/**/spec.md}`
  (max 2 h); resolve blockers in the artifacts and re-review until both PASS;
  record verdicts, findings/resolutions and exact decisions in
  `openspec/changes/pdf-footer-text/pir-dxr-evidence.md`. Verify
  `openspec validate pdf-footer-text --strict` exits 0 with zero warnings.
- [x] 1.4 Coordinator presents D1–D5 (flag/API names and empty-as-off
  semantics, header sanitizer/cap/escape rules with the explicit
  empty-enablement difference, flex template guarantee with wrapping/clipping
  and narrow-paper limits, `--capabilities` schema-1 byte-identical and
  modifier note, coordinator-approved rebased parity/help pin updates,
  canonical sibling sequence/rebase rule) to the maintainer and records
  explicit spec approval in `pir-dxr-evidence.md` before any production code is
  touched (max 2 h). Verify the approval line exists and `git log` shows no
  production commit predating it; the maintainer approved D1–D5 including
  empty-as-off semantics on 2027-01-01 (card `spec-approval-011`); a strict
  empty-value error is not adopted.
- [x] 1.5 Rebase contract on landed siblings (max 2 h): before any Red test or
  code, diff this change against the landed siblings (landed `pdf-paper-size`,
  and any other landed sibling if the coordinator reorders). Rebase every
  MODIFIED requirement block, docs/help/option lists and parity label so they
  include landed sibling options/status (for example `--pdf-paper`/
  `PdfOptions.paper`, its validation/conflict scenarios and `30 mm`/
  narrow-paper facts), remove stale claims that custom paper is absent or
  unsupported and that the listed options are exclusive, and
  preserve every landed sibling option. Re-run
  `openspec validate pdf-footer-text --strict` and record the rebase diff in
  `pir-dxr-evidence.md`; assert no landed sibling option or status is dropped
  and no `test/fixtures/build/parity.json` baseline string loses the
  `0.9.0`/`2b57000` tokens.

## 2. TDD-Red (tests only, no production code)

- [x] 2.1 Add `test/pdf/pdf-footer.test.ts` covering the API/rendering contract
  with the fake engine pattern (no browser launch) (max 2 h): `PdfOptions`
  declaration contains `footer?: string` (and keeps landed `paper?: { widthMm:
  number; heightMm: number }`); root package `renderPdf` export and
  validation parity; sanitization table with ANSI/OSC, C0/C1 controls including
  CR, bidi marks, tabs, LF/CRLF, repeated spaces, U+2028/U+2029, trimming;
  escaping of `< > & " '`; hostile inputs (`</span><img src=x
  onerror="alert(1)">`, `<script>`, `<span class="pageNumber"></span>`,
  `${page}`, `{page}`, `%p`, local paths) render as literal escaped text with
  no injected element/attribute/comment, no raw ` onerror=`, no placeholder
  expansion, no URL/date/path/title auto-added; cap/Unicode boundaries (1, 200
  exact unchanged for ASCII, umlaut, CJK, emoji; 201+ ASCII/tail and 205 emoji
  with tail and 250 `<` -> first 200 code points plus `…`, matching header
  behavior, no split surrogate/U+FFFD/lone surrogate, no tail; same text in
  en/de locale); composition decision table (footer alone; page numbers alone
  exact existing centered template; both flex row text-left/page-numbers-right
  in order with `min-width:0`/`overflow-wrap:anywhere`/`flex:none`/
  `white-space:nowrap` pinned and no raw-hash/geometry overclaim; header alone;
  header + footer; header + page numbers unchanged; header + page numbers +
  footer; A4/Letter/timeout/paper composition; explicit header-vs-footer
  empty-enablement contrast: `header: true`/`title: ''` still enables
  `displayHeaderFooter: true` with empty header span while sanitized-empty
  footer is off); defaults unchanged when footer absent, `''`, whitespace-only,
  control-only or bidi-only (exact `displayHeaderFooter: false` default options
  and deterministic fake-engine bytes identity/view semantics, no template
  keys), sanitized-empty with pageNumbers/header falling back to existing
  templates; non-string `footer` values (null, number, boolean, object, array,
  function) reject naming `footer` and string before `chromium.launch` even
  with other chrome options off; header S18 outputs unchanged. Run
  `npx vitest run test/pdf/pdf-footer.test.ts` and record RED failures.
- [x] 2.2 Add `test/cli/pdf-footer-cli.test.ts` covering the CLI contract with
  mocked `renderPdf` (max 2 h): plan has own `pdfFooter` string property only
  when `--pdf-footer` is present including empty (`--pdf-footer=`), absent when
  omitted; `--pdf-footer <text>` without `--pdf` across no-other-output,
  `--out`, `--email`, `--json`, `--ci`, `--manifest`, `--index` and
  `--history --out` exits 2 naming `--pdf-footer` and `--pdf`, writes nothing,
  does not read a broken input and leaves an existing output untouched; missing
  value (`--pdf-footer` at end), ambiguous next option (`--pdf-footer --out
  report.html`) exit 2 naming `--pdf-footer` not unknown; bare
  `--help --pdf-footer` and `--version --pdf-footer` exit 2 naming
  `--pdf-footer` (parseArgs before help/version), while value-bearing
  `--help --pdf-footer x`/`--help --pdf-footer=x`/`--help --pdf-footer=` and
  `--version --pdf-footer x`/`--version --pdf-footer=x`/`--version
  --pdf-footer=` keep precedence; `--pdf-footer=` and
  `--pdf-footer ''`/whitespace with `--pdf` exit 0 and forward `footer` (empty
  treated as off downstream) while without `--pdf` they still require `--pdf`;
  `--pdf-footer=-Draft` equals form accepted; forwarding exact options
  (`--pdf-footer "Nightly"` -> `{ footer: 'Nightly' }`; no flag -> no footer
  key and existing `{}`/undefined shape; composed with header/page numbers/
  format/landed sibling options including `--pdf-paper`/timeout/title/static/
  locale/out/email/json/ci-out/history/manifest/index); written PDF bytes equal
  engine bytes; report/email/JSON/CI/history/manifest/index bytes and stdout/
  machine bytes equal the same run without `--pdf-footer`; no new manifest
  field; `--capabilities` output stays byte-identical to the measured
  pre-change baseline (bytes/SHA/keys, under 4,096 B deterministic, no
  `--pdf-footer`/`pdfFooter`/`footer`/`modifiers` token), `--capabilities
  --pdf-footer x` and `--capabilities --pdf-footer=` exit 2 with the
  no-other-option message, `--help` lists `--pdf-footer <text>` with footer/
  text wording, default/off and `--pdf` requirement while landed `--pdf-paper`
  stays immediately after `--pdf-format`; default report/summary pins and
  `renderPdf` default options/deterministic fake-engine bytes equal the
  measured baseline. Run `npx vitest run test/cli/pdf-footer-cli.test.ts`
  and record RED.
- [x] 2.3 Add `test/docs/pdf-footer-docs.test.ts` and update pre-existing doc
  guard tests before implementation (max 2 h): assert the help line;
  `docs/PDF.md` documents `--pdf-footer <text>`, `PdfOptions.footer`, default/
  off, `--pdf` requirement/exit 2, sanitization/control/bidi stripping,
  200-code-point cap with ellipsis (header rule), escaping/no injection,
  literal-only/no placeholders, composition (text left/page numbers right and
  page-numbers-only unchanged), empty off, no URL/date/path/title auto-add,
  locale-independent literal text, unchanged default print options/fake-engine
  bytes (not raw Chromium hashes), layout guarantee vs long/wide/narrow-paper
  wrapping/clipping limits while preserving landed `--pdf-paper`/`paper`
  contract wording; `docs/AGENT-INTERFACE.md` PDF/API sections, `renderPdf`
  option table row (~line 1174) and capabilities modifier prose list
  `--pdf-footer` beside `--pdf-paper`; canonical current-doc surfaces
  `README.md`, `llms.txt` (~line 125 remove "custom footer text" and list
  footer while preserving landed paper wording), `docs/README.md` (~line 17
  PDF list), `docs/AGENT-SNIPPET.md`, `docs/LIMITATIONS.md` Print and PDF row,
  `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/COMPATIBILITY.md`,
  `SECURITY.md`, `docs/CI.md` (~lines 549-554), `DESIGN.md`,
  `docs/adr/0007-optional-pdf-engine.md` (~lines 84-90 current resolution
  status), `docs/BACKLOG.md` B-022 resolution, `docs/I18N.md` where relevant
  and `GLOSSARY.md` are updated (and `docs/CHANGELOG.md` `[Unreleased]` entry
  only); stale wording (`Custom footer text is not exposed`, custom footer
  text remaining absent/deferred/open, `no CLI filter or custom footer text`,
  `no CLI filter state, custom footer text`) is asserted removed only from
  current docs, explicitly excluding historical `docs/CHANGELOG.md` sections
  and `docs/research/**`; expected docs/help text is rebased on landed sibling
  options/claims (including `--pdf-paper`/`PdfOptions.paper` and its
  validation/conflict/narrow-paper wording); the `docs/AGENT-INTERFACE.md`
  capabilities JSON block stays byte-equal to live `capabilitiesJson()`,
  capabilities has no footer token, and `--capabilities --pdf-footer x` exits
  2; add `--pdf-footer` to `test/cli/capabilities.test.ts` rejection/help
  assertions and `test/cli/cli-pdf.test.ts` help-line assertions without
  changing capability byte/SHA pins. Run the focused docs/CLI tests and record
  RED.
- [x] 2.4 Add Chromium PDF e2e coverage before implementation (max 2 h):
  extend `test/e2e/helpers.ts` `writePdf` preserving landed `paper?: string`
  and adding `footer?: string` appended only when `options.footer !== undefined`
  (not truthy, so `''`/whitespace reach the CLI; keep helper under 600 hard
  lines); add focused `test/e2e/pdf-footer.spec.ts` (keep under 600 soft lines)
  with Chromium-only cases (skip other engines like existing PDF tests):
  footer alone prints the text on every page with no page number, URL/date/
  local path/`about:blank`; page numbers alone keeps the existing `N/M` footer
  assertions; both composed shows footer text and `${page}/${pages}` on every
  page with footer text once per page (compare text/page shape, not raw PDF
  hashes); empty `--pdf-footer ''` and whitespace show no footer text or page
  numbers and match the default smoke; hostile API footer
  (`<span>...</span><img ... onerror=...>`) prints literal escaped text once
  per page, no `file://`/date, no browser `Page N of M`; non-ASCII text (German
  umlaut/emoji) prints literally; realistic long footer text still prints page
  numbers on every page and records long/wide clipping as accepted limit (plus
  landed `--pdf-paper` narrow custom paper e.g. `30x150`); API/CLI parity with
  `footer` (A4 or Letter) and footer/page-number text extraction via `readPdf`;
  use an explicit fixture. Run `npx playwright test test/e2e/pdf-footer.spec.ts
  --project=chromium` and record RED (CLI currently exits 2 Unknown option /
  API ignores `footer`).
- [x] 2.5 Confirm the new tests fail for the intended missing behavior (not
  setup/type errors), record commands, failing/passing counts and any corrected
  test defects in `openspec/changes/pdf-footer-text/red-run.md` (max 1 h), and
  verify no production/test weakening, skip or deletion occurred.

## 3. Implement the vertical slice (TDD-GREEN)

- [x] 3.1 Implement footer rendering in `src/pdf.ts` per design D1–D3 (max 2 h):
  add `footer?: string` with JSDoc to `PdfOptions`; validate non-string
  `footer` with `Invalid footer: use a string.` before `loadChromium`; extract
  the existing header sanitization/cap/escape/` onerror=` break into one
  shared internal helper used by header and footer (same sanitize/cap/escape
  rules; do not change header empty-enablement where `header: true`/`title:
  ''` still sets `displayHeaderFooter: true` with an empty header span);
  compute `hasFooter` from non-empty escaped text; build
  `displayHeaderFooter`/templates per the decision table (default print object
  identical when all off; header template independent; footer alone
  `templateSpan(escapedFooter)`; page numbers alone exact existing
  `templateSpan` string; both flex full-width 8px row with escaped text left
  `min-width:0`/`overflow-wrap:anywhere` and unbreakable
  `pageNumber`/`totalPages` right `flex:none`/`white-space:nowrap`; empty
  templates via `templateSpan('')` when another chrome option enables
  displayHeaderFooter); preserve landed sibling options in `PdfOptions`/print
  options (`paper?: { widthMm: number; heightMm: number }`, 30–5000 mm/two-
  decimal validation, format conflict and width/height mm mapping without
  `format`); no catalog, client, CSS, report or dependency change. Verify
  `npx vitest run test/pdf/pdf-footer.test.ts
  test/pdf/pdf-header-s18.test.ts test/pdf/pdf-format-s17.test.ts
  test/pdf/pdf.test.ts test/pdf/pdf-paper.test.ts` plus landed sibling PDF tests
  green and existing S18 header outputs unchanged.
- [x] 3.2 Implement CLI plumbing in `src/cli/args.ts`, `src/cli/options.ts`,
  `src/cli/plan.ts`, `src/cli/execute.ts` and the help line in `src/cli.ts`
  per design D1/D4 (max 2 h): string `pdf-footer`; `CliOptions.pdfFooter` and
  `CliPlan.pdfFooter` optional fields set only when present including empty;
  `--pdf-footer requires --pdf` presence check next to the other PDF option
  checks before reads/writes; inspect the `writePdf` guard at
  `src/cli/execute.ts:210-218` (now including `paper === undefined`) and make
  it test `footer !== undefined` (equivalent to adding `footer === undefined` to
  the default/undefined-options condition) so a present footer (including `''`)
  builds options and forwards `footer` (no truthy check), keeping default
  options/`undefined` when no flag is present; preserve landed sibling CLI
  options/order (`--pdf-paper` help line immediately after `--pdf-format`,
  paper validation/conflict, `pdfPaper` plan forwarding); leave
  `src/cli/capabilities.ts`, `parseMetadata`, `--title` and all output/order
  logic untouched. Verify `npx vitest run
  test/cli/pdf-footer-cli.test.ts test/cli/pdf-header-cli-s18.test.ts
  test/cli/pdf-format-cli-s17.test.ts test/cli/cli-pdf.test.ts
  test/cli/cli-plan.test.ts test/cli/cli-plan-options.test.ts` plus landed
  sibling CLI tests (`test/cli/pdf-paper-cli.test.ts`) green (re-pin help only
  in 4.2 where needed).
- [x] 3.3 Verify capabilities stays schema-1 byte-identical and update its
  add-only guard tests (max 1 h): do not edit `src/cli/capabilities.ts`; in
  `test/cli/capabilities.test.ts` add `--pdf-footer` to capabilities rejection
  and help assertions while keeping output structure, per-output keys, byte/SHA
  pins and omission checks; keep capability pins in
  `test/cli/cli-attachment-roots.test.ts`,
  `test/docs/pdf-format-docs-s17.test.ts`,
  `test/docs/pdf-header-docs-s18.test.ts` and
  `test/docs/agent-interface-docs.test.ts` equal to the measured pre-change
  baseline. Run those focused tests green.
- [x] 3.4 Add the declaration guard in `test/tooling/package-pdf.test.ts` (or
  the appropriate existing PDF package test) asserting `PdfOptions.footer?:
  string` appears in `dist/pdf.d.ts` (beside landed `PdfOptions.paper`), that
  `dist/index.d.ts` re-exports `PdfOptions` by name and stays byte-identical,
  and the `renderPdf` root export, without weakening existing checks (max 1 h);
  run `npx vitest run test/tooling/package-pdf.test.ts` green.
- [x] 3.5 Run the focused Chromium PDF e2e tests and existing PDF e2e suite
  (max 2 h): `npx playwright test test/e2e/pdf-footer.spec.ts
  --project=chromium` and `npx playwright test test/e2e/pdf.spec.ts
  --project=chromium` (plus landed `test/e2e/pdf-paper.spec.ts` stays green)
  green; inspect generated PDFs (not committed) for footer text, page numbers,
  A4/Letter box, custom paper box when composed and no path/date/URL leak; run
  focused unit/CLI/docs suites (`npx vitest run test/pdf test/cli/pdf-footer-cli.test.ts
  test/docs/pdf-footer-docs.test.ts`) and confirm unchanged report/default
  pins; commit conventional slice(s) referencing the change/issue after
  `npm run hygiene`, without `Co-authored-by` or local artifacts.

## 4. Documentation and intentional pin updates

- [x] 4.1 Update current-state docs per design D4 (max 2 h), rebasing on
  landed sibling PDF options and removing stale custom-footer-absent wording
  while preserving landed custom-paper wording: `docs/PDF.md` (example
  `--pdf-footer "Confidential – nightly build"`; What the PDF contains
  header/footer paragraph including literal/escaped/capped footer, no browser
  chrome, header-vs-footer empty-enablement difference; CLI contract bullet
  with default/off, `--pdf` requirement/exit 2, sanitization/escaping/cap,
  literal no placeholders, composition template guarantee (text left/wrapping,
  page numbers unbroken right), empty off, unchanged default print options/
  fake-engine bytes, value-bearing help/version precedence and bare missing-
  value exit 2; API table row `footer` beside landed `paper` +
  validation/composition; Security footer sanitization/escaping/no network;
  Limits remove B-022 open wording and note long/wide/narrow-paper
  wrapping/clipping accepted limit while keeping B-030 resolved);
  `docs/AGENT-INTERFACE.md` (PDF examples/bullets, `PdfOptions`/`renderPdf`
  footer paragraph, PDF option table row ~line 1174, `--capabilities` modifier
  list adds `--pdf-footer` beside `--pdf-paper`, stated not enumerated);
  `docs/LIMITATIONS.md` Print and PDF row add opt-in footer text (API `footer`),
  layout/narrow-paper clipping accepted limit and remove custom-footer absent
  wording while preserving landed paper contract; `docs/PRODUCT.md` PDF export
  bullet (remove B-022 deferred wording, keep B-030 resolved);
  `docs/ARCHITECTURE.md` PDF module/template description;
  `docs/COMPATIBILITY.md` PDF sentence; `SECURITY.md` PDF footer escaping/no
  network; `README.md` PDF paragraph; `llms.txt` (~line 125 remove "custom
  footer text" and list footer while preserving landed paper wording);
  `docs/README.md` (~line 17 PDF list adds `--pdf-footer` beside
  `--pdf-paper`); `docs/AGENT-SNIPPET.md` PDF sentence; `docs/CI.md` (~lines
  549-554 add opt-in footer, CI bytes unchanged); `DESIGN.md` PDF
  bullet/template list; `docs/adr/0007-optional-pdf-engine.md` (~lines 84-90
  current resolution status for B-022 and sibling paper status, preserving the
  historical slice-1 decision context); `docs/CHANGELOG.md` `[Unreleased]`
  entry only (do not touch historical sections); `docs/BACKLOG.md` mark B-022
  resolved with this change/evidence and update its row/stale "remains open
  under B-022" references without touching sibling rows. Check `docs/I18N.md`
  (no catalog key added; update only if stale) and `GLOSSARY.md` for stale
  PDF/footer wording. Stale-wording tests assert current docs only and never
  inspect historical `docs/CHANGELOG.md` sections or `docs/research/**`.
  Verify `test/docs/pdf-footer-docs.test.ts` plus existing doc tests
  (`pdf-header-docs-s18`, `pdf-format-docs-s17`, `pdf-paper-docs`, `agent-interface-docs`,
  capability/index/ci/gate doc tests) green; fix only stale assertions to
  approved behavior and never weaken unrelated guards.
- [x] 4.2 Update intentional help/doc pins (max 1 h) after rebasing on landed
  sibling help text: re-pin only `--help` and bare usage in
  `test/cli/cli-equivalence.test.ts` to the measured new bytes/SHA-256;
  update `test/cli/cli-pdf.test.ts` help assertions to include `--pdf-footer`
  while preserving landed sibling help lines including `--pdf-paper`
  immediately after `--pdf-format` (place `--pdf-footer <text>` after the
  `--pdf-page-numbers` line, not between format and paper) and keeping existing
  help assertions; keep `--capabilities` and `--version` pins and capability
  bytes/SHA equal to the measured pre-change baseline in
  `cli-equivalence.test.ts`, `cli-attachment-roots.test.ts`,
  `capabilities.test.ts`, `pdf-format-docs-s17.test.ts`,
  `pdf-header-docs-s18.test.ts` and `agent-interface-docs.test.ts`; verify the
  `docs/AGENT-INTERFACE.md` capability JSON block stays byte-equal to
  `capabilitiesJson()`. Run the focused doc/CLI tests green.
- [x] 4.3 Build and re-pin parity per the test-infrastructure delta (max 2 h):
  from the recorded measured pre-change baseline (post-`pdf-paper-size` at
  `64cd87d`), run `npm run build`, then `npm run parity:update --
  "--baseline=<coordinator-approved label>"` via npm (never invoke the script
  directly on Windows). Use the coordinator-approved label keeping `2b57000`
  and `0.9.0` tokens and rebased on landed siblings; candidate pattern:
  `--baseline=pdf-footer-text over pdf-paper custom paper on 0.10.0 release on
  0.9.0 baseline 2b57000`. Inspect the `test/fixtures/build/parity.json` diff
  to confirm only expected declaration hashes (`dist/pdf.d.ts` declaring
  `paper` from landed sibling and `footer?: string` measured,
  `dist/cli/args.d.ts`/`options.d.ts`/`plan.d.ts` measured, plus landed sibling
  declaration hashes preserved), manifest hash, measured bundle
  `preChangeBytes`/ceilings (floor(preChangeBytes * 1.02), never manually
  raised), baseline label and help-driven changes appear; update
  `test/tooling/build-parity.test.ts` (`EXPECTED_MANIFEST_SHA256`,
  `expectedPreChangeBytes`; keep `EXPECTED_PUBLIC_HASHES` equal to the
  measured baseline; `dist/index.d.ts` re-exports `PdfOptions` by name and
  stays byte-identical), `test/report/display-uri-hardening-s9.test.ts`
  (manifest prefix, bundle ceilings; report/public/declaration prefixes equal
  measured baseline; in place, line-neutral at 2,069 lines) and
  `test/tooling/report-surfaces.test.ts` only where measured; verify
  `dist/pdf.d.ts` declares `PdfOptions.paper` and `PdfOptions.footer?: string`,
  declaration/dist/tarball counts equal the measured baseline
  (83/90/106), no new source/dist/tarball file exists, and landed sibling pins
  are preserved. Run `npx vitest run test/tooling/build-parity.test.ts
  test/report/display-uri-hardening-s9.test.ts
  test/tooling/report-surfaces.test.ts
  test/render/render-characterization.test.ts` green.
- [x] 4.4 Verify packaging and dependency surface unchanged (max 1 h): run
  `npm run package:check`; `git diff --exit-code package.json package-lock.json
  THIRD-PARTY-NOTICES.md` (no new dependency; design records built-ins/shared
  helpers cover the feature, so no dependency approval is needed); confirm no
  new source/test root files, no generated/local artifacts tracked and no
  catalog/client/CSS changes; record measured numbers in
  `openspec/changes/pdf-footer-text/evidence.md`.

## 5. Gate, host validation, reviews and final evidence

- [x] 5.1 Run the full gate in the foreground (max 2 h): `npm run hygiene`,
  `npm run check` (includes i18n check, assets regeneration, typecheck, lint,
  dead-code/knip, unit tests, build) and `npm run test:e2e` (Chromium, Firefox
  and WebKit at 320/390/768/1024/1440 px plus 320 px at 200 % text zoom; PDF
  specs run on Chromium and skip other engines as existing). Record test
  counts, bundle sizes/headroom, capabilities bytes/SHA unchanged relative to
  the measured pre-change baseline, new help bytes/SHA, declaration/dist/
  tarball counts, default hashes (print options + deterministic fake-engine
  bytes; Chromium e2e compares text/page shape, not raw PDF hashes) and PDF
  e2e results in `evidence.md`.
- [x] 5.2 Run the required DROP-IN PDF host-row checks (max 2 h): because
  print/PDF changes, run `docs/DROP-IN-VALIDATION.md` row 1–5 PDF checks on the
  built `dist/cli.js` with the pinned host inputs per protocol (reuse pinned
  host artifacts; host suites/Maven/Docker need not be re-run unless artifacts
  changed), rebased on landed sibling PDF options/checks: default `--pdf`,
  `--pdf-footer "Confidential Host <PDF>"` alone, with `--pdf-header
  --pdf-page-numbers`, A4 and Letter (`--pdf-format letter`), a landed
  `--pdf-paper` narrow variant (for example `30x150`), and a German locale
  variant where useful; verify MediaBox/12 mm insets, footer text on every
  page, `N/M` page numbers with page numbers enabled, preserved
  screenshots, no `about:blank`/URL/date/local path/browser `Page N of M`, no
  temp files, default report/JSON bytes unchanged; inspect realistic long
  footer text on A4/Letter and the landed narrow paper variant, recording
  wrapping/clipping as an accepted limit, not an overlap-free claim. Record
  host pins and PASS/exception results in BOTH `evidence.md` and a new host-row
  record in `docs/DROP-IN-VALIDATION.md` (a red host blocks and needs a written
  approved exception). Run CMP parity comparison (official Cucumber HTML
  formatter first, then MCHR, Allure and Playwright) for PDF footer/print
  behavior and path-leak posture per `docs/agents/review.md`; record findings
  and file durable follow-ups per issue-tracker.
- [x] 5.3 Run the blind review batch on spec + diff (max 2 h): SCR, CR, DAR,
  STR plus triggered SEC (footer template injection/escaping, placeholder
  non-expansion, no URL/date/path/network), UXR (footer text/page-number
  composition, template guarantee vs long/wide/landed narrow-paper wrapping/
  clipping, readability on A4/Letter and narrow custom paper) and CMP
  (user-facing PDF parity); record ILA not triggered (no catalog key or UI copy;
  literal footer text same in every locale) and PSA not triggered (no
  prompts/skills). Record the PCA trigger decision (tiny static template
  change, no hot path/streaming/memory impact; run PCA if the counter reaches
  3) rather than dropping it silently. A FAIL spawns a separate fixer worker
  (not the implementer of record); the coordinator re-runs `npm run hygiene`,
  `npm run check` and `npm run test:e2e` and re-reviews until all PASS; record
  verdicts in `evidence.md`. Never weaken tests/pins to fix a finding.
- [x] 5.4 Final contract, rebase and evidence check (max 1 h): `openspec
  validate pdf-footer-text --strict` exits 0 with zero warnings and `openspec
  validate --specs` reports no new warnings or failures. Before archive,
  re-check the rebased MODIFIED requirement blocks, docs/help text and parity
  pins against all landed siblings (landed `pdf-paper-size` and any later
  landed sibling in the canonical order), asserting every landed sibling option
  and status is preserved, no stale custom-paper-absent or only-deviations
  claim remains, and the `test/fixtures/build/parity.json` baseline string
  keeps `0.9.0` and `2b57000` plus the coordinator-approved label; record the
  check in `evidence.md`. Update the tracking issue and B-022 evidence; create
  one logical conventional commit (or per-slice commits) referencing the
  change/issue with no generated/local artifacts, local paths, model names or
  `Co-authored-by`; confirm `git status` clean.

## Workflow follow-up

- Coordinator closes the tracking issue and archives `pdf-footer-text` only
  after explicit user approval and the task 5.4 pre-archive rebase check; never
  archive a delta that drops a landed sibling option. Workers never close
  issues, merge, archive, tag, stage or publish.
- The next release (0.11.0 "PDF delivery controls") remains unversioned in this
  change; version bump, changelog heading, release host matrix, tag,
  stage/publish and any GitHub release require explicit per-version user
  approval.
