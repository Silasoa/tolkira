# Implementation evidence — pdf-os-sandbox (B-029, issue #51)

Date: 2027-01-01. Branch `main`, implementation-start HEAD `1f38c60`
(`docs(openspec): record pdf-os-sandbox PIR/DXR PASS and task 1.3 (B-029)`),
with the TDD-Red tests from `red-run.md` uncommitted in the working tree. Host:
Windows `win32`/x64, Node `v26.15.1`, npm `12.2.3`, Vitest `5.1.2`,
Playwright/`playwright-core` `1.66.1`. Tasks 3.1–4.4 implemented; tasks 5.x/6.x
remain open (Linux proof, negative control, DROP-IN host rows, full gate,
reviews, archive, release). `baseline-evidence.md` and `red-run.md` are
preserved unchanged.

## Implementation summary

- **3.1 `src/pdf.ts`:** added `chromiumSandbox?: boolean` to `PdfOptions`
  (`/** Enable the Chromium OS sandbox; off by default. */`) after `footer`;
  non-boolean values reject with `Invalid chromiumSandbox: use true or false.`
  before `loadChromium()`; omitted/`false` launches exactly `{ headless: true }`
  with no `chromiumSandbox` key; `true` launches exactly
  `{ headless: true, chromiumSandbox: true }` once; the single launch's
  missing-browser error keeps `INSTALL_GUIDANCE`; other sandboxed launch
  failures use the fixed one-line `SANDBOX_GUIDANCE` with `{ cause: error }`
  (non-root, Linux sandbox support/user namespaces, container, omit option; no
  raw detail); no retry/fallback; print/HTML/wait/bytes/close/call-order and
  landed sibling options unchanged; default no-sandbox failure path unchanged.
- **3.2 CLI plumbing:** `src/cli/args.ts` adds boolean `pdf-sandbox`;
  `src/cli/options.ts` adds `CliOptions.pdfSandbox?: boolean`, the
  `--pdf-sandbox requires --pdf` presence check (after the empty `--pdf` path
  check and before reads/writes), parse-error one-lining naming the option, and
  `pdfSandbox: true` only when enabled; `src/cli/plan.ts` adds
  `CliPlan.pdfSandbox?: boolean` only when enabled; `src/cli/execute.ts`
  `writePdf` guard uses `sandbox === undefined` (i.e. treats
  `sandbox !== undefined` as enabled) alongside `timeoutMs`, `format`, `paper`,
  `footer`, `header`, `pageNumbers` (never `title`) and forwards
  `chromiumSandbox: true` only when enabled; `src/cli.ts` adds the help line
  after `--pdf-footer`:
  `      --pdf-sandbox    Launch Chromium with the OS sandbox (no silent fallback); off by default, needs --pdf`.
  `src/cli/capabilities.ts` untouched; capabilities stays 1,464 B /
  `fa405b04…` and rejects `--capabilities --pdf-sandbox` with the
  capabilities-alone message.
- **3.3 evidence:** focused API/CLI suites, the gated Chromium sandbox smoke on
  this Windows host (`TOLKIRA_PDF_SANDBOX_E2E=1`, non-Chromium skip intact) and
  the unchanged `test/e2e/pdf.spec.ts` matrix on Chromium all passed; details
  below.
