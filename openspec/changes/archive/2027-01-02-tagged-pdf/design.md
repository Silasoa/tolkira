# Design

## Context

B-027 (`docs/BACKLOG.md`, Report, P3) is the open tagged PDF/accessibility
slice. The original PDF research note and ADR 0007 listed `tagged` as a
Playwright `page.pdf` capability and deferred it; the backlog trigger is "A user
has an accessibility or compliance requirement for a tagged PDF or reading
order; start with Chromium's `tagged` option and verify the text order with a
screen reader." Tolkira 0.10.0 was released on 2026-12-31. The maintainer
approved all six 0.11.0 "PDF delivery controls" specs on 2027-01-01 (card
`spec-approval-011`, "Alle 6 Specs freigeben (Empfohlen)"). This prep rebased
the approved contract on the four landed preceding PDF siblings at HEAD
`1c504ff`; no tagged-pdf production code exists yet. Implementation starts only
after the tracking issue/IR and the rebased PIR/DXR review PASS, in the
canonical order below; workers commit locally only and never push, tag, stage,
archive or publish.

**Canonical 0.11.0 PDF-delivery sequence and single-writer ownership.** All six
sibling changes follow one sequential, never-concurrent implementation/archive
order: `pdf-paper-size` -> `pdf-footer-text` -> `pdf-size-warning` ->
`pdf-os-sandbox` -> `tagged-pdf` (this change) -> `email-default-wrap`; all
pin-changing changes are sequential. The four preceding PDF siblings landed in
that order before prep HEAD `1c504ff`. Shared files have one writer at a time:
`src/pdf.ts`, `src/cli.ts`, `src/cli/args.ts`, `src/cli/options.ts`,
`src/cli/plan.ts`, `src/cli/execute.ts`, `test/e2e/helpers.ts`,
`test/cli/cli-equivalence.test.ts`, the parity fixture and build-parity/
display-URI/report-surfaces pin files, `docs/PDF.md`, `docs/AGENT-INTERFACE.md`,
`docs/LIMITATIONS.md`, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md`, help
and docs surfaces, and the canonical current docs listed under D4.

**Pre-implementation and pre-archive sibling rebase gate.** This change was
rebased at prep HEAD `1c504ff` on the landed state of the four preceding PDF
siblings and current main specs, help/docs and parity fixture; the same
inspection SHALL run again before archive. It SHALL preserve every landed
sibling option/behavior and resolved B status: `paper`/`--pdf-paper` (30–5000
mm, two decimals, `format` conflict, orientation follows width × height, narrow
30 mm = 6 mm content box), `footer`/`--pdf-footer` (literal sanitize/cap/escape,
literal caller-text caveat without path redaction, centered alone, 12 mm-inset
combined row with page numbers, long/wide/narrow wrapping/clipping accepted
limit), advisory CLI-only PDF size warning sharing `--max-size` (default 10 MB,
strict-above, ordered post-write/plain English/silent API), `chromiumSandbox`/
`--pdf-sandbox` (default `false`/`--no-sandbox`, opt-in launch once with OS
sandbox and no silent fallback, root/container limits, verified non-root Linux
path uses unprivileged user namespaces with a permitting runtime/seccomp policy,
no SUID helper shipped or documented as available, Windows/macOS OS sandbox)
and resolved B-022/B-028/B-029/B-030; `--capabilities` byte-identity,
rejections and `reportWarnMb` shared-default prose stay intact. The option
inventory and delta SHALL stay additive for `email-default-wrap`; no landed
sibling option is dropped, reopened or declared unsupported, and a delta that
drops one blocks archive. Because `tagged-pdf` is fifth, it ships after the four
preceding PDF siblings and before `email-default-wrap`; no two pin-changing
changes run concurrently.

Relevant ADRs: ADR 0001 (hybrid report engine — Tolkira owns adapters and
shell, no fork of old reporter templates), ADR 0002 (single ESM package, Node
22+), ADR 0005 (server-rendered shell), ADR 0006 (inline attachments,
offline/CSP invariants) and ADR 0007 (optional Playwright Chromium PDF engine).
No ADR decision changes and no custom Gherkin/report renderer or old-template
fork is involved. No new dependency is added: Playwright's existing `tagged`
PDF option inside the declared optional peer range is the whole engine surface,
so an alternatives analysis for a new package is not needed (platform/current
dependency suffices).

Data flow (input to output is otherwise unchanged):

```
input files -> loader/adapters -> Messages -> report model + summary
  -> server-rendered report HTML (unchanged bytes and markup)
  -> optional PDF: page.setContent -> print wait -> page.pdf(options)
     options unchanged by default; opt-in tagged: true adds the single
     Chromium print flag -> PDF bytes -> atomic write
  -> optional email / history / CI / index / manifest / stdout (unchanged)
