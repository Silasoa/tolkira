# Proposal

## Why

B-027 (Tagged PDF/accessibility) is the remaining open tagged-output slice of
the opt-in PDF export. Tolkira 0.10.0 was released on 2026-12-31 and the PDF
path still produces untagged Chromium output. Users with an accessibility or
compliance requirement need a PDF with structure tags, but Tolkira's current PDF
contract has no option for that. Playwright Chromium `page.pdf` already exposes a
boolean `tagged` option (verified in the installed `playwright-core` 1.66.1
types and runtime, and in `playwright-core` 1.65.1 types within the declared
peer range); it maps to Chromium's `generateTaggedPDF` print parameter. This
change adds opt-in tagged output through that existing engine option, without
changing default PDF print options or deterministic fake/mocked default bytes
(real Chromium is compared by shape, markers, pages, MediaBox, text and images
rather than cross-run hashes) and without changing report HTML markup or
dependencies.

This is a best-effort tagged output feature, not a PDF/UA, WCAG or other
accessibility compliance claim. Chromium's generated tags do not guarantee
complete or correct reading order, alt text, tables, links, attachments or
screen-reader behavior, and manual validation remains required. Chromium
structure markers are expected on supported Playwright/Chromium versions; an
engine that accepts but ignores `tagged` is not detected at runtime, and
Tolkira does not parse or validate the PDF structure.

Canonical 0.11.0 PDF-delivery order for all six sibling changes:
`pdf-paper-size` -> `pdf-footer-text` -> `pdf-size-warning` ->
`pdf-os-sandbox` -> `tagged-pdf` (this change) -> `email-default-wrap`,
never concurrent; all pin-changing changes are sequential. The four preceding
PDF siblings (`pdf-paper-size`, `pdf-footer-text`, `pdf-size-warning`,
`pdf-os-sandbox`) landed in that order before this prep; this change's MODIFIED
requirements, docs/help references and parity prose are rebased on their landed
state at prep HEAD `1c504ff`, preserving every landed sibling option/behavior/
status and never archiving a delta that drops one. The option list and delta
stay additive for `email-default-wrap`; the pre-archive gate re-inspects the
landed state before archive.

Tracking issue: prep prepared one B-027 tracking issue draft (title, labels,
scope, acceptance criteria and file surface; not posted). B-027 is tracked in
`docs/BACKLOG.md`; issue #13 is closed provenance for the PDF work. An
independent IR review and a GitHub tracking issue are required before
implementation per `docs/agents/review.md` and `docs/agents/issue-tracker.md`.
The maintainer approved all six 0.11.0 "PDF delivery controls" specs on
2027-01-01 (card `spec-approval-011`, "Alle 6 Specs freigeben (Empfohlen)");
the coordinator runs IR and posts the tracking issue.

## What Changes

- Add the opt-in CLI flag `--pdf-tagged` (boolean, off by default, requires
  `--pdf`). Invalid values, `=value` forms, use without `--pdf` and use with
  `--capabilities` exit 2 before any input read or output write. `--help` adds
  one aligned short line after the landed sibling PDF flags (`--pdf-sandbox`
  last) containing only flag, off/default, `--pdf` requirement, Chromium
  best-effort structure and no compliance claim; the full non-claim set belongs
  in the primary docs, and every landed sibling help line and the `--max-size`
  line stay intact in existing order. `--capabilities` stays schema 1
  byte-identical (1,464 B / `fa405b04…` at prep baseline, schema-1 JSON block
  in `docs/AGENT-INTERFACE.md` byte-equal, `defaults.reportWarnMb: 10`
  documented as the shared default for report HTML and PDF warnings) and does
  not enumerate the modifier; `--capabilities --pdf-tagged` exits 2 with the
  capabilities-alone message while landed `--capabilities --pdf-paper`,
  `--pdf-footer x`/`=`, `--pdf-sandbox` and `--max-size 5` rejections stay.
- Add `PdfOptions.tagged?: boolean` (default `false`) to the public API. A
  defined non-boolean value is validated after landed `chromiumSandbox` and
  before engine import/launch, rejecting with an error naming `tagged`; landed
  option defaults stay unchanged (`title?` default `Tolkira report`, ignored
  without `header`; `paper`, `footer`, `chromiumSandbox` as landed). When
  enabled, the CLI and API pass Chromium `page.pdf`'s
  `tagged: true`; when omitted or `false`, they pass no `tagged` property and
  the existing print options and default PDF output stay unchanged (identical
  fake/mocked engine bytes and print options; real Chromium compared by shape,
  markers, pages, MediaBox, text and images, not cross-run hashes). Landed
  sibling API options keep their validation, defaults and mappings: `paper?`
  (30–5000 mm, up to two decimals, conflict with `format`, width/height mm
  without `format`, orientation follows width × height), `footer?` (literal
  string, sanitize/cap/escape, empty/sanitized-empty off), `chromiumSandbox?`
  (boolean default `false`, `true` launches once with the OS sandbox and no
  fallback) and header/page-number/timeout behavior.