- **4.1 docs:** updated every canonical current-doc surface (`README.md`,
  `llms.txt`, `docs/README.md`, `docs/AGENT-SNIPPET.md`, `docs/PDF.md`,
  `docs/AGENT-INTERFACE.md`, `docs/CI.md`, `docs/COMPATIBILITY.md`,
  `docs/LIMITATIONS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`,
  `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md` pending-row note,
  `docs/adr/0007-optional-pdf-engine.md`, `SECURITY.md`, `docs/CHANGELOG.md`
  `[Unreleased]`) per D3/D4. Default stays `chromiumSandbox: false`
  (`--no-sandbox`) with CSP + escaped-attachment boundary and container/VM
  advice; opt-in `--pdf-sandbox`/`chromiumSandbox: true` is defense-in-depth
  with no silent fallback, root/container limits, Linux sandbox support (user
  namespaces/verified host-supported mechanism and runtime/seccomp policy),
  Windows/macOS OS sandbox, and provisional SUID-helper wording not presented as
  available until the non-root Linux proof (task 5.1). `PdfOptions` sentences in
  `docs/PDF.md` and `docs/AGENT-INTERFACE.md` were reworded to drop
  `is unchanged`/`unchanged` while retaining "adds no size or warning option",
  silent `renderPdf` and CLI-only warning. `GLOSSARY.md` and `docs/I18N.md`
  needed no edit (stale-list/term checks clean; existing "PDF size warning" term
  preserved). Landed paper/footer/header/page-number/size-warning facts and
  resolved B-022/B-028/B-030 entries preserved; B-029 resolved in BACKLOG/ADR.
  `docs/DROP-IN-VALIDATION.md` records only that the `--pdf-sandbox` host-row
  check is pending task 5.2; no host row result is claimed.
- **4.2 help pin:** `--help` and bare usage are both 4,038 B / SHA-256
  `4cd58bbcfbe0da0ae3cd18f971c90ff36598043235a58f2444e405ce2ff366a7`
  (baseline 3,929 B / `22252241…`; +109 B from the single new `--pdf-sandbox`
  help line after `--pdf-footer`, landed sibling lines/order and `--max-size`
  unchanged). `--version` stays 7 B / `dc24feb5…`, `--capabilities` stays
  1,464 B / `fa405b04…`; `test/cli/cli-equivalence.test.ts` updated only those
  two help/usage pins and verified the help diff vs baseline is the one new
  line.
- **4.3 parity re-pin:** ran `npm run build` and guarded
  `npm run parity:update -- "--baseline=pdf-os-sandbox over pdf-size-warning over
  pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline
  2b57000"`. Diff vs the landed `pdf-size-warning` fixture is limited to:
  baseline label; declaration manifest hash; `dist/pdf.d.ts`,
  `dist/cli/args.d.ts`, `dist/cli/options.d.ts`, `dist/cli/plan.d.ts` hashes;
  `dist/cli.js` and `dist/index.js` `preChangeBytes`/`ceilingBytes`. Public
  declaration hashes, report hash, counts, compat bundles and
  `dist/cli/execute.d.ts` are unchanged (measured and equal to baseline).
- **4.4 packaging:** `npm run package:check` passed (publint good, tarball 106
  entries, attw only the pre-existing ignored node10 compat resolution),
  `git diff --exit-code -- package.json package-lock.json
  THIRD-PARTY-NOTICES.md` exited 0; no new source/dist/tarball/declaration entry
  and no catalog/client/CSS change.

## Test defect corrected (transparent record)

The TDD-Red help assertions in `test/cli/pdf-sandbox-cli.test.ts:391` and
`test/docs/pdf-sandbox-docs.test.ts:214` used `/^\s*--email <file>\b/`; a word
boundary after `>` before a space cannot match any valid help line (current or
baseline), making the intended "email line after `--pdf-sandbox`" assertion
unsatisfiable. Changed only the boundary to `/^\s*--email <file>(?=\s|$)/` in
both files; the assertion's semantics (exactly one email help line after the
sandbox line) are unchanged, not weakened. No other Red assertion was edited
except the sanctioned measured pins/title in
`test/pdf/pdf-size-warning-api.test.ts` (task 4.3).

## Measured CLI surface (post-change)

Measured from the fresh `npm run build` tree (`node dist/cli.js`):

| Invocation | Exit | Stream | Bytes | SHA-256 |
| --- | ---: | --- | ---: | --- |
| `--help` | 0 | stdout | **4,038** | `4cd58bbcfbe0da0ae3cd18f971c90ff36598043235a58f2444e405ce2ff366a7` |
| bare usage (`[]`) | 2 | stderr | **4,038** | `4cd58bbcfbe0da0ae3cd18f971c90ff36598043235a58f2444e405ce2ff366a7` |
| `--version` | 0 | stdout | **7** | `dc24feb5bd35084d8ae32a4eafbec12352707d4662401fcbcc9bbd696cde77a9` |
| `--capabilities` | 0 | stdout | **1,464** | `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28` |

