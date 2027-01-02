# Design

## Context

See `proposal.md` - Why. B-030 asks for custom PDF paper beyond A4/Letter; the
0.10.0 release tree exposes only `--pdf-format a4|letter` and
`PdfOptions.format?: 'a4' | 'letter'`, with A4 default, Letter opt-in, 12 mm
report CSS margins, `printBackground: true`, `preferCSSPageSize: true`,
Chromium-only rendering and opt-in header/page-number templates. The docs and
main `pdf-export` spec currently state that custom paper is unsupported and that
browser print is the custom-paper route; this change replaces that boundary
with opt-in dimensions in millimetres and resolves B-030.

Existing behavior evidence on the 0.10.0 tree (measure again at implementation
start; these values are indicative, not normative):

- `src/pdf.ts`: `PdfOptions` has `timeoutMs?`, `format?: 'a4' | 'letter'`,
  `header?`, `pageNumbers?`, `title?`. Validation runs before `loadChromium`
  and rejects invalid `format`/`header`/`pageNumbers`/`title` types.
  `printOptions` is `{ format: 'A4' | 'Letter', printBackground: true,
  preferCSSPageSize: true, displayHeaderFooter: false }`, with
  `displayHeaderFooter: true` plus `headerTemplate`/`footerTemplate` only when
  `header`/`pageNumbers` are enabled. It never passes an explicit margin
  object; the 12 mm inset comes from the report CSS `@page { margin: 12mm }`.
  The report CSS declares no `@page { size }`; `preferCSSPageSize: true` only
  lets a declared CSS size take priority.
- `src/cli/args.ts` owns `parsePdfFormat` (strict lowercase `a4`/`letter`);
  `src/cli/options.ts` requires `--pdf` before parsing values; `src/cli/plan.ts`
  copies `pdfFormat` only when present; `src/cli/execute.ts` `writePdf` builds
  `undefined` options by default (`src/cli/execute.ts:210-218`, guard checks
  `timeoutMs === undefined && format === undefined && !header && !pageNumbers`)
  and adds `{ timeoutMs, format, header/title, pageNumbers }` only for
  requested options; `src/cli.ts` prints the `--pdf-format` help line.
  `--pdf-format` is absent from `planCli`/`CliPlan` unless passed and adds no
  manifest/summary field.
- `src/cli/capabilities.ts` does not enumerate `--pdf-format`, `--pdf-header`,
  `--pdf-page-numbers` or other opt-in modifiers. The 0.10.0 tree emits 1,464 B
  at SHA-256 `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28`
  (`test/cli/cli-equivalence.test.ts`, `test/docs/pdf-format-docs-s17.test.ts`,
  `test/docs/pdf-header-docs-s18.test.ts`, `test/docs/agent-interface-docs.test.ts`);
  treat the implementation-start measurement as the baseline and do not re-pin
  them.
- Existing PDF evidence: `test/pdf/pdf-format-s17.test.ts`,
  `test/pdf/pdf-header-s18.test.ts`, `test/cli/pdf-format-cli-s17.test.ts`,
  `test/cli/pdf-header-cli-s18.test.ts`, `test/e2e/pdf.spec.ts` (Chromium
  A4 MediaBox 595.92 x 842.88 pt and Letter 612 x 792 pt, 12 mm insets ±2 pt,
  CLI/API parity) and `test/docs/pdf-format-docs-s17.test.ts` /
  `pdf-header-docs-s18.test.ts` (help/docs/capability guards).
- `test/report/display-uri-hardening-s9.test.ts` is at its `overLimit` ceiling
  (2069/2069 lines in `scripts/size-ratchet-allowlist.json`): any required edit
  must be in place, line-neutral (rewrite existing assertions/add no lines) and
  must not edit the allowlist.

Data flow (unchanged until the PDF boundary):

```
input files -> loaders/adapters -> Cucumber Messages envelopes
  -> report model + summary -> server-rendered HTML chunks -> one HTML string
  -> renderPdf(html, options) -> Playwright Chromium page.pdf -> PDF bytes
  -> atomic output write (report -> PDF -> email -> history -> ci-out -> index
     -> manifest -> stdout)
```

CLI path: argv -> `src/cli/args.ts` (`parsePdfPaper`) -> `src/cli/options.ts`
(`planOptions`: `--pdf` requirement, conflict, value parse) -> `src/cli/plan.ts`
(`CliPlan.pdfPaper?`) -> `src/cli/execute.ts` (`writePdf` -> `renderPdf`) ->
`src/pdf.ts` (re-validate, build `page.pdf` options). The API path calls
`renderPdf(html, options)` directly. No report model, HTML, CSS, catalog or
client-bundle path changes.

Relevant ADRs: ADR 0001 (own adapters and report shell), ADR 0002 (single ESM
package, Node >= 22), ADR 0004 (normalize input to Messages; one renderer),
ADR 0005 (server-rendered shell, progressive client only), ADR 0006 (inline
attachments, offline/CSP invariants) and ADR 0007 (optional PDF engine; this
change is an additive option on that engine, not a new engine or layout). No new
ADR is needed; ADR 0007's current-state notes are updated as a current doc
surface (its historical slice-1 decision text stays). No new runtime or dev
dependency: regex/`Number` validation, existing CLI plumbing and the
already-optional `playwright-core` peer suffice; no dependency approval or
alternatives analysis is required.

