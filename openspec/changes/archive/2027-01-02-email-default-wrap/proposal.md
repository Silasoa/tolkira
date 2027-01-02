# Proposal

## Why

B-099 records a pre-existing layout defect in the default email summary: with
`--locale de` and no opt-in metadata block, the failed-scenario section heading
`Fehlgeschlagene Szenarien` overflows a 320 px viewport at 200 % text under
DejaVu/Linux glyph metrics because the unbreakable word `Fehlgeschlagene` is
wider than the email card. The opt-in metadata work (`email-metadata`, B-025,
merged as `363a083` for 0.10.0) added `h2{overflow-wrap:anywhere}` only when a
metadata block rendered, so emails rendering a non-empty metadata block no
longer overflow but the metadata-free default email still does. The metadata
change deliberately left the default overflow open because default-email bytes
were pinned.

The 0.10.0 release shipped on 2026-12-31. B-099 sits in the open-work table
with the trigger "next intentional default email byte change or email shell
change; then wrap the shared failed-section h2 for all emails and re-pin the
default emails". The maintainer approved activating that trigger on 2027-01-01
as part of all six 0.11.0 "PDF delivery controls" specs (card
`spec-approval-011`, "Alle 6 Specs freigeben (Empfohlen)"), so B-099 is included
in the approved 0.11.0 scope. **Approved product rule:** activate the trigger
now and include B-099 in the 0.11.0 batch by adding the shared heading wrap rule
to every email (all locales, metadata on or off), accepting one deliberate
default-email byte change of about 27 bytes per metadata-free email; emails
that render a non-empty metadata block stay byte-identical. The approval was
recorded before any production code; no production code existed at approval.

No remote tracking issue exists yet for B-099 (the backlog row's Issue column
is `—`). IR review and a remote issue are optional: the coordinator may open
one after an IR review if desired, or record the no-remote decision in change
evidence and proceed with this change alone. This is not blocking after spec
approval.

## What Changes

- Wrap the failed-scenario heading in every rendered email: add the shared
  `h2{overflow-wrap:anywhere}` rule to the base email stylesheet so the German
  `Fehlgeschlagene Szenarien` heading wraps at 320 px and 200 % text in
  metadata-free default emails as well as emails with a rendered non-empty
  metadata block, metadata off/empty/omitted, all-passed and no-failed-section
  or empty-run emails. Replace the metadata-only conditional emission of the
  same rule so emails rendering a non-empty metadata block keep one rule and
  their existing style behavior.
- Accept the intentional default-email byte change: metadata-free, metadata-off
  and empty/omitted-metadata emails gain only the shared rule (about 27 UTF-8
  bytes; exact bytes, default-email sizes and SHA-256 pins and parity bundle
  sizes are measured during implementation and recorded in change evidence).
  Emails that render a non-empty metadata block stay byte-identical for the
  same summary, options and clock. Re-pin only measured default-email pins and
  measured bundle/parity values; no other email content, layout, option or
  behavior changes.
- Prove the fix with tests: new browser coverage renders the German
  metadata-free default email at 320 px with 200 % text and deterministic
  wide/DejaVu-like font metrics, fails on the pre-change tree and passes after
  the fix on Chromium, Firefox and WebKit; new unit/inline HTML assertions cover
  English and German, failed/all-passed/empty runs and metadata on/off/empty,
  require exactly one heading wrap rule with no duplicate or conflicting rule,
  and prove emails rendering a non-empty metadata block stay byte-identical
  while metadata-free/off/empty emails differ from baseline only by the added
  rule.
- Update current docs and backlog: resolve B-099 in `docs/BACKLOG.md` (remove
  the open row and trigger, add a resolved entry with evidence links and keep
  historical/archive links), update `docs/EMAIL.md`, `docs/AGENT-INTERFACE.md`,
  `docs/PRODUCT.md`, `docs/LIMITATIONS.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`,
  `README.md` and other canonical current docs where default-email byte or wrap
  claims are stated, and add an `[Unreleased]` changelog entry. Do not rewrite
  archived change evidence, `docs/research/**` or released historical notes;
  append a new email host-row check to `docs/DROP-IN-VALIDATION.md`.
- Keep everything else unchanged: no new catalog key, CLI flag, API option,
  schema version or dependency; `--capabilities`, `--help`, `--version`, JSON
  summary, CI text, HTML report, PDF, history, manifest, index, client script,
  report CSS, goldens and generated catalogs stay byte-identical to the
  measured pre-change baseline. The landed sibling PDF options and outputs
  (`--pdf-paper`, `--pdf-footer`, the shared `--max-size` advisory PDF
  warning, `--pdf-sandbox`, `--pdf-tagged`) and resolved B-022/B-028/B-029/
  B-030/B-027 backlog entries stay unchanged. The metadata email feature stays
  functionally unchanged, the email stays inline-only/offline, and no new font
  or asset is added.