```

The tagged option travels only from CLI argv/`PdfOptions` to `page.pdf`; it
never enters report HTML, CSS, client script, catalogs, summary, email or other
outputs. A fresh page, HTTP(S) abort, offline render, CSP, attachment handling,
layout and print lifecycle stay exactly as they are.

## Verified Playwright/Chromium option and marker evidence

Checked in the repository on 2026-12-31:

- Installed `playwright-core` is **1.66.1** (peer range
  `^1.65.0 || ^1.66.0`, optional peer).
- `node_modules/playwright-core/types/types.d.ts` declares `tagged?: boolean`
  on `page.pdf` options: "Whether or not to generate tagged (accessible) PDF.
  Defaults to `false`." The published `playwright-core@1.65.1` types also
  declare `tagged?: boolean`, so the option is present across the declared peer
  range.
- `node_modules/playwright-core/lib/coreBundle.js` (`CRPDF.generate`) defaults
  `tagged = false` and sends `generateTaggedPDF: tagged` in CDP
  `Page.printToPDF`; no Tolkira-side post-processing is possible or needed.
- Probe host: Windows (`win32`), Node `v26.15.1`, `playwright-core` 1.66.1,
  Chromium `161.0.8219.4` headless shell from the installed Playwright browsers.
  Probe scripts and PDFs were temporary files only; no repository code or
  tracked files were changed.

Probe A — synthetic structured HTML (title/headings, nav link list, table with
caption, inline data image with alt, closed `details`, page break), same HTML
and print options with and without `tagged: true`:

- Untagged: 38,266 B, 2 pages, MediaBox `0 0 595.91998 842.88`, zero
  `/StructTreeRoot`, `/MarkInfo`, `/Marked`, `/StructParents`, `/ParentTree` or
  `/StructElem` occurrences.
- Tagged: 44,638 B (+16.7%), same 2 pages and MediaBox; catalog contains
  `/MarkInfo <</Type /MarkInfo /Marked true>> /StructTreeRoot 15 0 R` and
  `/Lang (en)`, with `/StructParents`/`/ParentTree` and `/StructElem` elements.
  Observed structure role tags included `Document`, `H1`, `H2`, `P`, `L`, `LI`,
  `Lbl`, `Link`, `Table`, `Caption`, `TR`, `TH`, `TD`, `Figure`, `Strong` and
  `NonStruct`.

Probe B — actual report HTML: `dist/cli.js` rendered
`test/fixtures/messages/attachments-presentation.ndjson` to a temporary report
with `--title "Tagged report probe" --locale de`; Chromium printed it with the
same print options, then with `tagged: true`, then with `tagged: true` and the
header/page-number templates:

- Untagged: 4 pages, MediaBox `0 0 595.91998 842.88`, 2 embedded images,
  111,038 B, zero tagged structure markers. (Link annotations can contribute
  `/URI`/`/Parent` entries, so marker checks must target structure-tree keys,
  not any `/S /...` occurrence.)
- Tagged: 4 pages, same MediaBox, same 2 images, 141,033 B (+27.0%);
  `/StructTreeRoot` 2 references/objects, `/MarkInfo` 2, `/Marked true` 1,
  `/StructParents` 4, `/ParentTree` 3, `/StructElem` 248, `/Lang (de)` 2.
  Observed roles included `Document`, `H1`–`H3`, `P`, `L`, `LI`, `Table`, `TR`,
  `TH`, `TD`, `Caption`, `Figure`, `Link`, `Strong`, `Code`, `Form` and
  `NonStruct`.
- Tagged with header and page-number templates: 156,507 B, same 4 pages, same
  MediaBox, same 2 images, same structure markers, plus the header/footer text.
- Extracted text (the existing test PDF text extractor, whitespace-normalized)
  matched between tagged and untagged; page count, MediaBox and image count
  matched.

These are observations on one engine build, not product guarantees beyond the
markers/parity contract in the spec: tests must assert core structure markers
and page/MediaBox/text/image parity, not exact tag lists, counts, byte sizes or
cross-run hashes. Chromium PDFs are not byte-deterministic across runs because
of metadata/IDs, and tagged files are larger.

## Goals / Non-Goals

**Goals:**

- Add off-by-default `--pdf-tagged` and `PdfOptions.tagged?: boolean`; when
  enabled, pass Chromium `page.pdf` `tagged: true` and produce best-effort
  tagged PDF structure.
- Keep default PDF print options and deterministic fake/mocked bytes (real
  Chromium compared by shape/markers/pages/MediaBox/text/images), report HTML
  markup/bytes, all other outputs, public declarations and dependencies
  unchanged relative to the measured pre-change baseline.
- Compose with landed sibling PDF options (`paper`/`--pdf-paper` incl. 30–5000
  mm/two decimals/`format` conflict/orientation/narrow 30 mm facts,
  `footer`/`--pdf-footer` incl. literal caveat/12 mm inset/narrow facts,
  `chromiumSandbox`/`--pdf-sandbox` incl. default `false`/no fallback/verified
  user namespaces/no SUID helper, the shared `--max-size` CLI-only advisory PDF
  size warning incl. post-write order/plain English/silent API/`reportWarnMb`
  shared-default prose) and the existing format/header/page-number/locale/
  timeout and output options while preserving the 12 mm `@page` insets; larger
  tagged PDFs trigger the advisory size warning when present (no new cap); fail
  like an existing PDF failure on engine rejection, with no silent untagged
  fallback.
- Document the full honest guarantees and non-claims in `docs/PDF.md`,
  `docs/LIMITATIONS.md` and `docs/AGENT-INTERFACE.md`; keep `--help` to the
  short line (flag, off/default, `--pdf`, Chromium best-effort structure, no
  compliance claim) after the landed sibling PDF flags; preserve landed sibling
  docs/statuses, `--capabilities` byte identity/`reportWarnMb` shared prose/
  rejections; require a recorded manual reading-order/screen-reader spot-check
  at gate time.
- Verify markers/parity on supported Playwright/Chromium versions with
  Chromium-only e2e, unit/CLI/docs/canonical-surface tests (including
  `llms.txt`), a DROP-IN PDF host row and blind reviews; re-pin only measured
  intentional surfaces on the landed sibling baseline.

**Non-Goals:**

- No PDF/UA, WCAG, Section 508 or other accessibility compliance claim,
  certification or validator requirement.
- No guarantee of complete/correct reading order, alt text, headings, lists,
  tables, links, form semantics, language tags, attachments or screen-reader
  behavior.
- No report HTML markup remediation; no CSS/client/catalog/report renderer
  change; any proven semantic defect is a separate follow-up.
- No outline/bookmarks. Playwright 1.66.1 exposes `outline?: boolean`
  (`generateDocumentOutline`), but Tolkira does not expose or use it (out of
  scope, default false); Playwright's outline/`generateDocumentOutline` stays
  unused/unset. No tagged email, no post-processing library, no new
  runtime/dev dependency.
- No change to or regression of landed sibling PDF options/statuses (B-022
  footer text incl. 12 mm inset/literal caveat/narrow facts, B-028 advisory
  size warning slice sharing `--max-size` with ordered post-write/API-silent/
  English facts and `reportWarnMb` shared prose, B-029 opt-in OS sandbox with
  default `false`/no fallback/verified user namespaces/no SUID helper, B-030
  custom paper) or their `--capabilities` byte identity/rejections; no hard
  size cap, abort, discard, compression or streaming; no named landscape
  option; no capabilities schema bump; no new locale/key; no version
  bump/tag/stage/publish.

## Decisions

### D1 — CLI and API contract

- **CLI flag:** `--pdf-tagged`, a boolean in `src/cli/args.ts` (no `=value`
  form; Node `parseArgs` boolean rejects `--pdf-tagged=false|true|1|=` with
  exit 2 and a message naming the option). In `src/cli/options.ts`
  (`planOptions`), validate beside the landed PDF flags after the empty-path
  checks (`--pdf ''`) and before plan path checks, input resolution or writes,
  for example after the `--pdf-sandbox requires --pdf` check: `if
  (parsed.values['pdf-tagged'] && pdf === undefined) return fail('--pdf-tagged
  requires --pdf');`. Landed checks stay in place: `--pdf-paper`/`--pdf-format`
  conflict, `--pdf-paper`/`--pdf-footer`/`--pdf-sandbox` require `--pdf`, the
  `--pdf-paper` parse-error one-line normalization, and the
  `--capabilities` "no other option" check before plan checks.
  `--help`/`--version` precedence stays earlier. `--pdf-tagged` is a modifier,
  does not satisfy the at-least-one-output rule and composes with every existing
  output.
- **Plan/execute:** add `pdfTagged?: boolean` to `CliOptions`/`CliPlan`, set it
  only when true (`Object.hasOwn(plan, 'pdfTagged')` false otherwise). Extend
  `writePdf` in `src/cli/execute.ts` with an optional `tagged` parameter. The
  current no-options guard returns `undefined` only when all landed options are
  absent: `timeoutMs`, `format`, `paper`, `footer`, `header`, `pageNumbers` and
  `sandbox === undefined` (`title` is never in the guard and is forwarded only
  with `header`), and `writePdf` returns the PDF byte length after the atomic
  write (landed size-warning sibling). Include `!tagged` in that guard (or build
  the options object first and return `undefined` only when the built options
  object is empty), and add `...(tagged ? { tagged: true } : {})` only when
  enabled. This ensures `--pdf-tagged` alone forwards `{ tagged: true }` (not
  `undefined`) to `renderPdf`, while the absent flag preserves the previous
  `undefined`/object, keys and every landed sibling option (`paper`, `footer`,
  `chromiumSandbox`, `format`, header/page numbers, timeout) exactly. Pass
  `plan.pdfTagged`; without the flag no `tagged` property is added.
- **API option:** `PdfOptions` gains `tagged?: boolean` (default false), with a
  short JSDoc noting opt-in Chromium best-effort structure and off-by-default;
  landed option defaults stay unchanged (`title?` default `Tolkira report`,
  ignored without `header`; `paper`, `footer`, `chromiumSandbox` as landed). In
  `renderPdf`, validate landed options in the existing order (format/paper
  conflict first, format, paper, header, pageNumbers, title, footer,
  chromiumSandbox) unchanged, then validate a defined non-boolean `tagged`
  (null, number, string, object, array, function, NaN) immediately after
  `chromiumSandbox` and before `loadChromium()`/browser launch, throwing
  `Error('Invalid tagged: use true or false.')` naming `tagged`. Combined-
  invalid precedence is pinned in that order (an earlier landed option error
  wins and the `tagged` error precedes engine import/launch). `tagged: false`
  and omitted both count as off.
- **Chromium mapping:** print options keep the existing object (including
  landed `format`, `width`/`height` custom paper without `format`,
  header/footer templates and literal footer text with the 12 mm-inset combined
  row; sandbox changes only the launch config, not print options; the advisory
  PDF size warning is CLI post-write behavior, not a print option) and add
  `tagged: true` only when enabled. Never pass `tagged: false`; omission
  preserves existing exact-option tests and default behavior. Playwright maps
  `tagged` to `generateTaggedPDF` (D1 evidence).
- **Help line:** add one aligned short line to `src/cli.ts` immediately after
  the landed sibling PDF flag lines (`--pdf-sandbox` last, before `--email`),
  for example:
  `      --pdf-tagged     Generate best-effort tagged PDF structure with Chromium (off by default; needs --pdf; no compliance claim)`.
  Keep every landed sibling help line (`--pdf-format`, `--pdf-paper`,
  `--pdf-timeout`, `--pdf-header`, `--pdf-page-numbers`, `--pdf-footer`,
  `--pdf-sandbox`) and the `--max-size <mb>` line in existing order. Help is
  acceptance-tested only for the flag, off/default, `--pdf` requirement,
  Chromium best-effort structure and no compliance claim; the full non-claim
  list (reading order, alt text, tables, links, attachments, screen-reader
  behavior, report HTML not remediated, manual validation) applies only to
  `docs/PDF.md`, `docs/LIMITATIONS.md` and `docs/AGENT-INTERFACE.md` (D4), not
  the one-line help.
- **`--capabilities`:** stays schema 1 byte-identical to the measured prep
  baseline (1,464 B / `fa405b04…`; schema-1 JSON block in
  `docs/AGENT-INTERFACE.md` byte-equal; `defaults.reportWarnMb: 10` stays the
  unchanged key and is documented as the shared default for report HTML and PDF
  warnings); do not edit `src/cli/capabilities.ts` or add a `modifiers`
  field/entry. `--pdf-tagged` is not enumerated (same rule as `--static`,
  `--details`, `--email-meta`, `--redact-paths`, `--pdf-format`, `--pdf-header`,
  `--pdf-page-numbers`, `--pdf-footer`, `--pdf-paper`, `--pdf-sandbox` and
  other modifiers). `--capabilities --pdf-tagged` exits 2 with the existing
  capabilities-alone message while landed `--capabilities --pdf-paper`,
  `--pdf-footer x`/`=`, `--pdf-sandbox` and `--max-size 5` rejections stay
  intact. `--help` and `docs/AGENT-INTERFACE.md` own it.

### D2 — Behavior, composition and failure rules

- **Off/omitted:** same print options and no tagged structure markers added.
  Default byte identity is exact only for identical print options and
  fake/mocked engine bytes (unit/CLI tests return/write the exact mocked bytes
  unchanged); with real Chromium, default behavior is compared by print
  options, absence of structure markers, shape, page count, MediaBox, extracted
  text and embedded images, not cross-run hashes (Chromium metadata/IDs vary).
- **Enabled:** `page.pdf` receives `tagged: true`; on supported
  Playwright/Chromium versions the PDF is expected to carry `/StructTreeRoot`,
  `/MarkInfo` with `/Marked true`, `/StructParents`/`/ParentTree` entries and
  `/StructElem` elements. The print archive keeps the same page count,
  MediaBox, extracted text and embedded images as the untagged render for the
  same HTML/engine (pinned on the test fixture). Exact tag names/counts,
  `/Lang` presence, byte size and reading order are not guaranteed. An engine
  that accepts `tagged` but emits no markers is not runtime-detected: Tolkira
  does not parse or validate PDF structure and returns/writes engine bytes as
  produced; marker tests and the manual audit cover supported versions.
- **Composition:** tagged spreads on top of the existing options, so it works
  with landed `--pdf-paper`/`paper` (custom `width`/`height` mm, 30–5000 mm/two
  decimals, `format` conflict, orientation follows width × height, narrow 30 mm
  = 6 mm content box), `--pdf-footer`/`footer` (literal sanitized/escaped/capped
  footer text with literal caller-text caveat/no path redaction, centered alone
  or combined with page numbers as one 12 mm-inset left/right flex row with
  text left/unbroken page numbers right; long/wide/narrow wrapping/clipping
  accepted limit), `--pdf-sandbox`/`chromiumSandbox` (default unsandboxed
  `chromiumSandbox: false`/`--no-sandbox`; opt-in launch once with OS sandbox
  and no silent fallback/retry, root/container limits, verified non-root Linux
  path uses unprivileged user namespaces with permitting runtime/seccomp policy,
  no SUID helper shipped or documented as available, Windows/macOS OS sandbox)
  and `--pdf-format a4|letter`, `--pdf-header`/`title`,
  `--pdf-page-numbers`/`pageNumbers`, `--pdf-timeout`, `--locale`, `--static`
  (which requires `--out`/`--pdf`) and the other outputs, preserving the 12 mm
  `@page` insets/margins. It does not change margins, templates, locale,
  timeout, write order, path validation, stdout confirmation or other output
  bytes. A larger tagged PDF can exceed the shared landed advisory `--max-size`
  threshold (default 10 MB, strict-above exact bytes, one-decimal MiB-as-MB
  display, plain English in every locale) on a successful CLI write and emit
  that existing one-line stderr warning after the report HTML warning and
  before the skipped-attachment warning; email/history failures suppress it and
  later `--ci-out`/index/manifest failures occur after it. There is no new cap,
  abort, discard, compression, streaming, API warning or fallback (hard cap/
  streaming remain unsupported); raising `--max-size` silences both size
  warnings; `renderPdf` stays silent and adds no size/warning option.
- **Failure:** if Chromium/Playwright rejects `generateTaggedPDF`/`tagged` or
  `page.pdf` fails while tagged, `renderPdf` rejects with the engine error and
  closes the browser in `finally` as before; the CLI exits 1 naming the PDF path
  (existing one-lined/capped `Cannot render PDF for ...` wrapper), keeps an
  already written report, skips email/history/`--ci-out`/index/manifest/stdout
  and leaves no partial PDF. There is no silent fallback to an untagged print
  and no second `page.pdf` call.
- **Report outputs unchanged:** tagging is a PDF print option only. No report
  HTML markup, CSS, client script, catalog key or locale string changes. If a
  proven report-markup semantic defect is discovered during the manual audit,
  record it as a separate follow-up (GitHub issue or `docs/BACKLOG.md` decision
  with trigger), not in this change.

### D3 — Verification strategy

- **API unit tests (`test/pdf/pdf-tagged.test.ts`, mocked engine; never launches
  a browser in `npm run check`):** `PdfOptions` declaration includes
  `tagged?: boolean` plus landed `paper?`, `footer?` and `chromiumSandbox?`;
  update the landed exact-key pins in `test/pdf/pdf-sandbox.test.ts` and
  `test/pdf/pdf-size-warning-api.test.ts` additively (`tagged` appended after
  `chromiumSandbox` in interface order in each `PDF_OPTION_KEYS`, preserving
  sibling-presence/chromiumSandbox and no size/warning assertions);
  default/omitted and explicit `tagged: false` pass the exact pre-change
  options with no `tagged` property and return identical mocked engine bytes;
  `tagged: true` adds `tagged: true` alongside existing options and composes
  with landed `paper`, `footer`, `chromiumSandbox` (launch config separately)
  and `format`, `header`, `pageNumbers`, `title` and `timeoutMs` without
  changing the 12 mm-inset footer template, launch config or sibling values;
  invalid non-boolean values reject naming `tagged` after landed validation
  (after `chromiumSandbox`) and before `chromium.launch`; combined-invalid
  precedence is pinned; `page.pdf` rejection rejects and closes the browser;
  root export parity; the return value remains a view over engine bytes;
  `renderPdf` remains silent about PDF size.
- **CLI unit tests (`test/cli/pdf-tagged-cli.test.ts`, mocked PDF module):**
  plan field only with `--pdf` and only when true; without `--pdf` (using the
  other output flags, not `--pdf` itself), value forms, `--capabilities
  --pdf-tagged` and `--pdf '' --pdf-tagged` exit 2 before reads or writes;
  broken input plus existing output is untouched; short help line after landed
  sibling flag lines and precedence; `renderPdf` receives `{ tagged: true }`
  when the flag is used alone or with landed `--pdf-paper`/`--pdf-footer`/
  `--pdf-sandbox` and other PDF flags/outputs; the `writePdf` no-options guard
  returns `undefined` only when the built options object is empty, so
  `--pdf-tagged` alone forwards `{ tagged: true }` and absent preserves previous
  options/keys and every landed sibling option; default `renderPdf`
  arguments/options unchanged; report HTML and other output bytes unchanged
  relative to the same run without the flag; larger tagged PDF triggers the
  landed advisory size warning when present with no new cap; tagged failure
  exit 1 with report kept, later outputs skipped and no temp file;
  `--capabilities` bytes/SHA equal the measured pre-change baseline (1,464 B /
  `fa405b04…` at prep), preserve landed rejections and reject the flag.
- **Chromium-only e2e (`test/e2e/pdf-tagged.spec.ts`, skip non-Chromium like
  `pdf.spec.ts`):** generate tagged and untagged PDFs from the same fixture on
  the installed supported Playwright/Chromium version; assert `%PDF`,
  `/StructTreeRoot`, `/MarkInfo` with `/Marked true`, `/StructParents`,
  `/ParentTree` and `/StructElem`; assert page count, MediaBox, embedded image
  count and whitespace-normalized extracted text parity (using the existing
  `readPdf` helper); assert default untagged output has none of those structure
  markers; assert CLI/API equivalence for the same HTML/engine (markers, pages,
  box, text, images); cover tagged with header/page numbers, Letter/custom
  paper, footer text or sandbox composition where supported; assert the report
  HTML bytes are unchanged by the flag. Extend `writePdf` options in
  `test/e2e/helpers.ts` with `tagged?: boolean` (two lines; helper bucket soft
  400 (advisory) / hard 600; current 519 lines at prep HEAD `1c504ff`, already
  above soft 400 and below hard 600; the extension stays below the 600 hard
  limit) and put marker helpers local to the new spec or a small
  `test/e2e/*-helpers.ts` if needed, avoiding bloat in the shared helper.
- **Default byte identity honesty:** default byte identity is pinned only with
  identical print options/fake-engine or mocked engine bytes; real Chromium
  runs compare shape, structure markers, page count/MediaBox, extracted text and
  embedded images (plus print options/absence of markers for untagged), because
  Chromium PDF metadata/IDs are not deterministic across runs. The default
  "bytes unchanged" contract means the engine output is returned/written
  unchanged and print options are identical, not cross-run Chromium hashes.
- **Docs tests (`test/docs/pdf-tagged-docs.test.ts`):** short help line tokens
  (flag/off default/`--pdf`/Chromium best-effort/no compliance claim) without
  requiring the full non-claim set in `--help`; full non-claim set in
  `docs/PDF.md`, `docs/LIMITATIONS.md` and `docs/AGENT-INTERFACE.md`; packed
  `llms.txt` PDF index/rules sections (lines 34–42 and 117–142 at prep HEAD
  `1c504ff`; locate by content/tokens or recompute after sibling edits) mention
  `--pdf-tagged`, best-effort/no-compliance and larger-PDF limits; removal of
  stale "tagged PDF is B-027"/"tagged PDF absent" claims; landed sibling
  options/statuses preserved (paper/narrow facts, footer literal caveat/12 mm
  inset/narrow facts, shared `--max-size` advisory warning/order/API silent/
  English, sandbox default false/no fallback/verified user namespaces/no SUID
  helper, resolved B-022/B-028/B-029/B-030); capabilities byte-identity,
  `reportWarnMb` shared-default prose, rejections (`--pdf-tagged` and landed
  sibling rejections) and options/API docs. Canonical current-doc checks cover
  README.md, llms.txt, docs/README.md, docs/AGENT-SNIPPET.md, docs/PDF.md,
  docs/AGENT-INTERFACE.md, docs/LIMITATIONS.md, docs/PRODUCT.md,
  docs/ARCHITECTURE.md, DESIGN.md, docs/BACKLOG.md,
  docs/DROP-IN-VALIDATION.md, docs/adr/0007-optional-pdf-engine.md and
  GLOSSARY.md as touched, and exclude historical `docs/CHANGELOG.md` sections
  (only `[Unreleased]` is current) and `docs/research/**`; pinned facts stay
  intact. Existing S17/S18 docs/capability pins stay equal to the measured
  pre-change baseline (no re-pin of capabilities; 1,464 B / `fa405b04…` at
  prep).
- **Manual audit (required, cannot be fully automated):** before merge, open a
  tagged PDF generated on supported Playwright/Chromium versions from a
  representative fixture (en and de, with headings, steps, tables, links,
  screenshots) in a tag-aware PDF reader and, where available, a screen reader;
  spot-check reading order, headings/text, table/list and image-alt behavior,
  and attachment/screenshot presence. Record host, Node, Playwright/Chromium
  versions, reader/screen-reader tool and version, fixture, observations and
  residual limits in the change evidence (gate evidence or a manual-audit
  file). If no screen reader is available on the gate host, record that
  honestly and do not claim screen-reader validation; automated marker and
  parity tests are necessary but not sufficient for accessibility, and an engine
  accepting-but-ignoring `tagged` is not runtime-detected.

### D4 — Documentation, non-claims and canonical surfaces

**Full scope/non-claims only in primary docs.** `docs/PDF.md`,
`docs/LIMITATIONS.md` and `docs/AGENT-INTERFACE.md` SHALL state that
`--pdf-tagged`/`tagged` is Chromium-only best-effort structure on supported
Playwright/Chromium versions, not a PDF/UA, WCAG, Section 508 or other
accessibility compliance claim/certification; that reading order, alt text,
headings, lists, tables, links, attachments and screen-reader behavior are not
guaranteed; that report HTML markup is not automatically remediated; that
manual reading-order/screen-reader validation remains required; and that
tagged PDFs can be larger (and may trigger the landed advisory `--max-size`
warning). They also describe the CLI/API contract, validation, composition
with landed custom paper/footer/sandbox (preserving their exact facts/statuses)
and existing format/header/page-number/timeout/locale outputs, failure rules
with no silent untagged fallback, no new cap/fallback, and that an engine
accepting-but-ignoring `tagged` is not runtime-detected. Tests use concept
regexes, not brittle full paragraphs.

**`--help` stays short.** The `--pdf-tagged` line only names the flag, off
default, `--pdf` requirement, Chromium best-effort structure and no compliance
claim. The full documentation non-claim list above is NOT required in `--help`;
help tests match only the short-line tokens. The line goes after the landed
sibling PDF flag lines (`--pdf-sandbox` last) and every landed sibling help line
and `--max-size` line stays in existing order.

**Stale claims and landed sibling statuses.** Remove the stale
"Tagged PDF/accessibility is B-027" absence item from `docs/PDF.md` Limits and
"tagged PDF" from `docs/LIMITATIONS.md`'s absent list. Keep landed sibling docs
accurate and do not reintroduce absence claims for landed custom paper, footer
text, OS sandbox or advisory size warning. Before editing docs, inspect the
landed sibling changes and preserve their current options/facts, resolved B
statuses (B-022, B-028 advisory slice, B-029, B-030) and historical records; do
not claim those backlog items remain open and do not drop their option docs.
Preserve the landed capabilities byte-identity/rejections/`reportWarnMb`
shared-default prose and the `docs/AGENT-INTERFACE.md` JSON block; assert
`--capabilities --pdf-tagged` rejection alongside landed rejections. Do not
rewrite historical CHANGELOG release sections or `docs/research/**`.

**Canonical current-doc surfaces:** update what this change touches among
`README.md`, packed `llms.txt` PDF index/rules sections (lines 34–42 and
117–142 at prep HEAD `1c504ff`; locate by content/tokens or recompute after
sibling edits) get `--pdf-tagged`, best-effort/no-compliance and larger-PDF/
advisory-warning limits, `docs/README.md`, `docs/AGENT-SNIPPET.md`, `docs/PDF.md`,
`docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`, `docs/PRODUCT.md`,
`docs/ARCHITECTURE.md` (PDF/CLI/help option lists: append `[--pdf-tagged]`
immediately after `[--pdf-sandbox]` in the synopsis while preserving landed
option order, and update the src/pdf description/test map), `DESIGN.md`,
`docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md`,
`docs/adr/0007-optional-pdf-engine.md` and `GLOSSARY.md` (checked; add/update a
concise tagged-PDF term only if the glossary owns one), plus
`docs/CI.md`/`docs/COMPATIBILITY.md` where they list PDF flags, `SECURITY.md`
(checked; preserve landed sandbox/security wording, no tagged security model
change) and `docs/CHANGELOG.md` `[Unreleased]` only. Preserve existing pinned
facts/guards and the `docs/AGENT-INTERFACE.md` capabilities JSON block
(byte-identical to `capabilitiesJson()`). Verify `docs/PRODUCT.md` explicitly
removes B-027 from its "Deferred and later" list and adds opt-in tagged output
to its PDF export section while preserving landed sibling entries.

**B-027 resolution timing.** In the branch, update `docs/BACKLOG.md` to record
B-027 resolved with this change and evidence: resolve the current B-027
open-work row and the PDF-slice paragraph (which still say tagged PDF/accessibility
remains B-027) as the 0.11.0 `tagged-pdf` slice, keeping #13 as closed
provenance; preserve landed sibling resolved entries B-022/B-028/B-029/B-030
and the historical B-019 PDF engine record, do not leave any stale paired-open
B-027/B-029 claim, and update the tracking issue/evidence in the branch as
needed. Workers do not merge or close issues; after merge/approval the
coordinator updates the GitHub issue/closure and archives the change. Do not
rewrite historical backlog records or sibling resolved entries.

**Review protocol note.** SCR, CR, DAR, STR, SEC, PCA and CMP run per
`docs/agents/review.md`; ILA is not triggered because no report-shell, HTML
markup, catalog or localized UI copy changes; PSA is not triggered because no
prompts or skills change. UXR is addressed explicitly:
`docs/agents/review.md` lists print under UXR, so UXR runs or the coordinator
records an explicit accepted rationale that this change is structure-only with
no report-shell/HTML/CSS change, e2e verifies visual/page/MediaBox/text/image
parity and the manual audit covers reading order/screen-reader behavior.

### D5 — Intentional pins, declarations and parity surfaces

This change is fifth in the canonical sequence; the four preceding PDF siblings
(`pdf-paper-size`, `pdf-footer-text`, `pdf-size-warning`, `pdf-os-sandbox`)
landed before prep HEAD `1c504ff`, and this contract was rebased on that state.
Measure everything on the clean tree at implementation start (including landed
sibling options/help lines/parity baseline) and record it in
`baseline-evidence.md`; prep measured the baseline at HEAD `1c504ff` in that
file. Prep baseline values (re-measure at implementation start if the tree
changed; do not copy older 0.10.0/spec-time numbers): package `0.10.0`;
`--help`/bare usage 4,038 B / `4cd58bbc…`; `--version` 7 B / `dc24feb5…`;
`--capabilities` 1,464 B / `fa405b04…` (schema-1 JSON block in
`docs/AGENT-INTERFACE.md` byte-equal, `reportWarnMb` shared-default prose);
`dist/cli.js` 516,719 B / ceiling 527,053 B; `dist/index.js` 441,094 B /
ceiling 449,915 B; compat 18,761 B ESM / 300 B CJS / ceilings 19,136/306;
declaration manifest `c86b8236…`; declarations/dist/tarball 83/90/106; report
`eba3e404…`; parity label `pdf-os-sandbox over pdf-size-warning over
pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline
2b57000`. Re-label/re-pin the parity baseline on the landed baseline only at
implementation; keep every landed sibling option/status in requirement blocks,
help/docs and pins. The `specs/test-infrastructure/spec.md` delta in this
change pins the declaration/parity rules, line-neutral pin updates and the
sibling rebase gate.

Expected unchanged relative to that measured baseline (verify, do not re-pin):

- default report HTML hash / `report.sha256`, characterization/golden hashes,
  `REPORT_CSS`, `CLIENT_SCRIPT`, `BASELINE_CSS`/`BASELINE_SCRIPT`; generated
  catalogs 232 keys × 2 locales;
- summary, CI, email, history, manifest, index, version and capabilities bytes
  and SHA; `--capabilities` stays under 4,096 B, byte-identical/free of `tagged`
  while preserving landed rejections and `reportWarnMb: 10` shared-default
  prose;
- landed sibling defaults and behavior (`paper`, `footer` incl. 12 mm inset/
  literal caveat/narrow facts, `chromiumSandbox` default false/no fallback,
  CLI-only post-write advisory `--max-size` warning ordered/English/API-silent);
- public declaration hashes (`dist/index.d.ts` re-exports `PdfOptions` by name,
  compat `.d.ts`/`.d.cts` unchanged), dependency/files/bin/exports metadata,
  no new dependency, no new source/dist/tarball file.

Expected intentional updates (measure and inspect):

- `dist/pdf.d.ts` (new field), CLI declaration files measured as changed
  (`dist/cli/plan.d.ts`, `dist/cli/options.d.ts` or others), declaration
  manifest hash, declaration count unchanged; bundle sizes for `dist/cli.js`
  and `dist/index.js` (small growth from validation/option plumbing; within
  existing +2% ceilings; compat expected unchanged).
- `test/fixtures/build/parity.json` via
  `npm run parity:update -- "--baseline=tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`
  (a label example at prep baseline; if a sibling changes the baseline first,
  use that exact landed label; always through npm, never invoke the script
  directly on Windows; keep the `2b57000` and `0.9.0` tokens asserted by
  `test/tooling/build-parity.test.ts`); update
  `test/tooling/build-parity.test.ts` (`EXPECTED_MANIFEST_SHA256`,
  `expectedPreChangeBytes`, `EXPECTED_PUBLIC_HASHES` only if measured changed,
  `EXPECTED_REPORT_SHA256` must equal measured pre-change report hash),
  `test/report/display-uri-hardening-s9.test.ts` (manifest prefix and bundle
  ceilings only as measured; keep report/public/`display-path` prefixes equal to
  measured baseline; this file is pinned at 2069/2069 `overLimit`, so pin
  updates must be line-neutral and add no lines),
  `test/pdf/pdf-sandbox.test.ts` (append `tagged` after `chromiumSandbox` in
  `PDF_OPTION_KEYS` in interface order; keep its sibling-presence/
  chromiumSandbox and no size/warning-option assertions intact),
  `test/pdf/pdf-size-warning-api.test.ts` (measured `dist/pdf.d.ts` and manifest
  hashes plus adding `tagged` in interface order to `PDF_OPTION_KEYS`; keep its
  no size/warning option guard unchanged), `test/tooling/report-surfaces.test.ts`
  only if `dist/index.d.ts` changed (expected unchanged).
- `--help` and bare usage bytes/SHA in `test/cli/cli-equivalence.test.ts`
  (intentional new line after `--pdf-sandbox`); keep `--capabilities` and
  `--version` rows equal to the measured pre-change baseline (1,464 B /
  `fa405b04…`, 7 B / `dc24feb5…`).
- `test/cli/capabilities.test.ts` additive rejection/help assertions only; keep
  schema-1 structure and byte/SHA pins equal to measured baseline. Add
  `--pdf-tagged` to existing rejection lists in
  `test/cli/cli-attachment-roots.test.ts`/capabilities help tests only where
  additive. Keep capabilities pins in `test/docs/pdf-format-docs-s17.test.ts`,
  `test/docs/pdf-header-docs-s18.test.ts`, `test/docs/agent-interface-docs.test.ts`
  and the `docs/AGENT-INTERFACE.md` JSON block equal to measured baseline.
- Update recorded measured bundle sizes in `DESIGN.md`/`docs/ARCHITECTURE.md`
  only if the docs already carry that number and it changed; never rewrite
  historical evidence.

### D6 — Alternatives, risks and migration

**Alternatives considered:**

- **Do nothing / browser print only:** no tagged option and no CLI/CI path;
  rejected for the B-027 trigger.
- **Add tags with a PDF post-processing library (pdf-lib/PDFKit/qpdf/etc.):**
  new dependency, extra parse/rewrite/re-layout semantics and no source HTML
  semantics; rejected (no new dependencies, existing Playwright option).
- **Make tagged output the default or automatic:** changes default PDF
  bytes/options, grows every PDF and still cannot claim compliance; rejected
  because defaults must stay unchanged and opt-in must be explicit.
- **Remediate report HTML markup first:** would change default report bytes and
  broaden scope into an accessibility audit; rejected for this change; a proven
  defect becomes a separate follow-up.
- **Silent fallback to untagged on engine rejection:** misleading for callers
  who asked for tagged output; rejected in favor of loud failure per existing
  PDF failure rules.
- **Expose Playwright's `outline` option (`generateDocumentOutline`)/
  bookmarks:** Playwright 1.66.1 supports it, but it is a separate feature not
  requested and Tolkira keeps it unexposed and unset; rejected.

**Risks / mitigations:**

- Over-promising compliance or accessibility → explicit best-effort/non-claim
  wording in docs, help and specs; manual audit required; no PDF/UA/WCAG claim.
- Chromium semantic gaps (reading order, alt text, tables, links, attachments)
  → documented limits, manual spot-check, follow-up issue if a proven report
  markup defect is found; no automatic remediation claimed.
- Chromium/Playwright version drift (peer `^1.65.0 || ^1.66.0`; marker names or
  tag sets may vary) → option verified in 1.65.1/1.66.1 types and current
  runtime; markers are asserted only on supported Playwright/Chromium versions;
  an engine accepting-but-ignoring `tagged` is not runtime-detected (no PDF
  structure parsing/validation); tests assert core markers/parity, not exact
  tag list/counts/sizes; engine rejection fails loudly with no fallback and the
  manual audit covers supported versions.
- Larger PDFs and print volume (probes +16.7% to +27.0%; landed `pdf-size-warning`
  advisory warning from `--max-size` applies when present: shared
  `--max-size` default 10 MB, strict-above exact bytes, one-decimal MiB-as-MB
  display, ordered post-write after report HTML warning/before skipped-attachment
  warning, plain English in every locale, silent API; hard cap/streaming remain
  unsupported; no new cap/fallback) → document size growth and the advisory
  warning, keep five-minute timeout/print volume rules and warning unchanged;
  PCA review measures fixture deltas and bundle growth.
- Default option/byte regression → omit `tagged` property when off/false; keep
  existing exact-option unit tests and default pins green; preserve landed
  sibling defaults (`paper`, `footer` 12 mm inset/literal caveat/narrow facts,
  `chromiumSandbox` default false/no fallback, shared `--max-size` warning);
  re-pin only measured intentional surfaces.
- Capabilities/docs pin drift → do not touch `capabilities.ts`; add rejection
  and short-help tests; verify unchanged byte/SHA pins, `reportWarnMb` shared
  default prose and landed rejections; intentionally re-pin only help/bare
  usage; keep landed sibling help/docs lines and resolve stale-claim/
  sibling-rebase findings in the pre-implementation and pre-archive gates;
  `llms.txt` is packed and docs checks exclude historical CHANGELOG sections
  and `docs/research/**`.
- Manual validation availability → record exact host/tool/limits honestly; if
  a screen reader is unavailable, record that limitation and make no
  screen-reader claim; coordinator gates on the recorded evidence.
- Security/offline → boolean option only; no new HTML/string sinks, escaping
  changes, network, file reads or attachment handling; existing HTTP(S) abort,
  CSP, landed sandbox caveat (`chromiumSandbox: false` default, opt-in
  `--pdf-sandbox` no silent fallback, verified user namespaces/no SUID helper)
  and escaping/attachment handling stay; no secrets or local paths added by
  tagging.

**Migration/rollback:** additive options only; no data migration. `tagged:
false`/omitted preserves the old behavior; removing the flag/option, docs and
pins together reverts the slice. Spec approval recorded 2027-01-01; no version
bump or release in this change; tagging/staging/publishing requires explicit
per-version maintainer approval. B-027 is recorded resolved in the branch; the
coordinator updates the GitHub issue/archive after merge/approval.

## Open Questions

None required for implementation. Product choices resolved here: flag/API names
`--pdf-tagged`/`PdfOptions.tagged`; off by default with unchanged defaults;
Chromium `tagged` only, no post-processing; no silent fallback; best-effort
wording with no compliance claim; no report HTML remediation; no bookmarks or
new dependencies; `--capabilities` stays schema-1 byte-identical with landed
rejections/`reportWarnMb` prose; manual reading-order/screen-reader spot-check
required at gate time with honest limits. Specs approved 2027-01-01 (card
`spec-approval-011`, "Alle 6 Specs freigeben (Empfohlen)"). Release
version/timing (possibly 0.11.0 "PDF delivery controls" minor) and the tracking
issue posting/implementation start remain maintainer-approved decisions.