- `--capabilities` stays schema 1, byte-identical to baseline, free of
  `pdf-sandbox`/`pdfSandbox`, and rejects `--capabilities --pdf-sandbox` with
  exit 2 and the capabilities-alone message; AGENT-INTERFACE JSON block stays
  byte-equal.

## Measured bundles, declarations and parity fixture

| Surface | Bytes | Ceiling | Headroom | SHA-256 |
| --- | ---: | ---: | ---: | --- |
| `dist/cli.js` | **516,719** (+1,157 vs 515,562) | 527,053 (`floor(1.02×)`) | 10,334 | `c37980d5abb0f231b76c187bd9e97c3baa247e849ff4fa8da2bf500fc1e8d7bc` |
| `dist/index.js` | **441,094** (+669 vs 440,425) | 449,915 (`floor(1.02×)`) | 8,821 | `f218bdf605cdb17a2df0b98b4a22ceb738ce40aef59b8b3105ea30814f009bde` |
| `dist/compat/cucumber-html-reporter.js` | 18,761 (unchanged) | 19,136 | 375 | `8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60` |
| `dist/compat/cucumber-html-reporter.cjs` | 300 (unchanged) | 306 | 6 | `9b06de9cca8471d62d8e13a3cde0848f6149ce7f97b48301f36f85de0aa32f64` |

Ceilings are the fixture values (`floor(preChangeBytes * 1.02)`), never raised
manually. Counts unchanged: **83 declarations** (82 `.d.ts` + 1 `.d.cts`),
**90 dist entries**, **106 tarball entries**; source maps and shebang unchanged.
Declaration manifest SHA-256:
`c86b8236827edd98a0136b375d62b752f6a32688a59fbf9ea8b23e27f6653968` (was
`6c30b2d7…`).

Changed declaration hashes (fixture and built match):
- `dist/pdf.d.ts` 1,343 B
  `53167a13741f020bb8c50655e6edda7a8a4e6c47ea5bf247c44eb677605c8d8b`
  (adds `chromiumSandbox?: boolean`; keeps landed `paper`/`footer`/header/
  page-number fields).
- `dist/cli/args.d.ts` 2,416 B
  `0838bb56dae7c43bc00f9327cad300bf90c6e8d3b9790617790944c93dd20bcd`
  (adds `'pdf-sandbox'`; keeps landed paper/footer option types).
- `dist/cli/options.d.ts` 1,651 B
  `cb7ada56924ef32dcde512a200af7331e957f9cecdfc64aa38cbf72dd4645a12`
  (adds `pdfSandbox?`; keeps landed `pdfPaper?`/`pdfFooter?`).
- `dist/cli/plan.d.ts` 3,121 B
  `eacc0585583c1aba2f817d65cbd1c70361bdea7719f1dac70866e0d1878d52c6`
  (adds `pdfSandbox?`; keeps landed `pdfPaper?`/`pdfFooter?`).
- Unchanged: `dist/cli/execute.d.ts` 403 B
  `6b5e1189fdcff9c220a010444c4f212800e1715a9e5f0fe821533d4675517de0`;
  public hashes `dist/index.d.ts` 1,684 B `1a222efa…`,
  `dist/compat/cucumber-html-reporter.d.ts` 453 B `cfc76693…`,
  `dist/compat/cucumber-html-reporter.d.cts` 466 B `eaf9f492…`.