- Sequence and landed-sibling rebase: all six 0.11.0 pin-changing changes run
  strictly sequentially in the canonical order `pdf-paper-size` ->
  `pdf-footer-text` -> `pdf-size-warning` -> `pdf-os-sandbox` -> `tagged-pdf` ->
  `email-default-wrap` (this change last; independent surfaces but shared
  parity bundle pins), never concurrent. All five preceding siblings landed on
  `main` at HEAD `ef5634e` (clean tree) with their options, behavior, docs and
  resolved backlog entries preserved: paper bounds and narrow 6 mm content box,
  literal footer/12 mm inset/narrow limits, shared `--max-size` advisory
  ordered warning/English/API-silent/`reportWarnMb`, sandbox default false/no
  fallback/verified user namespaces/no SUID helper, and tagged default off/no
  outline/no PDF-UA-WCAG claim/size growth/reading-order limits/B-100 quirk
  trigger; resolved B-022/B-028/B-029/B-030/B-027 stay resolved. Shared
  parity/bundle/help/doc pin files are single-writer; this contract was rebased
  on the landed siblings before implementation and archive. Measure the
  pre-change baseline at implementation start on that tree (recorded in
  `baseline-evidence.md` at `ef5634e`; parity label `tagged-pdf over
  pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper
  custom paper on 0.10.0 release on 0.9.0 baseline 2b57000`). The email rows in
  `docs/DROP-IN-VALIDATION.md` apply and the CMP parity comparison runs.

Out of scope: other email layout, shell or feature changes; SMTP/`.eml`/logo
(open backlog items); report shell/CSS/PDF/HTML changes; changes to the landed
sibling PDF options/outputs (`--pdf-paper`, `--pdf-footer`, shared `--max-size`
advisory PDF warning, `--pdf-sandbox`, `--pdf-tagged`) or their resolved
backlog entries; new locales, catalog copy, flags, schema or API surface;
duplicate/conditional heading rules; rewriting archived evidence or released
0.10.0 changelog/host records; release version pick, tag, stage or publish
decisions (separate per-version approval).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `email-summary`: MODIFIED `List the failed scenarios`,
  `Include optional short failure snippets in the email` and
  `Include optional metadata in the email` so their default-byte wording
  matches the intentional shared wrap rule and emails rendering a non-empty
  metadata block keep one rule; ADDED `Wrap the failed-scenario heading in
  every email` for the shared rule, narrow German wrap, rendered-metadata/byte
  parity and unchanged non-email surfaces.

## Impact

- Code: `src/email.ts` only.
- Tests: new focused browser wrap spec and new email wrap unit test plus a
  docs guard; intentional measured re-pins of default-email byte/SHA pins in
  `test/email/email-limit-s15.test.ts`,
  `test/email/email-errors-s16.test.ts`,
  `test/email/email-metadata.test.ts`,
  `test/email/redact-paths-email.test.ts`,
  `test/cli/email-limit-cli-s15.test.ts`,
  `test/cli/email-errors-cli-s16.test.ts` and
  `test/cli/email-metadata-cli.test.ts`. Build parity fixture/bundle pins are
  re-pinned only from measured values; report, characterization, golden,
  asset, capability, help, version, declaration and summary/CI/PDF/history/
  manifest/index pins stay unchanged.
- Byte/parity impact: metadata-free, metadata-off and empty/omitted-metadata
  default emails gain the single rule (about 27 bytes; measured at
  implementation); emails rendering a non-empty metadata block stay
  byte-identical; `dist/cli.js` and `dist/index.js` take a small measured delta
  handled by the standard +2 % parity re-pin (compat bundles and all
  declarations unchanged).
- Docs: `docs/BACKLOG.md`, `docs/LIMITATIONS.md`, `docs/EMAIL.md`,
  `docs/AGENT-INTERFACE.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`,
  `DESIGN.md`, `README.md`, other canonical current-doc surfaces where claims
  exist, `docs/CHANGELOG.md` `[Unreleased]` and a new dated email host-row
  section in `docs/DROP-IN-VALIDATION.md`; archive links preserved, historical
  changelog sections and `docs/research/**` excluded, and landed sibling
  PDF docs/statuses (B-022/B-028/B-029/B-030/B-027, B-100 trigger) preserved.
- Verification: PIR + DXR before code; standard blind reviews SCR, CR, DAR,
  STR plus triggered UXR (320 px/200 % email layout), ILA (en/de heading wrap,
  no copy change), CMP (user-facing email parity, official Cucumber HTML
  formatter first), SEC (inline-only HTML, no new script/link/font/network);
  PCA not triggered (recorded rationale: single static 27-byte rule in a
  string template, no hot-path or large-report impact). `npm run hygiene`,
  `npm run check`, `npm run test:e2e` and `npm run package:check` must be green
  before handover.