- Produce Chromium's best-effort tagged PDF structure when enabled on supported
  Playwright/Chromium versions: the output carries `/StructTreeRoot`,
  `/MarkInfo` with `/Marked true`, `/StructParents`/`/ParentTree` entries and
  `/StructElem` elements, and keeps the same page count, MediaBox, extracted
  text and embedded images as the untagged output for the same HTML and engine.
  Tagged output composes with landed sibling PDF options: `--pdf-paper`/`paper`
  (30–5000 mm, up to two decimals, `format` conflict, orientation follows
  width × height, narrow 30 mm = 6 mm content box limit), `--pdf-footer`/`footer`
  (literal sanitized/escaped/capped text with literal caller-text caveat and no
  path redaction, centered alone or one 12 mm-inset left/right flex row with
  page numbers, long/wide/narrow wrapping/clipping accepted limit),
  `--pdf-sandbox`/`chromiumSandbox` (default unsandboxed
  `chromiumSandbox: false`/`--no-sandbox`; opt-in OS sandbox launch once with no
  silent fallback, root/container limits, verified non-root Linux path uses
  unprivileged user namespaces with a permitting runtime/seccomp policy, no
  SUID helper is shipped or documented as available, Windows/macOS use their OS
  sandbox) and the CLI-only advisory PDF size warning sharing `--max-size`
  (default 10 MB, strict-above exact bytes, one-decimal MiB-as-MB display,
  plain English stderr line in every locale, post-write after the report HTML
  warning and before the skipped-attachment warning, email/history failures
  suppress it while later `--ci-out`/index/manifest failures occur after it,
  silent byte-returning `renderPdf`, no hard cap/abort/discard/compression/
  streaming). It also composes with `--pdf-format`, `--pdf-header`,
  `--pdf-page-numbers`, `--pdf-timeout`, `--locale` and the other outputs,
  preserving the 12 mm `@page` margins/insets. Larger tagged PDFs can trigger
  the landed advisory size warning on a successful CLI write; no new cap,
  compression or fallback is added. If Chromium rejects the tagged print, the
  render fails under the existing PDF failure rules with no silent fallback to
  an untagged PDF. An engine that accepts but ignores `tagged` is not detected
  or validated at runtime.
- Keep tagging a PDF print option only: default report HTML markup and bytes,
  CSS, client script, catalogs and all non-PDF outputs stay unchanged. If a
  proven report-markup semantic defect is found, it is recorded as a separate
  follow-up rather than bundled into this change.
- Update the canonical current docs (including `llms.txt`, `docs/PDF.md`,
  `docs/LIMITATIONS.md`, `docs/AGENT-INTERFACE.md`, README, docs/README,
  AGENT-SNIPPET, PRODUCT, ARCHITECTURE, DESIGN, COMPATIBILITY, ADR 0007,
  BACKLOG, DROP-IN-VALIDATION, GLOSSARY and the `[Unreleased]` changelog entry)
  to state exactly what is and is not guaranteed. The full non-claim set
  (reading order, alt text, headings/lists/tables/links/attachments,
  screen-reader behavior, report HTML not remediated, manual validation
  required) lives in `docs/PDF.md`, `docs/LIMITATIONS.md` and
  `docs/AGENT-INTERFACE.md`; `--help` stays the short line above. Docs checks
  exclude historical `docs/CHANGELOG.md` sections and `docs/research/**`. The
  change evidence records a manual reading-order/screen-reader spot-check at
  gate time with named host, supported engine version, reader/tool and limits.
  Landed sibling docs facts/statuses (`--pdf-paper`/`paper`, `--pdf-footer`/
  `footer` incl. 12 mm inset/literal caveat/narrow facts, shared `--max-size`/
  ordered warning/API silent/English, `--pdf-sandbox`/`chromiumSandbox`
  verified user namespaces/no SUID helper, `--capabilities` byte-identity/
  rejections/`reportWarnMb` shared prose and resolved B-022/B-028/B-029/B-030)
  are preserved, not reopened or claimed absent; a stale-claim scan finds no
  absence claims for landed siblings.
- In the branch, `docs/BACKLOG.md` records B-027 resolved with this change and
  evidence, and `docs/PRODUCT.md` removes B-027 from its deferred list; workers
  do not merge or close issues, and the coordinator updates the tracking issue
  and archives after merge/approval. Landed sibling resolved statuses
  (B-022/B-028/B-029/B-030 and their options) are preserved, not reopened or
  claimed absent.