**Sequence, single writer and rebase (canonical for all six 0.11.0
PDF-delivery changes):** implementation/archive order is `pdf-paper-size` →
`pdf-footer-text` → `pdf-size-warning` → `pdf-os-sandbox` → `tagged-pdf` →
`email-default-wrap`, never concurrent; all pin-changing changes are sequential.
This change is first in that order. Shared files have a single writer at a time:
`src/pdf.ts`, `src/cli.ts`, `src/cli/args.ts`, `src/cli/options.ts`,
`src/cli/plan.ts`, `src/cli/execute.ts`, `test/e2e/helpers.ts`,
`test/cli/cli-equivalence.test.ts`, parity fixture/build-parity/display-uri/
report-surfaces pins, `docs/PDF.md`, `docs/AGENT-INTERFACE.md`,
`docs/LIMITATIONS.md`, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md` and the
help/docs surfaces. Each later change must rebase its MODIFIED requirement
blocks, docs/help text and parity pins on already-landed sibling changes before
implementation and before archive, preserving every landed sibling
option/requirement/status and removing stale "custom paper unsupported"/"only
deviations" claims; never archive a delta that drops a landed sibling option.
Sibling changes may be authored in parallel; do not edit their folders or
tracked files while planning. Measure the implementation-start tree (HEAD,
default PDF options/bytes, help/capabilities, bundle/declaration/parity values,
Playwright/Chromium version) as the baseline before editing; 0.10.0 values in
this design are historical/indicative only.

## Goals / Non-Goals

**Goals:**

- Add an opt-in custom PDF paper size in millimetres on CLI
  (`--pdf-paper <width>x<height>`) and API
  (`PdfOptions.paper?: { widthMm: number; heightMm: number }`) with strict,
  testable validation before input reads, engine launch or writes.
- Make paper dimensions mutually exclusive with `--pdf-format` / `format` with
  no silent precedence, and require `--pdf` like the other PDF-only options.
- Map validated dimensions to Chromium `width`/`height` in mm, preserve the
  12 mm `@page` margins, `preferCSSPageSize`, print palette, header/page-number
  templates and timeout behavior, and use width × height as given so
  orientation follows the dimensions (landscape is not a named option).
- Keep default A4/Letter print options and PDF bytes, default report/email/
  JSON/CI/history/manifest/index bytes and `--capabilities` schema-1 bytes
  unchanged relative to the measured pre-change baseline.
- Update help, docs, ledger, declarations, parity/tarball evidence and test
  surfaces deliberately; no default report-pin churn.

**Non-Goals:**

- No named landscape option or `landscape: boolean`; landscape stays
  unscheduled. No paper preset registry (A5/A3/Letter-named presets).
- No report CSS `@page { size }` change, no print-layout/content redesign, no
  new CSS/client script/catalog key/locale/UI.
- No PDF tagging (B-027), size cap/streaming (B-028), Chromium OS sandbox
  (B-029), custom footer text (B-022), PDF/A or browser-print changes.
- No capabilities schema bump, no summary/manifest schema field, no
  compatibility-shim paper option, no new public runtime export function, no
  new dependency or package-name change, no version bump/changelog release
  heading/tag/stage/publish.

## Decisions

### D1 - Options, API shape and validation rules

**CLI surface.**

- Add `--pdf-paper` as a `type: 'string'` option in `src/cli/args.ts` (accepts
  the equals form `--pdf-paper=100x150`, like `--pdf-format=letter`). Add
  `pdfPaper?: { widthMm: number; heightMm: number }` to `CliOptions` and
  `CliPlan`, set only when the flag was supplied; never add it to `CliPlan`
  properties when absent (`Object.hasOwn(plan, 'pdfPaper')` false, matching
  `pdfFormat`). `execute.ts` passes `paper` to `renderPdf` only when present;
  the no-option path keeps calling `renderPdf(html, undefined)`. The `writePdf`
  undefined-options guard must include `paper !== undefined`
  (`src/cli/execute.ts:210-218`) so a paper-only option set builds
  `{ paper: { widthMm, heightMm } }` instead of `undefined`.
- `--pdf-paper requires --pdf`: return
  `--pdf-paper requires --pdf` (same shape as `--pdf-format requires --pdf`)
  before parsing the value or loading inputs, next to the existing PDF requires
  checks in `planOptions`. It does not satisfy the at-least-one-output rule,
  writes nothing and does not call `renderPdf`.
- Mutual exclusion: when both raw option values are present
  (`parsed.values['pdf-paper'] !== undefined &&
  parsed.values['pdf-format'] !== undefined`, including `--pdf-format a4` and
  invalid values on either side), exit 2 with the exact message
  `--pdf-paper and --pdf-format cannot be combined; use one.` This check runs
  before value parsing for both options, so there is no silent precedence and
  no order-dependent winner. Existing `--pdf-format` requires-`--pdf` keeps its
  current position; `--pdf-paper` requires-`--pdf` follows it. The
  `--capabilities` no-other-option check stays earlier for parsed options.
- **CLI error taxonomy:** split parse-time failures from value-parser
  failures. Node `parseArgs` rejects (a) a missing value (`--pdf-paper` at the
  end), (b) an option-followed value (`--pdf-paper --pdf ...`, reported
  ambiguous) or a space-form leading-dash value (`--pdf-paper -100x150`,
  ambiguous because `normalizeDashValues` only normalizes
  `--slowest`/`--email-limit`) and (c) bare `--help --pdf-paper` before
  `planOptions` runs; all exit 2. The `parseArgs` error message (`planCli`
  failure message and the first `tolkira: ...` stderr line) names
  `--pdf-paper` **without** the syntax/bounds wording; full `runCli` stderr
  still appends `USAGE`, which contains the `--pdf-paper` help line with
  millimetres, 30–5000 bounds and two decimals, so tests assert the plan
  message/first error line, not whole-stderr absence of that wording.
  Help/version precedence applies only to value-bearing forms: `--help
  --pdf-paper nonsense` and `--version --pdf-paper nonsense` exit 0; bare
  `--help --pdf-paper` still exits 2.
  `parsePdfPaper` value errors cover every value that reaches it: ordinary
  space-form values, equals forms including `--pdf-paper=-100x150`, hostile
  control/newline text, and empty equals form (`--pdf-paper=`); they throw with
  the exact syntax/bounds message below.
- Value grammar: a single `<width>x<height>` token with one literal lowercase
  `x`; each dimension matches `^(?:0|[1-9]\d*)(?:\.\d{1,2})?$` (unsigned plain
  decimal, no whitespace, no `+`/`-`, no exponent, no comma, no leading zero
  alias, no trailing dot, at most two decimal places; `0` is syntactically
  parseable and then rejected by the range rule). After parsing both numbers,
  each must satisfy `30 <= value <= 5000`. Invalid input throws with the exact
  message
  `Invalid --pdf-paper "${oneLine(value)}". Use <width>x<height> in millimetres (30 to 5000 each, up to 2 decimals), for example 100x150.`
  (`oneLine` keeps hostile control/newline values inert in stderr; add a
  hostile control/newline test row). `parsePdfPaper` returns `{ widthMm: number;
  heightMm: number } | undefined`; `undefined` when the option is absent.
- Bounds justification: the report's print CSS fixes 12 mm on every side
  (24 mm total), so 30 mm is the smallest page that still leaves a positive
  content box (6 mm); below that a PDF page cannot show report content. 5000 mm
  sits below PDF 1.7's 14,400 pt (5080 mm) page-size ceiling and still covers
  A4/A3, posters, plotters, labels and receipt rolls. Two decimals give
  0.01 mm (about 0.028 pt) precision, finer than PDF point resolution, while
  keeping the CLI grammar and Chromium unit strings unambiguous; `100.00` and
  `100.5` are accepted, `100.123`, `.5` and `100.` are not.
- Accepted examples: `100x150`, `30x30`, `5000x5000`, `100.5x150.25`,
  `215.9x279.4` (Letter dimensions as custom mm), `100.00x150.0` (normalises to
  `100` and `150`). Parse-time rejection classes: missing value at end,
  `--pdf-paper --pdf ...` (ambiguous), space-form `--pdf-paper -100x150`
  (ambiguous), bare `--help --pdf-paper`. `parsePdfPaper`
  rejection classes: malformed (`100`, `100x`, `x150`, `100x150x200`,
  `100X150`, `100 x 150`, `100,5x150`, `.5x150`, `100.x150`, `+100x150`,
  `1e2x150`, `010x150`, empty/`--pdf-paper=`, invalid equals form), zero
  (`0x150`, `100x0`), negative via equals form (`--pdf-paper=-100x150`,
  `--pdf-paper=-1x150`), non-finite (`NaNx150`, `Infinityx150`), out-of-range
  (`29.99x150`, `100x5000.01`, `5001x100`) and hostile control/newline values
  (for example `100\nx150` or an ANSI/control-laden value, rendered one-lined
  without raw controls/newlines).

**API surface.**

- Extend `PdfOptions` in `src/pdf.ts`:
  `paper?: { widthMm: number; heightMm: number }`. Keep `format?: 'a4' |
  'letter'` unchanged. A nested object with explicit `widthMm`/`heightMm` names
  is the chosen shape: units are self-documenting, there is no tuple-order
  ambiguity, and it mirrors the CLI's width × height order without parsing a
  string twice.
- Validate in `renderPdf` before `loadChromium`/launch:
  - Conflict first: if `options.format !== undefined && options.paper !==
    undefined`, throw
    `Invalid paper: cannot combine with format; use one.` (names both; applies
    to `format: 'a4'` and invalid values too, before validating either value).
  - `paper === undefined` means absent (default path). Otherwise `paper` must
    be a non-null, non-array object with own `widthMm` and `heightMm`
    properties; each must be a `number` satisfying `Number.isFinite(v)`,
    `30 <= v <= 5000` and `Number(v.toFixed(2)) === v` (at most two decimal
    places). Any other value (null, array, function, missing/own-inherited
    mismatch, string, boolean, `NaN`, `Infinity`, zero, negative, below 30,
    above 5000, `100.123`) throws
    `Invalid paper: use widthMm and heightMm as numbers from 30 to 5000 mm with up to 2 decimals.`
    Extra object keys are ignored (no object spread into Chromium options).
  - Keep existing `format`, `header`, `pageNumbers`, `title` validation and
    defaults. Do not destructure `format = 'a4'` before the conflict check, so
    an absent `format` is not mistaken for an explicit one.
- CLI/API parity: a valid CLI parse produces the same `{ widthMm, heightMm }`
  numbers the API accepts; both reject the same value classes (CLI additionally
  enforces the lexical spelling of the same numeric rule). Tests pin parity.

### D2 - Chromium mapping and PDF geometry

- Build `page.pdf` options after validation:
  - no `paper`, no `format`/`format: 'a4'`: unchanged
    `{ format: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: false }`
    (+ header/footer fields only when enabled).
  - `format: 'letter'`: unchanged `format: 'Letter'` plus the same options.
  - valid `paper`: `{ width: `${widthMm}mm`, height: `${heightMm}mm`,
    printBackground: true, preferCSSPageSize: true, displayHeaderFooter: false }`
    and **no `format` key**. Playwright serialises the mm strings directly to
    Chromium; JS number stringification has no trailing zeros or exponent in the
    30–5000 two-decimal range (`100.50` -> `100.5mm`, `100` -> `100mm`).
    `header`/`pageNumbers` still set `displayHeaderFooter: true` and the
    existing templates; `title` stays the header label; `--pdf-timeout`/
    `timeoutMs` still bound load/font-image/print stages.
  - No margin object is added: the report's `@page { margin: 12mm }` remains the
    inset source, and `preferCSSPageSize: true` is retained. The report declares
    no CSS `size`, so Chromium `width`/`height` apply; caller HTML that declares
    `@page { size: ... }` still wins under `preferCSSPageSize` (existing
    semantics, documented in `docs/PDF.md` and `docs/AGENT-INTERFACE.md`).
  - Dimensions are used as given: `100x150` is portrait-shaped and `150x100`
    is landscape-shaped. No `landscape` option, CSS rotation or extra layout is
    added; named landscape remains unscheduled.
- **UXR decision (recorded):** custom paper is a print/delivery artifact, not a
  mobile/report-shell layout target. The 30 mm lower bound leaves 6 mm of
  content inside the fixed 12 mm margins; narrow pages wrap or clip wide
  matrices and are hard to read on screen. Docs state that narrow custom paper
  may wrap or clip matrices and point to a wider paper or browser print for
  wide runs. No report HTML, CSS or mobile UI change is made, so no separate
  UXR review is triggered; e2e asserts archive text and screenshots on
  100x150, not readability of every custom paper.
- Expected PDF MediaBox: convert each millimetre value to points with
  `mm * 72 / 25.4`. Tests assert new custom sizes against that nominal value
  within ±2 pt (about ±0.7 mm) because Chromium rounds CSS pixels and engine
  versions can drift slightly; this is tighter than the existing A4/Letter
  windows but still forgiving of sub-pixel rounding. Expected values:
  `100x150` -> 283.46 × 425.20 pt; `100.5x150.25` -> 284.88 × 425.91 pt;
  `215.9x279.4` -> 612 × 792 pt; `150x100` -> 425.20 × 283.46 pt;
  `297x210` -> 841.89 × 595.28 pt. Existing A4 (observed 595.92 × 842.88 pt)
  and Letter (612 × 792 pt) assertions and 12 mm inset (±2 pt) checks stay
  unchanged. The upper 5000 mm bound is a validation/mapping boundary, not an
  e2e render target (a 14,173 pt page is expensive to print); unit tests pin
  its exact `'5000mm'` string.

### D3 - Defaults, byte, help and capabilities invariants

- Without `--pdf-paper`/`paper`, every existing default and opt-in path stays
  byte-identical to the measured pre-change baseline: A4 default print options
  and PDF bytes, Letter mapping, report HTML, JSON summary, CI, email, history,
  manifest, index and `--capabilities`. The new option changes only the PDF page
  box/pagination of a run that opts in; report HTML in memory is unchanged.
- `--pdf-paper` is a modifier, not an output; `CliPlan` carries `pdfPaper` only
  when present; manifests keep their existing keys/artifacts and never add a
  paper field; summary schemas stay 2 and capabilities schema stays 1.
- `--capabilities` stays byte-identical to the measured pre-change baseline and
  does not enumerate `--pdf-paper` or any modifier field (same precedent as
  `--pdf-format`, `--pdf-header`, `--pdf-page-numbers`, `--email-meta`,
  `--static` and `--details`). Add `--pdf-paper` to the docs' modifier list,
  not to the capabilities JSON. `--capabilities --pdf-paper 100x150` exits 2
  with the existing `--capabilities takes no input and no other option; run
  tolkira --capabilities alone` message. Do not change capability pins in
  `test/cli/cli-equivalence.test.ts`, `test/cli/cli-attachment-roots.test.ts`,
  `test/docs/pdf-format-docs-s17.test.ts`, `test/docs/pdf-header-docs-s18.test.ts`,
  `test/docs/agent-interface-docs.test.ts` or the `AGENT-INTERFACE.md` example.
- Add one help line in `src/cli.ts` **immediately after the `--pdf-format`
  line** (S17 docs/CLI guards select the first line containing `--pdf-format`;
  never insert `--pdf-paper` before it), e.g.
  `      --pdf-paper <width>x<height> Custom PDF paper in millimetres (30-5000 each, up to 2 decimals, e.g. 100x150); needs --pdf, not --pdf-format`
  (tests match the flag, millimetres, bounds/precision, example, `--pdf`
  requirement and `--pdf-format` exclusion; spacing can follow adjacent lines).
  `--help` and bare usage bytes/SHA are intentionally re-pinned to the measured
  new values; `--version` and `--capabilities` rows stay unchanged.
  Value-bearing `--help --pdf-paper nonsense` and `--version --pdf-paper
  nonsense` keep precedence and exit 0; bare `--help --pdf-paper` (missing
  value) exits 2 from `parseArgs`. Its `planCli` error message/first
  `tolkira:` stderr line names `--pdf-paper` without the syntax/bounds
  wording, while full `runCli` stderr appends `USAGE` containing the
  `--pdf-paper` help line.

### D4 - Test strategy (ISTQB-style classes, unit/CLI/e2e and pins)

**Decision table for CLI/API paper handling:**

| `format`/`--pdf-format` | `paper`/`--pdf-paper` | `--pdf` | Outcome |
| --- | --- | --- | --- |
| absent | absent | absent/yes | unchanged default A4 (or no PDF) |
| `a4`/`letter` | absent | yes | unchanged A4/Letter mapping |
| absent | valid | yes | custom `width`/`height` mm, no `format` |
| `a4`/`letter` (or invalid) | present (valid/invalid) | yes | conflict error naming both, before value parse |
| absent | invalid syntax/range/type | yes | invalid paper error naming option, before launch/read/write |
| any | present | absent | `--pdf-paper requires --pdf` (CLI); API has no requires-pdf rule |
| absent | `undefined` property | n/a | absent/default path |
| `undefined` property | valid | yes/n/a | valid paper path (API/CLI absent-format) |

- **Unit API tests** (`test/pdf/pdf-paper.test.ts`, mocked engine; never launch
  Chromium in `npm run check`): source/declaration includes `paper?: {
  widthMm: number; heightMm: number }`; valid boundaries (`30x30`, `5000x5000`,
  fractional/integer values), invalid matrix (object type, missing/own props,
  non-number, NaN/Infinity, zero, negative, below 30, above 5000, >2 decimals,
  null/array/function), conflict with `format` including `'a4'` and invalid
  format, `{ format: undefined, paper: valid }` accepted, `{ paper: undefined }`
  default; rejects name `paper`/`format` and never call `chromium.launch`;
  mapping asserts exact print options (`width`/`height` strings, no `format`
  key, `printBackground`, `preferCSSPageSize`, `displayHeaderFooter`), header/
  title/pageNumbers/timeout composition templates unchanged, default/`{}`/
  `{ format: 'a4' }`/`{ format: 'letter' }` exact old options and engine bytes
  view; package-root `renderPdf` re-export parity.
- **CLI tests** (`test/cli/pdf-paper-cli.test.ts`, mocked `src/pdf.js` like
  S17/S18): plan `pdfPaper` only when passed and `pdfFormat` absent; accepts
  equals form and valid table; **parse-time vs value-error taxonomy**: missing
  value (`--pdf-paper` at end), option-followed value (`--pdf-paper --pdf
  ...`, ambiguous), space-form `--pdf-paper -100x150` (ambiguous) and bare
  `--help --pdf-paper` exit 2 from `parseArgs`; assert the `planCli` failure
  message / first `tolkira:` stderr line names `--pdf-paper` without
  syntax/bounds wording (full `runCli` stderr appends `USAGE` with the help
  line, so do not assert whole-stderr absence); values that reach
  `parsePdfPaper` (ordinary space-form values, `--pdf-paper=-100x150`,
  malformed/zero/non-finite/out-of-range/over-precision, hostile
  control/newline row such as `100\nx150`) exit 2 naming `--pdf-paper` with
  the exact syntax/bounds message and a one-lined value with no raw
  control/newline, before reading broken input or overwriting an existing
  output; value-bearing `--help --pdf-paper nonsense` /
  `--version --pdf-paper nonsense` exit 0; requires `--pdf` across surfaces
  (no output, `--out`, `--json`, `--email`, `--ci github`, `--ci markdown
  --ci-out`, `--manifest`, `--index`) naming `--pdf-paper` and `--pdf`;
  conflict with `--pdf-format a4|letter` exits 2 naming both and `cannot be
  combined`, before reads/writes, no precedence; composition with `--out`,
  `--email`, `--json`, `--manifest`, `--index`, `--ci`/`--ci-out`, `--locale`,
  `--static`, `--title`, `--pdf-header`, `--pdf-page-numbers`, `--pdf-timeout`
  passes `{ paper: { widthMm, heightMm } }` plus other options, including a
  paper-only option set (`writePdf` guard includes `paper !== undefined`), and
  keeps report/email/JSON/CI/manifest/history/index/confirmation bytes equal
  to the same run without paper; manifest has no paper field; default call
  options stay `undefined` and report/summary/default PDF bytes equal the
  measured pre-change baseline; help line sits immediately after the
  `--pdf-format` line; `--capabilities --pdf-paper 100x150` exit 2 and
  capabilities byte/SHA equal to baseline and free of `paper`/`pdfPaper`.
- **E2E Chromium tests** (`test/e2e/pdf-paper.spec.ts`, or extend
  `test/e2e/pdf.spec.ts` if it stays within its 600-line soft budget; add an
  optional `paper?: string` to `writePdf` in `test/e2e/helpers.ts`): Chromium
  only (`test.skip(browserName !== 'chromium', 'the PDF engine is Chromium')`),
  timeout 120–180 s. Assert `%PDF` header, MediaBox within ±2 pt of the mm→pt
  values, 12 mm insets within ±2 pt, embedded screenshots and archive text, no
  `about:blank`/URL/temp path/browser footer, CLI/API equivalent page counts
  and MediaBox. Required cases: keep existing A4 default and Letter PDF tests
  green (regression); custom `100x150`; fractional `100.5x150.25` (and
  `215.9x279.4` if kept concise); orientation `150x100` (width > height);
  `--pdf-header --pdf-page-numbers` composed with `--pdf-paper`; invalid and
  conflicting `--pdf-paper` CLI cases exit 2 with no PDF file written (no
  engine launch). Avoid rendering the 5000 mm boundary in e2e; unit mapping
  covers it. UXR decision recorded in D2: e2e checks text/screenshots on
  100x150, not readability of every custom paper or narrow-paper mobile layout.
- **Docs tests** (`test/docs/pdf-paper-docs.test.ts`): help line immediately
  after the `--pdf-format` line and docs for `--pdf-paper`,
  syntax/bounds/precision/conflict/requires-`--pdf`/orientation/parse-time
  taxonomy and API table/`PdfOptions.paper`; complete current-state surfaces
  checked: `README.md`, `llms.txt`, `docs/README.md`,
  `docs/AGENT-SNIPPET.md`, `docs/PDF.md`, `docs/AGENT-INTERFACE.md`
  (including the PDF option table ~line 1133 and `renderPdf` option list),
  `docs/LIMITATIONS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`,
  `docs/COMPATIBILITY.md`, `DESIGN.md`, `docs/BACKLOG.md`,
  `docs/DROP-IN-VALIDATION.md`, `docs/I18N.md` (review; no PDF catalog keys),
  `docs/adr/0007-optional-pdf-engine.md` and `GLOSSARY.md` (review); stale
  current "custom paper is not exposed"/"no custom paper" claims removed
  (historical `docs/CHANGELOG.md` sections and `docs/research/**` excluded);
  `docs/PDF.md` and `docs/AGENT-INTERFACE.md` keep `custom paper` and
  `landscape` wording plus a Chromium-only statement matching the S17
  `/Chromium[- ]only/i` guard (existing `Chromium only` already matches; use
  hyphenated `Chromium-only` when editing that line; never weaken the guard);
  capabilities stays equal to the measured pre-change baseline and free of
  paper fields; existing S17/S18 doc guards stay green without weakening:
  `pdf-format-docs-s17.test.ts` still finds `format?: 'a4' | 'letter'`,
  `format: 'A4'`/`'Letter'`, `custom paper`, `landscape`, `Chromium[- ]only`
  and default/unchanged wording;
  `pdf-header-docs-s18.test.ts` still finds header/page-number template/API
  wording; do not change their capability byte/SHA pins.
- **Pin/parity tests:** re-pin only `--help`/bare usage in
  `test/cli/cli-equivalence.test.ts`; keep version/capabilities equal to the
  measured pre-change baseline; keep default report/characterization/golden/
  CSS/client/email/JSON/CI/PDF pins equal to the measured baseline (no
  re-pin). `test/report/display-uri-hardening-s9.test.ts` is at its 2069/2069
  `overLimit` pin: update in place, line-neutral (rewrite existing assertions,
  add no lines, never edit the allowlist) if its manifest prefix/bundle
  ceilings move. Declaration surfaces: only `dist/pdf.d.ts` and
  `dist/cli/{args,options,plan}.d.ts` change (plus manifest/help/bundles);
  `dist/index.d.ts` re-exports `PdfOptions` and stays byte-identical, so
  `EXPECTED_PUBLIC_HASHES['dist/index.d.ts']`, compat declarations,
  `test/tooling/report-surfaces.test.ts` and the display-uri public hash stay
  baseline unless measured. Prefer new focused files to avoid growing pinned
  tests.

### D5 - Documentation, ledger and stale-copy updates

Update current-state doc surfaces only (exclude historical `docs/CHANGELOG.md`
sections and `docs/research/**`; keep `docs/DROP-IN-VALIDATION.md` history):

- Canonical surfaces to consider: `README.md`, `llms.txt`, `docs/README.md`,
  `docs/AGENT-SNIPPET.md`, `docs/PDF.md`, `docs/AGENT-INTERFACE.md` (including
  the PDF option table ~line 1133 and `renderPdf` option lists),
  `docs/LIMITATIONS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`,
  `DESIGN.md`, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md`, `docs/I18N.md`
  (where warning/copy relevant), `docs/adr/0007-optional-pdf-engine.md` and
  `GLOSSARY.md`; this change also touches `docs/COMPATIBILITY.md` and
  conditional `docs/CHANGELOG.md` `[Unreleased]`.
- `docs/PDF.md`: examples for `--pdf-paper 100x150`, `100.5x150.25` and
  `297x210` (orientation follows width × height); replace "Custom paper and
  landscape are not exposed" with the opt-in dimensions contract, 30–5000 mm,
  two decimals, lowercase `x`, mutually exclusive with `--pdf-format`, requires
  `--pdf`, exit 2 before reads/writes, value-error vs parse-time wording,
  Chromium `width`/`height` mm mapping and no `format` key, 12 mm CSS
  margin/`preferCSSPageSize` semantics, narrow custom paper matrix limitation
  (wraps/clips; use wider paper or browser print), header/page number
  composition, orientation/landscape boundary and default/Letter unchanged; API
  table row `paper` and `PdfOptions` paragraph (object type, validation,
  conflict, rejection before engine launch); Limits section: custom paper
  available via opt-in dimensions, landscape still not a named option, B-030
  resolved (keep B-022/B-027/B-028/B-029 references); keep `custom paper` and
  `landscape` wording plus a Chromium-only statement matching the S17
  `/Chromium[- ]only/i` guard (existing `Chromium only` is valid; use
  hyphenated `Chromium-only` when touching that line; do not weaken the
  guard).
- `docs/AGENT-INTERFACE.md`: PDF export examples/bullets for `--pdf-paper`
  (bounds/conflict/requires-`--pdf`/exit 2/default/unchanged) and
  `PdfOptions.paper` (`{ widthMm: number; heightMm: number }`, invalid and
  conflict rejection, orientation follows dimensions, landscape not exposed);
  update the PDF option table (~line 1133) and its
  `renderPdf(html, { timeoutMs, format, paper, header, pageNumbers, title })`
  API list; add `--pdf-paper` to the modifier rule list (not the capabilities
  JSON example or outputs list); replace the "no custom paper" scope summary
  with the opt-in paper fact; keep `custom paper` and `landscape` wording, a
  Chromium-only statement matching the S17 `/Chromium[- ]only/i` guard
  (existing `Chromium only` is valid; use hyphenated `Chromium-only` when
  touching that line) and existing S17/S18 wording the docs tests pin.
- `docs/LIMITATIONS.md` Print and PDF row: replace "no custom paper" with the
  opt-in paper contract, narrow-paper matrix limit and landscape-named-option
  limit; keep the rest of the row's PDF facts accurate.
- `docs/PRODUCT.md` PDF export section + Deferred/later: remove custom paper
  (B-030) from deferred items, mention opt-in dimensions and narrow custom
  paper limit, keep landscape unscheduled (and the named B-022/B-027/B-028/
  B-029 items).
- `docs/ARCHITECTURE.md` `src/pdf` section, CLI synopsis/contract and
  `renderPdf` option list: add `paper`, mm mapping, bounds/conflict/parse-time
  taxonomy, orientation, narrow-paper limit and `preferCSSPageSize` semantics;
  `DESIGN.md` PDF bullet ~394-410: add opt-in custom dimensions, narrow-paper
  and landscape named-option boundary; `docs/COMPATIBILITY.md` ~223-227:
  replace "no custom paper" with opt-in `--pdf-paper`;
  `docs/AGENT-SNIPPET.md` ~135-145: mention `--pdf-paper` and remove "custom
  paper" from the absent list; `README.md` PDF section ~74-94, `docs/README.md`
  ~17 and `llms.txt` ~35-36/113-123: mention `--pdf-paper` and update
  limits/custom-paper wording.
- `docs/BACKLOG.md`: B-030 row moved/updated to Resolved with this change,
  custom paper rules and tests; update PDF slice note (custom paper resolved;
  landscape unscheduled; keep S17 Letter history and B-022/B-027/B-028/B-029);
  keep historical dated notes. `docs/DROP-IN-VALIDATION.md`: record the new
  PDF host-row result without rewriting history.
  `docs/adr/0007-optional-pdf-engine.md`: record the later opt-in custom-paper
  slice in the existing later-slices note and update the current-state
  consequence that lists custom paper as future B-030/out-of-scope, preserving
  the historical slice-1 decision text. `docs/I18N.md` review: no PDF catalog
  keys are added; update only if warning/copy wording is affected.
  `GLOSSARY.md` review: no PDF-paper term conflict expected; add/update only if
  needed. `docs/CHANGELOG.md` `[Unreleased]`: add a bullet only if the
  coordinator requests release-prep text; no version bump/heading; leave
  historical sections untouched.
- Native help/docs error strings: use `oneLine` on the CLI value in the error
  message; API errors contain only fixed text and field names, no user value.
  Document that parse-time missing/ambiguous values exit 2 via `parseArgs`;
  the `planCli` message/first `tolkira:` stderr line names `--pdf-paper`
  without syntax/bounds wording, full `runCli` stderr appends `USAGE` with the
  help line, and values reaching `parsePdfPaper` carry the exact syntax/bounds
  message.

### D6 - Declarations, build parity, packaging and tarball

- Public/declaration impact: `PdfOptions` gains `paper`, so only
  `dist/pdf.d.ts` and CLI declarations `dist/cli/{args,options,plan}.d.ts`
  change (plus the declaration manifest); `dist/index.d.ts` only re-exports
  `PdfOptions` and stays byte-identical.
  `EXPECTED_PUBLIC_HASHES['dist/index.d.ts']`, compat declarations,
  `test/tooling/report-surfaces.test.ts` and the
  `test/report/display-uri-hardening-s9.test.ts` public hash stay at baseline
  unless measured (expected unchanged; if a hash moves without an intended
  public type change, stop and diagnose). `dist/cli.js`/`dist/index.js` sizes
  change by the small validation/help additions. `dist/cli/capabilities.d.ts`
  stays unchanged and capabilities bytes stay unchanged. Compat bundles/
  declarations and `test/tooling/package-pdf.test.ts` dependency checks are
  expected unchanged because the shim exposes no PDF option; verify and re-pin
  only measured changes. No new source file, script, asset, fixture or tarball
  entry is expected (`npm run package:check` measures actual entries).
- After `npm run build`, record the implementation-start pre-change baseline
  (public hashes, declaration manifest/counts, dist/tarball counts, bundle
  sizes, report hash, help/capabilities bytes) and run
  `npm run parity:update -- "--baseline=pdf-paper custom paper over 0.10.0 release on 0.9.0 baseline 2b57000"`
  through npm (never invoke the script directly on Windows; keep the
  `2b57000`/`0.9.0` tokens asserted by `test/tooling/build-parity.test.ts`; if
  another sibling landed despite the canonical order, adapt the descriptive
  prefix while still measuring/recording the actual baseline and rebasing on
  it). Inspect the `test/fixtures/build/parity.json` diff to confirm only
  expected declarations (`dist/pdf.d.ts`, `dist/cli/{args,options,plan}.d.ts`),
  manifest hash, measured bundle bytes/ceilings and baseline label change;
  report `sha256`, default PDF/email/summary/CI pins and public declarations
  only change if actually measured. Update
  `test/tooling/build-parity.test.ts` (`EXPECTED_MANIFEST_SHA256`,
  `expectedPreChangeBytes`, `EXPECTED_REPORT_SHA256` equal to the measured
  pre-change report hash; leave `EXPECTED_PUBLIC_HASHES` including
  `dist/index.d.ts` at baseline unless measured),
  `test/report/display-uri-hardening-s9.test.ts` (update in place,
  line-neutral: 2069/2069 `maxLines`, manifest prefix and bundle ceiling pins
  from the new fixture; keep public hash, report prefix and
  `dist/display-path.d.ts` prefix at baseline unless measured; never edit the
  allowlist) and keep `test/tooling/report-surfaces.test.ts` at baseline unless
  measured. Keep the existing +2% ceiling rule
  `floor(preChangeBytes * 1.02)`; never raise a ceiling manually. Record
  measured deltas under the B-088 2% stop rule (a PDF-only additive CLI/API
  option is expected small; investigate any bundle > +2% before proceeding).

## Alternatives considered

- **String `paper` API or top-level `widthMm`/`heightMm`** (rejected): a string
  duplicates CLI parsing in the API and hides units; top-level fields add
  ungrouped options and a second conflict source. `paper: { widthMm, heightMm }`
  is explicit, grouped and additive.
- **Extending `format` with a custom union or template string** (rejected):
  breaks the existing exact-literal `'a4' | 'letter'` contract and blurs named
  formats with dimensions; a separate `paper` option keeps conflict explicit.
- **`--pdf-paper 100x150mm` or separate `--pdf-paper-width`/`-height`**
  (rejected): redundant units and extra flags; a single mm token with mandatory
  dimensions matches the "width x height" product rule.
- **Parser-default precedence (`paper` wins over `format`, or `format` wins)**
  (rejected): silent precedence makes an accidental pair ambiguous; explicit
  exit-2/API rejection is testable and matches the no-silent-precedence rule.
- **Landscape boolean or named presets** (rejected/unscheduled): dimensions
  already express orientation; a boolean multiplies combinations and named
  presets add a registry, aliases and docs without solving a new case. Both are
  non-goals; the docs state landscape as a named option remains unscheduled.
- **Injecting CSS `@page { size }` into the report HTML** (rejected): would
  change report HTML/CSS and the default byte contract, and mixing caller CSS
  with Chromium page options is more fragile than validated `width`/`height`.
- **Flattening bounds or allowing any finite positive number** (rejected):
  near-zero pages cannot show content inside 12 mm margins and sizes above the
  PDF page ceiling are invalid; precision beyond 0.01 mm adds no printable
  detail. The chosen grammar is linear and easy to explain in `--help`.
- **Re-pinning report/characterization pins** (rejected): no report HTML, CSS,
  catalog or client change is needed; only opt-in PDF bytes, help, declarations
  and bundle/parity surfaces move.
- **Adding a new dependency or PDF library** (rejected): the existing optional
  `playwright-core` peer already accepts `width`/`height`; Node built-ins and
  current helpers cover validation.

## Risks / Trade-offs

- **Narrow pages paginate heavily and read poorly on mobile:** 30 mm leaves
  6 mm content after 12 mm margins, so text wraps to many pages and wide
  matrices may clip/wrap. UXR decision recorded in D2: custom paper is a
  print/delivery artifact; docs state the limitation (use wider paper or
  browser print); no report CSS/HTML/mobile UI change. Mitigation: 30 mm lower
  bound, tests use practical 100x150/100.5x150.25 sizes and avoid rendering
  5000 mm in e2e, existing `--pdf-timeout` applies.
- **Chromium MediaBox drift:** different Chromium versions can round page
  boxes slightly. Mitigation: mm×72/25.4 nominal with ±2 pt custom tolerance,
  existing A4/Letter windows untouched, `docs/PDF.md` keeps the "not a pixel
  contract / not byte-deterministic across engines" limit.
- **`preferCSSPageSize` can supersede paper if report CSS later declares
  `@page size`:** today it declares no size, so paper wins; a future CSS change
  would override it. Mitigation: keep and test `preferCSSPageSize: true`,
  document the semantic and flag it for any future print CSS work.
- **Float precision checks in the API:** `Number(v.toFixed(2)) === v` enforces
  the two-decimal rule without decimal-string parsing; test integer, one- and
  two-decimal values, `100.55`, `215.9`, `100.123` reject and non-finite values
  reject before `toFixed`. CLI and API use the same numeric bounds/two-decimal
  contract.
- **Help/capability pins:** capabilities must stay byte-identical, while help
  re-pins. Mitigation: explicit pin check tasks and docs guards; never edit
  `capabilities.ts` or re-pin capabilities assertions; only re-pin help/bare
  usage after measurement; help line stays immediately after `--pdf-format` so
  S17 first-line guards keep matching the format line.
- **Sibling changes in the 0.11.0 PDF group:** canonical order is
  `pdf-paper-size` → `pdf-footer-text` → `pdf-size-warning` →
  `pdf-os-sandbox` → `tagged-pdf` → `email-default-wrap`, never concurrent;
  shared files have one writer at a time. Mitigation: measure the
  implementation-start baseline, own only this change's files/tasks, keep
  requirements/docs/help inclusive, never edit sibling folders, and rebase
  MODIFIED blocks/docs/pins on landed siblings before implementation/archive
  while preserving every landed option; never archive a delta dropping a landed
  option.
- **Validation error reflection / hostile CLI input:** error text includes the
  raw value for `parsePdfPaper` errors; `oneLine` strips controls/newlines and
  quotes the value, matching existing `--pdf-format`/`--pdf-timeout` style.
  Parse-time failures come from `parseArgs`; the `planCli` message/first
  `tolkira:` line names `--pdf-paper` without syntax/bounds wording, while
  full `runCli` stderr appends `USAGE` containing the help line. API errors
  contain fixed text only. No user value enters HTML/templates; dimensions are
  numeric mm strings.
- **Public declaration assumption:** `dist/index.d.ts` only re-exports
  `PdfOptions` and is expected byte-identical; only `dist/pdf.d.ts` and
  `dist/cli/{args,options,plan}.d.ts` change. Mitigation: verify measured
  hashes; keep `EXPECTED_PUBLIC_HASHES['dist/index.d.ts']`, compat declarations,
  `report-surfaces.test.ts` and the display-uri public hash at baseline unless
  measured, and stop/diagnose an unexpected change rather than blind re-pin.
  `test/report/display-uri-hardening-s9.test.ts` is at 2069/2069 overLimit:
  update in place, line-neutral, never edit the allowlist.
- **Rollback/migration:** additive options only; no data migration. Reverting
  code, docs, declarations, help and parity pins together restores the prior
  default and pins. Existing commands and API calls keep working unchanged.

## Verification plan

- Focused unit/CLI: `npx vitest run` on `test/pdf/pdf-paper.test.ts`,
  `test/pdf/pdf.test.ts`, `test/pdf/pdf-format-s17.test.ts`,
  `test/pdf/pdf-header-s18.test.ts`, `test/cli/pdf-paper-cli.test.ts`,
  `test/cli/cli-pdf.test.ts`, `test/cli/pdf-format-cli-s17.test.ts`,
  `test/cli/pdf-header-cli-s18.test.ts`, `test/cli/cli-equivalence.test.ts`,
  `test/cli/capabilities.test.ts`, `test/cli/cli-attachment-roots.test.ts`,
  `test/docs/pdf-paper-docs.test.ts`, `test/docs/pdf-format-docs-s17.test.ts`,
  `test/docs/pdf-header-docs-s18.test.ts`, `test/docs/agent-interface-docs.test.ts`.
- Browser: focused Chromium PDF tests (`test/e2e/pdf.spec.ts` and
  `test/e2e/pdf-paper.spec.ts`) during the slice, then full
  `npm run test:e2e` across Chromium, Firefox and WebKit at 320/390/768/1024/
  1440 px plus 320 px at 200 % text zoom.
- Pins/parity: `npm run build`, guarded `npm run parity:update` via npm,
  `test/tooling/build-parity.test.ts`,
  `test/report/display-uri-hardening-s9.test.ts` (in place, line-neutral,
  2069/2069), `test/tooling/report-surfaces.test.ts` (baseline unchanged unless
  measured), `test/tooling/package-pdf.test.ts`, `npm run package:check`,
  `git diff --exit-code package.json package-lock.json THIRD-PARTY-NOTICES.md`.
- Gates: `npm run hygiene`, `npm run check`, `npm run test:e2e`,
  `npm run package:check`, the relevant PDF DROP-IN host rows in
  `docs/DROP-IN-VALIDATION.md` (or a written approved exception), and
  `openspec validate pdf-paper-size --strict` with zero warnings.
- Reviews: PIR + DXR before code; after implementation SCR, CR, DAR and STR,
  plus triggered SEC (validation/CLI error reflection/Chromium option injection,
  no network/URL/date/path leak), PCA (bundle/ceiling delta, O(1) validation,
  PDF page-volume note) and CMP (user-facing PDF option parity); ILA not
  triggered (no UI/catalog/localized string change). UXR is recorded as not
  triggered (no report shell/CSS/mobile UI change; narrow custom paper
  wrap/clip is documented as a print/delivery limit and e2e checks 100x150
  archive text/screenshots).

## Open Questions

None required for implementation. Product choices resolved here: CLI grammar
`<width>x<height>` in mm, 30–5000 mm and two decimals, explicit conflict with
format, dimensions determine orientation with no named landscape option,
`paper: { widthMm, heightMm }` API shape, `--capabilities` stays schema-1
byte-identical and the flag is a documented modifier, canonical six-change
order and single-writer/rebase rules, and custom paper resolves B-030 while
landscape remains unscheduled.
