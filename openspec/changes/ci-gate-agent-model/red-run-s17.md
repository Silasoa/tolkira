# TDD-Red record — S17 PDF paper format (B-030)

Date: 2026-12-22
Scope: task 17.1 of `ci-gate-agent-model` (meta-issue #38).

No production code, CLI help, documentation, generated artifact or existing
default byte pin was changed in this Red slice. The new tests are written
against the approved S17 spec/design contract; the default A4/print-state,
report/summary byte and capabilities pins pass on the pre-implementation tree.

## Test-side files changed

New test files:

- `test/pdf-format-s17.test.ts` — 7 API/engine-mock tests:
  - `PdfOptions` declaration contains `format?: 'a4' | 'letter'`.
  - Invalid API `format` values (`null`, numbers, booleans, `''`, `'A4'`,
    `'Letter'`, `'LETTER'`, mixed case, whitespace-padded, `'custom'`,
    `'landscape'`, `'a5'`, objects, arrays, `NaN`, function) reject with a clear
    error naming `format` and both `a4`/`letter`, before `chromium.launch`,
    `newPage` and `page.pdf`.
  - Default A4 print state/bytes unchanged: no options receives exactly
    `{ format: 'A4', printBackground: true, preferCSSPageSize: true,
    displayHeaderFooter: false }`, returns the engine byte view and keeps the
    300,000 ms timeout.
  - `{}`, `{ format: undefined }` and explicit `{ format: 'a4' }` all keep that
    exact default print state/bytes.
  - `format: 'letter'` maps to Chromium `format: 'Letter'` with every other
    print option unchanged, offline routing/launch unchanged and the same
    default timeout.
  - `format: 'letter', timeoutMs: 120_000` keeps Letter print options and
    applies the timeout.
  - Package-root `renderPdf` matches the letter behavior and rejects invalid
    format before launch.
- `test/pdf-format-cli-s17.test.ts` — 7 CLI tests:
  - `--pdf-format a4|letter` maps to plan `pdfFormat` (absent by default,
    present for both values and the equals form); composes with
    `--pdf-timeout`.
  - Without `--pdf`, exits 2 naming `--pdf-format` and requiring `--pdf`
    before reads/writes across no-surface, `--out`, `--json`, `--email`,
    `--ci github`, `--ci markdown --ci-out`, `--manifest` and `--index`; a
    broken input is not parsed and an existing target stays untouched.
  - Invalid/uppercase/mixed-case/custom/landscape/a5/whitespace-padded/empty/
    equals-empty/missing values exit 2 naming `--pdf-format` (not `Unknown
    option`) before reads/writes; broken input is not parsed and no PDF/report
    is written.
  - Explicit `a4` and `letter` pass API-level `{ format: 'a4' }` /
    `{ format: 'letter' }` to `renderPdf` and write engine bytes unchanged;
    `letter` + `--pdf-timeout 120000` passes
    `{ timeoutMs: 120_000, format: 'letter' }`.
  - Composition with report, PDF, email, JSON stdout and manifest keeps report
    bytes equal to the plain report/default report pin, JSON stdout byte-equal
    to the no-PDF baseline (`PDF written` suppressed), manifest artifacts
    `report`/`pdf`/`email` in order with no `pdfFormat` field, and a
    `--static --pdf --pdf-format letter --locale de --title Brief` PDF-only run
    writes only `run.pdf` from German script-free HTML.
  - Default CLI PDF call carries no format/timeout; default report SHA-256
    `fa54b095cd451eafd8401f0db7aaff4da30a32e9258e47138a6564c52a1ea352`
    and default summary SHA-256
    `09c4be0d7b20f5f9981521956e94d3b7cffc7a932856850090d49c3cce9b2da8` for
    `test/fixtures/messages/screenshot.ndjson` with title `S17 default` stay
    unchanged.
  - `--help`/`--version` precedence is preserved with `--pdf-format nonsense`;
    `--capabilities --pdf-format a4` exits 2 with the capabilities-alone
    message and clean `--capabilities` has no `pdf-format`/`pdfFormat` field.
- `test/pdf-format-docs-s17.test.ts` — 4 style-audit docs/help tests:
  - `--help` lists `--pdf-format` with lowercase `a4`/`letter`, default copy and
    `--pdf` requirement.
  - `docs/PDF.md` documents `--pdf-format`, `format?: 'a4' | 'letter'`,
    mapping `format: 'A4'`/`format: 'Letter'`, default, exact lowercase, exit 2,
    `--pdf` requirement, unchanged default options/bytes, API invalid rejection,
    keeps custom paper/landscape unsupported and Chromium-only, and removes
    stale “Letter and custom paper are not exposed” / “A4 portrait only” /
    “no Letter or custom paper” / “Letter/custom paper is B-030” statements.
  - `docs/AGENT-INTERFACE.md` documents `--pdf-format` and `PdfOptions` format
    (`a4`/`letter`, default, validation, `--pdf` requirement, exit 2, lowercase,
    unchanged defaults), keeps custom paper/landscape limits and removes stale
    “Letter/custom paper and landscape are not exposed”, “It is A4 portrait
    only (no Letter/custom paper)” and “`PdfOptions` has only the optional
    `timeoutMs`” statements.
  - Capabilities remain unchanged: 1,463 B, SHA-256
    `846c2768fbe78f4ea31b26a433d3cd7e7769da52aca26bfbfacb9d3d7a10040e`, no
    `pdf-format`/`pdfFormat` field.

Modified existing tests:

- `test/pdf.test.ts` — updated the existing default print-state pin
  description/comment to the S17 MODIFIED A4/header-free requirement and typed
  the mocked `page.pdf` options; assertions unchanged (still exact A4 print
  state).
- `test/cli-pdf.test.ts` — extended the existing help pin test to require the
  `--pdf-format` line with `a4`, `letter` and `--pdf` (no other assertions
  changed).
- `test/e2e/helpers.ts` — `writePdf` accepts `format?: 'a4' | 'letter'` and
  appends `--pdf-format`; `readPdf` comment generalized from A4 MediaBox to page
  MediaBox.
- `test/e2e/pdf.spec.ts` — added the Chromium-only Letter smoke test:
  `--pdf-format letter` CLI PDF asserts Letter MediaBox (~612×792 pt), 12 mm
  print inset, complete German archive text/screenshots and no browser
  URL/footer; `renderPdf(reportHtml, { format: 'letter', timeoutMs: 120_000 })`
  asserts the same Letter dimensions/inset/content and equal page count; the
  existing A4 default tests stay as A4 guards.

## Commands and results

Targeted Red run (Windows host, Node v26.15.1):

```text
npx vitest run test/pdf-format-s17.test.ts \
  test/pdf-format-cli-s17.test.ts test/pdf-format-docs-s17.test.ts \
  test/pdf.test.ts test/cli-pdf.test.ts test/cli-plan.test.ts \
  test/cli-plan-options.test.ts test/capabilities.test.ts \
  test/agent-interface-docs.test.ts \
  --reporter=json --outputFile=.tmp/s17-red.json
```

Result: 9 files, 183 tests: **15 failed**, 168 passed, 0 skipped. All 14 new
S17 failures are in the new S17 tests plus the updated existing help pin in
`test/cli-pdf.test.ts`; the 4 passing new S17 tests are the default/guard pins.

| File | Failed | Passed | Skipped | Total |
| --- | ---: | ---: | ---: | ---: |
| `test/pdf-format-s17.test.ts` | 5 | 2 | 0 | 7 |
| `test/pdf-format-cli-s17.test.ts` | 6 | 1 | 0 | 7 |
| `test/pdf-format-docs-s17.test.ts` | 3 | 1 | 0 | 4 |
| `test/cli-pdf.test.ts` | 1 | 24 | 0 | 25 |
| `test/pdf.test.ts` | 0 | 16 | 0 | 16 |
| `test/cli-plan.test.ts` | 0 | 39 | 0 | 39 |
| `test/cli-plan-options.test.ts` | 0 | 75 | 0 | 75 |
| `test/capabilities.test.ts` | 0 | 7 | 0 | 7 |
| `test/agent-interface-docs.test.ts` | 0 | 3 | 0 | 3 |

Targeted Letter PDF e2e Red run (Chromium project, local Playwright browsers):

```text
npx playwright test test/e2e/pdf.spec.ts --project=chromium -g "Letter" --reporter=list
```

Result: 1 failed (the new Letter test exits at `writePdf` with
`tolkira: Unknown option '--pdf-format'`, expected exit 0).

Also run and green on this Red tree: `npm run typecheck`, `npm run lint`,
`npx oxfmt --check` on all changed test files. No browser was launched by the
vitest run.

## Failing tests (expected vs actual)

Expected: CLI accepts `--pdf-format a4|letter` (exact lowercase), requires
`--pdf`, rejects invalid/empty/missing values with exit 2 before reads/writes,
keeps plan `pdfFormat` absent by default, passes `format` to `renderPdf` and
composes with PDF-only/report/email/JSON/manifest/static/locale/title/timeout;
API `PdfOptions.format?: 'a4' | 'letter'` defaults A4 and maps Letter to
Chromium `format: 'Letter'` with the existing print state unchanged, rejects
invalid values naming `format` and both values before launch, and keeps default
bytes/options unchanged; help/PDF/AGENT-INTERFACE document the option and
remove stale Letter-not-exposed wording; capabilities stay unchanged; default
report/summary bytes stay pinned.

Actual: `--pdf-format` is an unknown CLI option (parse error before all
validation); `PdfOptions` has no `format` declaration and `renderPdf` ignores
the property, always printing `format: 'A4'` and never rejecting invalid
values; `PdfOptions` type lacks `format`; help/PDF/AGENT-INTERFACE lack the new
option/mapping copy and retain stale Letter-not-exposed statements; e2e Letter
CLI exits 2 with `Unknown option '--pdf-format'`.

### API — `test/pdf-format-s17.test.ts` (5 failed, 2 passed)

| # | Test | Expected | Actual |
| --- | --- | --- | --- |
| 1 | declares `format?: 'a4' \| 'letter'` | interface field present | interface block lacks `format` |
| 2 | rejects invalid format values before launch | error naming `format`, `a4`, `letter`; no launch/newPage/pdf | returns PDF bytes (`format: null` starts with `expected Uint8Array to be an instance of Error`); invalid ignored |
| 3 | keeps default A4 print state/bytes unchanged | exact default `page.pdf` options + bytes view + default timeout | **PASS** (guard) |
| 4 | `{}`/`format: undefined`/`format: 'a4'` same default | all three exact A4 options/bytes | **PASS** (guard; currently ignores format) |
| 5 | maps letter to Chromium Letter | `page.pdf` called with `format: 'Letter'` and same print state | called with `format: 'A4'` |
| 6 | letter + timeoutMs | Letter print options + 120,000 ms timeout | `page.pdf` called with `format: 'A4'` |
| 7 | package-root letter/invalid parity | root export maps Letter; invalid rejects before launch | root maps `format: 'A4'`; invalid does not reject |

### CLI — `test/pdf-format-cli-s17.test.ts` (6 failed, 1 passed)

| # | Test | Expected | Actual |
| --- | --- | --- | --- |
| 1 | plan mapping + absent default | `plan.pdfFormat` absent by default, `a4`/`letter` mapped, equals form, timeout composition | `expected a plan, got Unknown option '--pdf-format'` |
| 2 | requires `--pdf` before reads/writes | plan/CLI error requiring `--pdf`; no outputs/broken input parsed | `Unknown option '--pdf-format'` |
| 3 | invalid/uppercase/empty/missing values | exit 2 naming `--pdf-format`, not `Unknown option`, no reads/writes | `Unknown option '--pdf-format'` |
| 4 | passes options + timeout composition | `{ format: 'a4' }`, `{ format: 'letter' }`, `{ timeoutMs: 120000, format: 'letter' }` | CLI exits 2 with `Unknown option '--pdf-format'` |
| 5 | composition with report/email/JSON/manifest/static/locale/title | all outputs succeed; report/JSON bytes equal defaults; manifest artifacts ordered; Letter options passed | CLI exits 2 with `Unknown option '--pdf-format'` |
| 6 | default CLI PDF/report/summary guards | no format/timeout; report/summary SHA pins match | **PASS** |
| 7 | help/version precedence + capabilities rejection | help/version exit 0 with format; capabilities-alone error; clean caps token-free | `--help --pdf-format nonsense` exits 2 with `Unknown option '--pdf-format'` |

### Docs/help — `test/pdf-format-docs-s17.test.ts` (3 failed, 1 passed) and `test/cli-pdf.test.ts` (1 failed, 24 passed)

| # | Test | Expected | Actual |
| --- | --- | --- | --- |
| 1 | `--help` line for `--pdf-format` | line with `a4`, `letter`, default and `--pdf` requirement | no such help line (`undefined`) |
| 2 | PDF.md option/API/mapping/limits | `--pdf-format` + API `format?: 'a4' \| 'letter'`, mapping, validation, stale text removed | `--pdf-format` absent |
| 3 | AGENT-INTERFACE.md option/API/limits | `--pdf-format`, `PdfOptions` format, validation, stale text removed | `--pdf-format` absent |
| 4 | capabilities unchanged | 1,463 B hash `846c2768…` and no pdf-format token | **PASS** (guard) |
| 5 | existing `cli-pdf.test.ts` help pin | help `--pdf-format` line with `a4`/`letter`/`--pdf` | stale help has no `--pdf-format` |

## Implementer touchpoints and ambiguities

- Touchpoints: `src/pdf.ts` (`PdfOptions.format?: 'a4' | 'letter'`, validate
  before `loadChromium`/launch naming `format` and accepted values, map
  `a4` -> `'A4'` and `letter` -> `'Letter'`, keep
  `printBackground`/`preferCSSPageSize`/`displayHeaderFooter`/margins/default
  timeout unchanged, reject unknown/uppercase/empty/non-string values),
  `src/cli/args.ts` (`pdf-format` string option, strict lowercase parser),
  `src/cli/plan.ts` (`CliOptions.pdfFormat`, `CliPlan.pdfFormat?`, require
  `--pdf`, validate before reads/writes, absent unless flag set),
  `src/cli/execute.ts` (`writePdf` takes format and passes `{ format }` only
  when present, preserving `{ timeoutMs }`/no-options default forms),
  `src/cli.ts` (help line + existing help size/hash pin), `docs/PDF.md`,
  `docs/AGENT-INTERFACE.md` (and DAR should also update stale Letter-not-
  exposed wording in `README.md`, `docs/LIMITATIONS.md`, `docs/PRODUCT.md`,
  `docs/COMPATIBILITY.md`, `docs/BACKLOG.md`, `DESIGN.md` if touched by the
  docs review; tests only pin PDF/AGENT-INTERFACE per contract).
- Plan property name: no spec/design literal names the plan property; tests
  expect `pdfFormat` on `CliPlan` (consistent with `pdfTimeout`/`emailLimit`).
  If the implementer chooses another name, update the Red helpers and contract
  wording, not the behavior.
- Explicit `--pdf-format a4` is expected to pass `{ format: 'a4' }` to
  `renderPdf` and keep `plan.pdfFormat === 'a4'`; the absent flag stays absent
  and default call options stay undefined/no format/no timeout. Existing
  `test/cli-pdf.test.ts` exact timeout pins (`{ timeoutMs: 120_000 }`,
  `{ timeoutMs: 2_147_483_647 }`) must keep passing unchanged.
- API invalid error tests require the message to name `format` and both
  accepted values `a4` and `letter`; validation must happen before engine
  launch/newPage/pdf.
- Default byte pins: `test/fixtures/messages/screenshot.ndjson` with title
  `S17 default` gives report SHA-256
  `fa54b095cd451eafd8401f0db7aaff4da30a32e9258e47138a6564c52a1ea352` and
  summary SHA-256
  `09c4be0d7b20f5f9981521956e94d3b7cffc7a932856850090d49c3cce9b2da8` on the
  current 0.8.0 tree; S17 must not change them. Capabilities pin stays
  1,463 B / `846c2768fbe78f4ea31b26a433d3cd7e7769da52aca26bfbfacb9d3d7a10040e`.
- Existing deliberate pins likely need updating by the implementer: help/bare
  usage row in `test/cli-equivalence.test.ts` (currently 3,139 B / `5ba4a42a…`)
  and `test/fixtures/build/parity.json` (baseline note, `dist/pdf.d.ts`,
  `dist/cli/plan.d.ts`/related declaration hashes, public/declaration manifest
  if declarations change, bundle ceiling entries); regenerate with
  `npm run parity:update` only after deliberate review.
- Budget: current measured S16 bundles are `dist/cli.js` 488,794 B against
  489,500 B (706 B headroom) and `dist/index.js` 416,770 B against 416,800 B
  (30 B headroom); compat 18,696/18,715 B and 300/306 B; client cap 17,000 B.
  S17 adds CLI/plan/execute/pdf option code and will likely exceed one or both
  ceilings (especially `dist/index.js` with 30 B headroom). Measure the build,
  reuse/compact where possible, and if still over, raise the ceiling(s) with a
  recorded measured budget decision under the existing autonomy/parity fixture
  update; S20 re-baselines final 0.9.0 sizes.
- Host evidence: implementer must record PDF/print host rows 1–5 or a written
  approved exception; the Letter e2e smoke is Chromium-only and skips on
  Firefox/WebKit by the existing `browserName` guard (unit engine-mock pins
  cover the engine options without launching a browser). The e2e test also
  asserts API/CLI Letter parity on the same report HTML/engine and uses
  `pdfOptions` as a temporary cast keeping the Red tree typechecking until
  `PdfOptions.format` lands; remove the cast if lint flags it after the
  interface change.

## Implementer test-defect correction

Recorded in `s17-evidence.md` as well; no assertion was loosened:

1. `test/pdf-format-cli-s17.test.ts` mocks `../src/pdf.js` with only
   `renderPdf`, but the capabilities check in the last CLI test calls
   `capabilitiesJson()`, which imports `DEFAULT_TIMEOUT_MS` from `pdf.js`. On
   the Red tree that test failed earlier on `Unknown option '--pdf-format'`; once
   help/version precedence passed, the mock lacked the export. The mock now also
   exposes `DEFAULT_TIMEOUT_MS: 300_000` (matching the other CLI tests); all
   assertions are unchanged.
