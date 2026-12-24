# S16 implementer evidence

Date: 2026-12-22
Status: complete; task 16.2 is ticked after final review PASS (SCR/CR/STR/ILA
initial; DAR/SEC/UXR after fixer `78190e3`). No release, tag, stage or publish.
Meta-issue: #38.

## Commits

- `e7c816f` test(s16): add email error snippet red tests (#38) — Red record
  [`red-run-s16.md`](red-run-s16.md): 24 targeted tests (12 API/rendering, 6
  CLI, 6 docs/help/catalog); 22 failed, 2 default-off byte-identity guards
  passed; synthetic legacy fixture `test/fixtures/legacy/email-errors-s16.json`
  and provenance.
- `6c19c06` feat(s16): add opt-in email error snippets (#38) — shared
  failure-message helper, email option/snippet rendering, CLI wiring, catalog
  key, docs, pins, parity fixture, host/ILA/UXR evidence and the three Red
  test-defect corrections below.
- `78190e3` docs(s16): fix DAR/SEC/UXR blockers and 100 KB caveat (#38) —
  fixer: corrected privacy/accuracy docs (opt-in unredacted producer/failure
  text, paths/tokens possible, no stale `location-free` claim), added the
  100 KB caveat across EMAIL/LIMITATIONS/BACKLOG/DESIGN and related
  docs/design/spec, and extended `test/email-errors-docs-s16.test.ts` (6 → 8
  tests) with privacy and 100 KB caveat assertions.

## What was implemented

- `src/summary.ts`: shared `ERROR_STATUSES` and `selectFailureMessage` (first
  error-status `failed`/`undefined`/`ambiguous` step message, then first
  non-passed/non-skipped step message; `undefined` when no step message).
  `src/ci.ts` reuses the helper and keeps its `Scenario failed` fallback;
  existing CI bytes are unchanged.
- `src/email.ts`: `EmailOptions.includeErrors?: boolean` (default false).
  Validation runs at the top of `renderEmail` before rendering (including
  empty/passed/unknown summaries): any non-`undefined`, non-boolean value
  throws `Invalid includeErrors: use true or false.` naming `includeErrors`.
  When enabled, each listed failed row (respecting `maxFailed`) shows one
  escaped snippet under localized `email.errorLabel` (`Error`/`Fehler`):
  selection uses the shared helper; sanitization strips ANSI/OSC/C0/C1
  controls, DEL and bidi marks, collapses newlines/tabs/Unicode separators and
  whitespace runs to single spaces, omits empty/whitespace/control-only
  messages, caps at 200 content code points plus an ellipsis when truncated
  without splitting surrogate pairs, and HTML-escapes. Step bodies, step
  names, tags, suggestions, definitions and attachment content stay out.
  Default/`false`/`undefined` output remains byte-identical to 0.8.0; 50
  typical long rows with 200-code-point escaped snippets stay under 100 KB,
  while escape-heavy names or messages can exceed it (100 KB caveat documented
  in EMAIL/LIMITATIONS/BACKLOG/DESIGN; fixer `78190e3`).
- `src/cli/args.ts`, `src/cli/plan.ts`, `src/cli/execute.ts`: boolean
  `--email-errors`; requires `--email` (missing email exits 2 with
  `--email-errors requires --email` before reads/writes; empty `--email` keeps
  `--email requires a file path`); value forms fail via parseArgs as
  no-argument/boolean errors; help/version precedence and
  `--capabilities --email-errors` rejection are preserved; plan carries
  `emailErrors: true` only when enabled; `executePlan` passes `includeErrors`
  only when enabled. `--capabilities` bytes are unchanged.
- `src/cli.ts`: help line `--email-errors   Opt-in short failure snippets (off
  by default); needs --email`.
- `src/i18n/locales/en.json`, `de.json`, generated `src/i18n/catalogs.ts`:
  `email.errorLabel` (`Error` with description / `Fehler`); 18 `email.*` keys
  in parity. S15's exact key-list pin and `test/email-catalog.test.ts` updated
  to 18.
- Docs: `docs/EMAIL.md`, `docs/AGENT-INTERFACE.md`, `docs/I18N.md`,
  `SECURITY.md` (opt-in, unredacted producer/failure text, 200-code-point cap,
  100 KB budget, stale “no error messages”/“no steps or errors” wording
  removed), plus `docs/LIMITATIONS.md`, `docs/PRODUCT.md`,
  `docs/ARCHITECTURE.md`, `docs/AGENT-SNIPPET.md`, `DESIGN.md` and
  `docs/DROP-IN-VALIDATION.md`; B-025 updated to the remaining `--meta` item
  with the error-snippets subset recorded as resolved. Fixer `78190e3` also
  corrected README/PLAYWRIGHT-JSON/BACKLOG wording, the S16 design, proposal
  and report-rendering/email-summary specs, and removed stale unconditional
  "stay under 100 KB" and `location-free` claims.
- Deliberate pins: help/bare usage now 3,139 B, SHA-256
  `5ba4a42a3792109d93f05884e2e12ce0cec4163ccab0135750dfeb9d8dbd3eee`;
  capabilities unchanged 1,463 B, SHA-256
  `846c2768fbe78f4ea31b26a433d3cd7e7769da52aca26bfbfacb9d3d7a10040e`;
  `test/fixtures/build/parity.json` regenerated with baseline
  `0.8.0 release tree at 4248020 with version literal 0.8.0; S15 adds
  EmailOptions.maxFailed; S16 adds EmailOptions.includeErrors` (74
  declarations, 81 dist entries, 100 tarball entries; manifest
  `832cda83cef008fa50cf92815553e299d88e3c16ec2c5329a3ea24f51c1d599d`;
  public declaration hashes and default report hash `df1f7203…` unchanged;
  `dist/email.d.ts` and `dist/summary.d.ts` changed additively).
  `test/display-uri-hardening-s9.test.ts` manifest prefix updated to
  `832cda83` and cli ceiling pin to 489,500 B.

## Red test-defect corrections

Recorded in `red-run-s16.md` as well; no assertion was loosened:

1. CLI before-read case passed `--email existing` while expecting the
   missing-`--email` error; it now uses `--out existing` with `--email-errors`
   (no `--email`), keeping all assertions and matching the S15 pattern.
2. Emoji truncation regex `/😀+…/` lacked `u`, so it matched one emoji; added
   `u` so the test checks the 200-code-point run.
3. German label test used scenario name `Deutscher Fehler`, which contributed a
   second `Fehler` to the strict label count; renamed to `Deutscher Bericht`
   and kept `labelCount(...) === 1`.

## Budget and measured bundles

Initial S16 build measured `dist/cli.js` 488,957 B and `dist/index.js`
416,901 B (both over the then-current ceilings 487,500/416,800 B). Reuse and
compaction first (shared failure helper, no duplicate status set, shorter
message/validation, compact snippet function and label markup) brought the
build to `dist/cli.js` 488,794 B and `dist/index.js` 416,770 B. Under the
recorded 2026-12-22 lead budget decision under user autonomy, only
`dist/cli.js` was raised stepwise from 487,500 B to 489,500 B; `dist/index.js`
stays 416,800 B, compat stays 18,715/306 B and the client cap stays 17,000 B.
The fresh 2026-12-22 public-safe market comparison found no peer with an equal
or superset feature list; Tolkira remains the qualified smallest feature-rich
single-file offline report on the tested shared fixtures (peers can lead on
specific axes; the bundle ceiling is an engineering budget, not a
market-relative requirement). S20 re-baselines final 0.9.0 sizes. The fixer
`78190e3` changed docs/tests only; these bundles are final for the S16 tree.

| Bundle | Measured | Ceiling | Headroom |
| --- | ---: | ---: | ---: |
| `dist/cli.js` | 488,794 B | 489,500 B | 706 B |
| `dist/index.js` | 416,770 B | 416,800 B | 30 B |
| `dist/compat/cucumber-html-reporter.js` | 18,696 B | 18,715 B | 19 B |
| `dist/compat/cucumber-html-reporter.cjs` | 300 B | 306 B | 6 B |
| `CLIENT_SCRIPT` | 16,604 B | 17,000 B | 396 B |

## Verification

- S16 targeted: 24/24 at implementation `6c19c06` (12 API/rendering, 6 CLI, 6
  docs/help/catalog). Fixer `78190e3` added 2 docs tests (docs file 6 → 8), so
  final S16 targeted is 26/26 (12 API, 6 CLI, 8 docs), re-verified at HEAD
  `aa6756a`.
- Related email/CLI/capabilities/i18n/docs/parity suites: 427 passed, 1
  Windows-only skipped after the final build (19-file focused run earlier: 722
  passed, 2 skipped).
- `npm run check` green at the implementation gate `6c19c06`: 180 files, 3,918
  passed, 63 skipped; coverage 96.47% statements / 91.65% branches / 97.33%
  functions / 97.55% lines; i18n check, assets, typecheck, lint, knip, format
  check and build green. Fixer `78190e3` added 2 docs tests only (no `src` or
  bundle change).
- `npm run package:check`: 100 tarball entries, publint and attw green.
- `npm run test:e2e`: full suite 666 passed / 12 skipped / 0 failed (2.1 min);
  `test/e2e/email.spec.ts` 24/24 across Chromium, Firefox and WebKit,
  including new opt-in snippet tests (English/German hostile fixture at
  600/320 px; 50-row hostile-snippet run under 100 KB at 600/320 px and 320 px
  at 200% text with no overflow, script or link).
- `npm run hygiene`: ok; `npm audit`: 0 vulnerabilities; `npx openspec validate
  ci-gate-agent-model --strict`: valid; `npm run format:check`: clean.

## Host email evidence (rows 1–5)

All five required hosts were checked on the built `dist/cli.js` and
`dist/index.js` (implementation tree `6c19c06`; fixer `78190e3` changed
docs/tests only) with the pinned 0.8.0 host inputs reused from
`%TEMP%\tolkira-0.8.0-host-row1` through `%TEMP%\tolkira-0.8.0-host-row5`
(host suites, Maven and Docker were not re-invoked; evidence root
`%TEMP%\tolkira-s16-hosts`, outputs and `results.json` not committed; no packed
tarball, full packed matrix at S20). Six input variants were checked: row 1
story JSON, row 2 `out.json` and `out.ndjson`, row 3 Playwright JSON, row 4
Surefire directory and row 5 Cucumber-JSON. All passed (`EMAIL S16 ROW 1 OK`
through `EMAIL S16 ROW 5 OK`):

- Default API emails matched installed 0.8.0 byte-for-byte (row 1 4,929 B
  `6C807BA6…`; row 2 JSON/NDJSON 4,963 B `B6B4A9C8…`; row 3 4,699 B
  `8A43B7EE…`; row 4 4,697 B `24C37590…`; row 5 4,476 B `17AE046C…`), and CLI
  default/`--email-errors` runs exited 0 with identical `--json` stdout and
  report bytes.
- Rows 1–2 have one failed scenario each: `includeErrors` added one `Error`
  label and one snippet (API/CLI bytes 4,929 → 5,076 B row 1; 4,963 → 5,242 B
  row 2); German CLI runs used the `Fehler` label prefix. Row 2's producer
  failure message itself contains the word `Error` and a local path; it is
  shown unredacted when opted in, as documented.
- Rows 3–5 have zero failed scenarios: `includeErrors` added no label or
  snippet and API/CLI bytes stayed identical to default.
- Limitations: host data has 0–1 failures per row, so multi-row/multi-snippet
  and hostile fixture behavior are covered by the S16 unit/CLI tests and the
  email browser spec rather than host artifacts; host inputs are English
  (German CLI was also checked on rows 1–2); no packed tarball until S20. The
  under-100 KB fixtures use typical long names/hostile snippets; escape-heavy
  names or messages can exceed the 100 KB budget (documented caveat).

## ILA / UXR checks

- ILA: 18 `email.*` keys in both catalogs with `email.errorLabel`
  `Error`/`Fehler`; English description non-empty; German CLI/API output uses
  the `Fehler` label prefix and no English `Error` label prefix; producer
  message text stays verbatim (including a producer word `Error` in host row
  2). No English fallback appears in German labels.
- UXR: opt-in snippets in English and German render escaped hostile text with
  no markup/script/link, no horizontal overflow at 600/320 px, and the 50-row
  hostile-snippet email stays under 100 KB at 600/320 px and 320 px at 200%
  text (all body computed font sizes doubled once after load). Default-off
  email bytes stay identical to 0.8.0.

## Documentation, privacy and pins

- Privacy wording final after fixer `78190e3`: `--email-errors`/`includeErrors`
  is opt-in; snippets are sanitized but unredacted producer/failure text and
  may contain paths, user names or tokens; default emails stay 0.8.0
  byte-identical and add no source-location fields; there is no redaction
  mode. Documented in `SECURITY.md`, `docs/EMAIL.md`,
  `docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`, `README.md`,
  `docs/PLAYWRIGHT-JSON.md` and `docs/BACKLOG.md`.
- 100 KB caveat (fixer `78190e3`): 50 typical long names/snippets stay under
  100 KB; escape-heavy names or failure messages can exceed it. Recorded in
  `docs/EMAIL.md`, `docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`,
  `docs/BACKLOG.md`, `DESIGN.md` and the S16 design/spec; stale unconditional
  "stay under 100 KB" and `location-free` claims removed. S16 docs tests assert
  the caveat and the absence of stale wording.
- Pins verified at `78190e3`: help/bare usage 3,139 B SHA-256
  `5ba4a42a3792109d93f05884e2e12ce0cec4163ccab0135750dfeb9d8dbd3eee`;
  capabilities unchanged 1,463 B SHA-256
  `846c2768fbe78f4ea31b26a433d3cd7e7769da52aca26bfbfacb9d3d7a10040e`;
  parity baseline and manifest `832cda83…` with 74 declarations / 81 dist
  entries / 100 tarball entries; display-uri test manifest prefix `832cda83`
  and cli ceiling pin 489,500 B; public declaration hashes and default report
  hash `df1f7203…` unchanged.
- B-025: error-snippets subset resolved in S16 (`docs/BACKLOG.md`); `--meta`
  in the email remains open under B-025 (P3).

## Reviews, CI and residuals

- Final reviews PASS: SCR, CR, STR, ILA initial; DAR, SEC, UXR after fixer
  `78190e3`. Fixer resolved DAR/SEC/UXR blockers (unredacted producer text and
  privacy wording, stale `location-free` claims, 100 KB caveat) in docs,
  design/proposal/spec and extended `test/email-errors-docs-s16.test.ts`
  (6 → 8 tests); no `src` change and no assertion weakened.
- Observed GitHub Actions runs (2026-12-22):
  - `e7c816f` (Red): CodeQL `51167038332` success; Scorecard `51167038576`
    success; CI `51167038424` failure as expected on the S16 Red tests
    (hygiene and workflows succeeded; e2e/package skipped).
  - `6c19c06` (implementation): CodeQL `51170938653` success; Scorecard
    `51170938599` success; CI `51170938663` cancelled by the following push
    after workflows, check (22/24/26), hygiene, check-windows and package
    succeeded; e2e and e2e-macos cancelled.
  - `78190e3` (fixer): CodeQL `51174217602` success; Scorecard `51174217763`
    success; CI `51174217844` failure caused only by S17 Red tests from
    `bf206df` (`test/cli-pdf.test.ts`, `test/pdf-format-s17.test.ts`,
    `test/pdf-format-cli-s17.test.ts`, `test/pdf-format-docs-s17.test.ts`; no
    S16 test failed; hygiene and workflows succeeded; e2e/package skipped).
  - At observation on HEAD `aa6756a`: Scorecard `51178030304` success; CI
    `51178030389` and CodeQL `51178029971` in progress. Post-docs CI
    coordinator-updated if pending.
- Residuals:
  - `dist/index.js` has only 30 B headroom under the unchanged 416,800 B
    ceiling; the next code change touching index may need reuse/compaction or
    a measured budget decision, and S20 re-baselines final 0.9.0 sizes.
  - Host rows have 0–1 failures per input; multi-row snippet behavior is
    covered by unit/CLI/browser fixtures. Host inputs are English (German CLI
    checked on rows 1–2); built CLI only, no packed tarball; host suites, Maven
    and Docker were not re-run; full packed host matrix, release changelog and
    final parity re-baseline remain S20.
  - 100 KB is a typical-data budget, not a hard cap; escape-heavy names or
    messages can exceed it (documented caveat).
  - No release, tag, stage or publish was performed.