- Parity report fixture hash unchanged:
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`;
  parity baseline label:
  `pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper
  custom paper on 0.10.0 release on 0.9.0 baseline 2b57000`.
- Pins updated: `test/tooling/build-parity.test.ts`
  (`EXPECTED_MANIFEST_SHA256`, cli/index `expectedPreChangeBytes`);
  `test/report/display-uri-hardening-s9.test.ts` (manifest prefix `c86b8236`,
  cli ceiling `527_053`, index ceiling `449_915`; line count stays **2,069**);
  `test/cli/cli-equivalence.test.ts` (help/bare usage 4,038 B / `4cd58bbc…`);
  `test/pdf/pdf-size-warning-api.test.ts` (measured `pdf.d.ts`/manifest pins +
  title; keys/no-size-guard already updated by TDD-Red, kept intact).
  `test/tooling/package-pdf.test.ts` needed no pin change (built declaration
  guard green after build; public hash unchanged). No landed sibling pin or
  option was dropped. `docs/DESIGN.md`/`docs/ARCHITECTURE.md` only carry
  historical slice bundle measurements, not a current parity baseline, so no
  recorded bundle-size value there needed updating.

## Focused test runs (post-change)

- API/CLI focused batch:
  `npx vitest run test/pdf test/cli/pdf-sandbox-cli.test.ts test/cli/cli-equivalence.test.ts test/cli/capabilities.test.ts test/cli/pdf-header-cli-s18.test.ts test/cli/pdf-format-cli-s17.test.ts test/cli/pdf-paper-cli.test.ts test/cli/pdf-footer-cli.test.ts test/cli/pdf-size-warning.test.ts test/cli/pdf-size-warning-order.test.ts test/cli/cli-pdf.test.ts test/cli/cli-plan-options.test.ts test/cli/cli-options-execute.test.ts test/cli/cli-execute.test.ts`
  — **20 files passed, 329 passed | 1 skipped (330 tests)** (the skip is the
  existing POSIX-only mode test on Windows).
- Parity/pins/docs batch (`build-parity`, `package-pdf`,
  `display-uri-hardening-s9`, `report-surfaces`, `pdf-size-warning-api`,
  `cli-equivalence`, `capabilities`, `pdf-sandbox-docs`) — **8 files passed,
  431 passed | 1 skipped (432 tests)**.
- `npx vitest run test/docs` — **22 files passed, 150 passed**.
- `npx vitest run test/docs/pdf-sandbox-docs.test.ts
  test/docs/pdf-format-docs-s17.test.ts test/docs/pdf-header-docs-s18.test.ts
  test/docs/pdf-paper-docs.test.ts test/docs/pdf-footer-docs.test.ts
  test/docs/pdf-size-warning-docs.test.ts test/docs/agent-interface-docs.test.ts`
  — **7 files passed, 40 passed**.
- Gated Chromium sandbox e2e:
  `TOLKIRA_PDF_SANDBOX_E2E=1 npx playwright test test/e2e/pdf-sandbox.spec.ts --project=chromium --reporter=line`
  — **1 passed, 1 skipped** (positive smoke passed on Windows: valid A4 PDF,
  12 mm insets, embedded screenshots, German archive text, report kept, no
  temporary files; negative control skipped because the gate is `1`, not
  `negative`). Non-Chromium projects skip even when enabled (covered by the
  Red run; test unchanged).
- Default PDF matrix:
  `npx playwright test test/e2e/pdf.spec.ts --project=chromium --reporter=line`
  — **7 passed** (unchanged default unsandboxed path); unused
  `test-results/` generated by Playwright removed.
- `npm run typecheck` — passed before docs edits; `npm run format:check` — all
  453 files clean after edits.
- `npm run package:check` — passed; tarball **106 entries**, publint
  `All good!`.
- `git diff --exit-code -- package.json package-lock.json
  THIRD-PARTY-NOTICES.md` — exited 0.
- `npm run hygiene` and `git diff --check` — run before the local commit; no
  bypass.

## Not done / open (not part of 3.x/4.x)

- Task 5.1 non-root Linux sandbox proof (required; SUID wording remains
  provisional until then), 5.2 root/sandbox-restricted negative control and
  `docs/DROP-IN-VALIDATION.md` host-row record (currently marked pending), 5.3
  Windows/macOS evidence record (this Windows smoke is supplementary only), 5.4
  DROP-IN host rows, 5.5 full local gate (`npm run check`, full
  `npm run test:e2e`, evidence).
- Tasks 6.x reviews/archive/release. No push/tag/stage/archive/publish; no
  `openspec/specs/**` or sibling change edits; no dependency/tooling changes.