- Re-pin only measured surfaces: internal declarations and parity
  manifest/bundle baselines for the new API field and CLI plumbing, the
  intentional short `--help` and bare-usage byte pins, and docs/pin tests
  covering the new flag. Rebase and re-label/re-pin the parity baseline if a
  sibling landed first; update `test/report/display-uri-hardening-s9.test.ts`
  line-neutrally at its 2069/2069 `overLimit` ceiling. Public declarations,
  default report/CSS/client/summary/CI/email/history/manifest/index/capabilities/
  version outputs and existing/landed PDF defaults stay unchanged relative to
  the measured baseline.
- Verification covers unit API tests, CLI tests, Chromium-only e2e
  marker/parity tests on supported versions, default-untagged absence,
  docs/help/canonical-surface guard tests (including `llms.txt`), a required
  manual reading-order/screen-reader evidence task, the relevant DROP-IN PDF
  host row, and blind reviews SCR/CR/DAR plus triggered STR/SEC/PCA/CMP and a
  recorded UXR trigger decision covering the review protocol's print scope or
  an explicit structure-only/visual-parity rationale.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pdf-export`: ADDED `Add opt-in tagged PDF output` and `State tagged PDF
  limits and manual validation`; MODIFIED `Generate an opt-in PDF`, `Keep the
  PDF A4 and header-free` and `Keep the PDF API small`, rebased additively on
  landed siblings (`paper`, `footer` incl. 12 mm inset/literal caveat/narrow
  facts, `chromiumSandbox` incl. default false/no fallback/verified user
  namespaces/no SUID helper, advisory PDF size warning shared `--max-size`/
  post-write order/API silent/English) for the opt-in tagged option,
  marker/parity behavior, failure rules and API option.
- `cli-api`: ADDED `Add the tagged PDF option` for flag validation, short help,
  `--capabilities` byte identity/`reportWarnMb` shared prose/rejections and
  composition; MODIFIED `Expose renderPdf` for `tagged?: boolean` validation
  and CLI/API parity, and MODIFIED `Keep default outputs and opt-in boundaries`
  for the additive opt-in inventory including `--pdf-tagged` alongside landed
  `--pdf-paper`, `--pdf-footer`, `--pdf-sandbox` and future additive sibling
  `email-default-wrap` (no new CLI flag or API option), preserving landed
  sibling options/statuses.
- `test-infrastructure`: ADDED `Pin tagged PDF declarations and parity surfaces`
  for declaration/parity pin rules, line-neutral display-URI pin updates and
  the pre-implementation/pre-archive sibling rebase gate.

## Impact

- Code: `src/pdf.ts`, `src/cli/args.ts`, `src/cli/options.ts`,
  `src/cli/plan.ts`, `src/cli/execute.ts` and the help line in `src/cli.ts`.
  `src/cli/capabilities.ts`, report renderers, CSS, client script, catalogs and
  locale files are unchanged. Shared files have a single writer at a time; see
  `design.md` and `tasks.md`.
- Tests: new `test/pdf/pdf-tagged.test.ts`, `test/cli/pdf-tagged-cli.test.ts`,
  `test/docs/pdf-tagged-docs.test.ts` and `test/e2e/pdf-tagged.spec.ts`, plus a
  small `writePdf` option extension in `test/e2e/helpers.ts`; new
  `specs/test-infrastructure/spec.md`; intentional updates only to
  `test/cli/cli-equivalence.test.ts` help/usage pins,
  `test/cli/capabilities.test.ts` rejection/help assertions, build-parity pin
  files where measured (line-neutral at `display-uri-hardening-s9` 2069/2069
  overLimit), existing option-key/declaration guards
  `test/pdf/pdf-sandbox.test.ts` and `test/pdf/pdf-size-warning-api.test.ts`
  (append `tagged` after `chromiumSandbox` in interface order to each
  `PDF_OPTION_KEYS`; keep sibling-presence/chromiumSandbox and no size/warning
  option assertions intact, plus measured `dist/pdf.d.ts`/manifest hashes in
  the size-warning API test), and docs tests where stale absence claims change.
  Docs tests check the canonical current-doc surfaces including packed
  `llms.txt` and exclude historical `docs/CHANGELOG.md` sections and
  `docs/research/**`.
- Byte/parity impact: relative to the measured pre-change baseline at
  implementation start after landed sibling changes, default report HTML, CSS,
  client script, summary, CI, email, PDF defaults (landed sibling options
  preserved), history, manifest, index, capabilities, version and public
  declarations stay unchanged. `dist/pdf.d.ts`, measured CLI declarations, the
  declaration manifest and measured bundle sizes change intentionally and are
  re-pinned under the existing +2% bundle rule with a re-labeled baseline if a
  sibling landed first. No new runtime or dev dependency, no new source/dist/
  tarball file, no catalog key and no schema bump.
- Docs: canonical current surfaces that list PDF flags or facts —
  `docs/PDF.md`, `docs/LIMITATIONS.md`, `docs/AGENT-INTERFACE.md`, `README.md`,
  `llms.txt` (packed; PDF index/rules sections, lines 34–42 and 117–142 at
  prep HEAD `1c504ff`; locate by content/tokens or recompute after sibling
  edits), `docs/README.md`,
  `docs/CI.md`, `docs/AGENT-SNIPPET.md`, `docs/PRODUCT.md`,
  `docs/ARCHITECTURE.md` (append `[--pdf-tagged]` immediately after
  `[--pdf-sandbox]` in the synopsis/option lists and update the src/pdf
  description), `DESIGN.md`, `docs/COMPATIBILITY.md`,
  `docs/adr/0007-optional-pdf-engine.md`, `docs/BACKLOG.md` (resolve the
  current B-027 open-work row and PDF-slice paragraph with this change and
  evidence; preserve landed sibling statuses and the historical B-019 PDF
  engine record; no stale paired-open B-027/B-029 claim),
  `docs/DROP-IN-VALIDATION.md` (PDF host-row evidence), `GLOSSARY.md` (checked;
  update only if a shared term is added), `docs/CHANGELOG.md` `[Unreleased]`
  only. Historical changelog sections and `docs/research/**` are excluded.
- Governance/sequence: maintainer approved all six 0.11.0 "PDF delivery
  controls" specs on 2027-01-01 (card `spec-approval-011`, "Alle 6 Specs
  freigeben (Empfohlen)"). This change's contract is rebased on the four landed
  preceding PDF siblings at prep HEAD `1c504ff`; no tagged-pdf production code
  exists yet. Implementation starts only after the tracking issue/IR, the
  rebased PIR + DXR review PASS, TDD-Red then implementer in the canonical
  sequential order (fifth, before `email-default-wrap`); never run
  parity/report-pin-changing changes concurrently. Workers commit locally only
  and never push, tag, stage, archive or publish; release approval is per
  version; B-027 is recorded resolved in the branch and the coordinator updates
  the issue/archive after merge.

## Out of Scope (Non-goals)

- PDF/UA, WCAG, Section 508, Matterhorn or any other accessibility compliance
  certification, conformance claim or validator gate.
- Guaranteeing complete or correct reading order, alt text, headings, lists,
  tables, links, form semantics, language tags, attachments or screen-reader
  behavior.
- Automatic report HTML markup remediation, accessibility refactor or changes
  to default report markup/CSS/client/catalogs; a proven semantic defect is a
  separate follow-up.
- PDF outlines/bookmarks: Playwright 1.66.1 exposes `outline?: boolean`
  (`generateDocumentOutline`), but Tolkira does not expose or use it (out of
  scope, default false; Playwright's outline/`generateDocumentOutline` stays
  unused/unset), tagged email, browser-print tagging or PDF post-processing.
- Any change to or regression of landed sibling PDF options: custom paper
  (`--pdf-paper`/`paper`: 30–5000 mm, two decimals, `format` conflict,
  orientation follows width × height, narrow 30 mm = 6 mm content box),
  footer text (`--pdf-footer`/`footer`: literal sanitized/escaped/capped text
  with literal caller-text caveat/no path redaction, centered alone, 12 mm-inset
  combined row with page numbers, long/wide/narrow wrapping/clipping accepted
  limit), the shared `--max-size` CLI-only advisory PDF size warning (default
  10 MB, strict-above, ordered post-write after report HTML warning and before
  skipped-attachment warning, plain English in every locale, silent `renderPdf`,
  unchanged bytes/stdout/exit, `reportWarnMb` shared default prose), or the
  opt-in Chromium OS sandbox (`--pdf-sandbox`/`chromiumSandbox`: default
  `false`/`--no-sandbox`, launch once with OS sandbox and no silent fallback,
  root/container limits, verified non-root Linux path uses unprivileged user
  namespaces with a permitting policy, no SUID helper is shipped or documented
  as available, Windows/macOS use their OS sandbox). Hard size cap, abort,
  discard, compression and streaming remain unsupported and are not added;
  B-022, B-028 (advisory slice), B-029 and B-030 are preserved as landed
  sibling statuses, not reopened. `--capabilities` rejects
  `--pdf-tagged` while keeping landed rejection behavior. No named landscape
  option, other reporter templates or custom Gherkin renderer work.
- New runtime/dev dependencies; `--capabilities` schema bump; new locales or
  catalog keys; default-output byte changes; version bump, changelog release
  heading, tag, stage or publish.
