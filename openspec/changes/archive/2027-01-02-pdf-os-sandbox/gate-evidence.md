# Gate evidence - pdf-os-sandbox (B-029)

Date: 2027-01-01. Change `pdf-os-sandbox` (backlog **B-029**, issue #51).
Branch `main`, HEAD `8c60514` (implementation `596df0e`, docs/pins `dcb8b11`,
lint fix `daff065`, host rows `5197f0a`, Linux sandbox proof/negative control
`8c60514`; unrelated B-028 CI evidence `3733b23` docs-only; clean tree; version
stays `0.10.0`).

## Task 5.5 - full local gate

- **`npm run hygiene`:** PASS (ratchet ok, 402 files checked, 14 allowlisted,
  58 over soft).
- **`npm run check`:** PASS - `i18n:check`, `assets`, `typecheck`, `lint`
  (type-aware, zero warnings), `lint:dead`, `format:check`, `build`,
  `test:coverage`; unit tests **241 files, 4,770 passed | 64 skipped (4,834)**.
- **`npm run test:e2e`:** PASS - **927 passed | 54 skipped** (4.8 min;
  Chromium/Firefox/WebKit 320/390/768/1024/1440 px and 320 px at 200% text;
  default PDF smoke unchanged; gated `TOLKIRA_PDF_SANDBOX_E2E` spec skipped by
  default). Gated Windows smoke separately: 1 passed / 1 skipped (recorded in
  `sandbox-evidence.md`, task 5.3).
- **`npm run package:check`:** PASS - `tolkira-0.10.0.tgz`, 106 entries,
  publint all good; `git diff --exit-code package.json package-lock.json
  THIRD-PARTY-NOTICES.md` empty.
- **Measured pins (equal to implementation evidence):** `dist/cli.js`
  **516,719 B** (+1,157 B) / ceiling **527,053** (headroom 10,334 B);
  `dist/index.js` **441,094 B** (+669 B) / ceiling **449,915** (headroom
  8,821 B); compat 18,761 B ESM / 300 B CJS unchanged; `--help` and bare usage
  **4,038 B** / SHA
  `4cd58bbcfbe0da0ae3cd18f971c90ff36598043235a58f2444e405ce2ff366a7` (+109 B,
  exactly one new `--pdf-sandbox` line after `--pdf-footer`); `--capabilities`
  **1,464 B** / `fa405b04…` and `--version` **7 B** / `dc24feb5…` unchanged;
  declaration manifest `c86b8236…`; changed declarations `dist/pdf.d.ts`
  `53167a13…`, `cli/args.d.ts` `0838bb56…`, `cli/options.d.ts` `cb7ada56…`,
  `cli/plan.d.ts` `eacc0585…`; `cli/execute.d.ts` unchanged; public hashes,
  report `eba3e404…`, compat/index bundles and counts **83/90/106** unchanged
  from baseline; catalog/client/styles hashes equal baseline; default
  report/PDF/asset pins equal baseline.
- **Parity fixture diff causes:** only baseline label
  (`pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper
  custom paper on 0.10.0 release on 0.9.0 baseline 2b57000`), `dist/cli.js`/
  `dist/index.js` `preChangeBytes`/`ceilingBytes`, the four measured
  declaration hashes (`pdf.d.ts`, `cli/args.d.ts`, `cli/options.d.ts`,
  `cli/plan.d.ts`) and declaration manifest hash; no `display-uri` line growth
  (2,069 lines; only measured JSON hashes changed); no allowlist edit.
- **Host rows 1-5:** all PASS (`5197f0a`, recorded in
  `docs/DROP-IN-VALIDATION.md` and `evidence.md`); default report/JSON/email
  hashes, PDF shape/pages/images/MediaBox/insets/text/bytes equal baseline;
  `--pdf-sandbox` on Windows passed on all six host variants.
- **Linux proof/negative control/Windows-macOS:** recorded in
  `sandbox-evidence.md` (non-root Linux uid 1000 with verified unprivileged
  user namespaces + seccomp permitting policy, sandbox-active evidence, valid
  PDF, no fallback; root negative control exit 1 with single stderr line and
  no partial outputs; Windows OS sandbox smoke; macOS not run, no host
  available with expected Seatbelt behavior noted as unverified).
- Task `5.5` ticked.

### Post-review fixer verification (final HEAD `34b7feb`)

- Review-doc fixer commit `34b7feb` changes only docs/tests/change artifacts
  (coordination status, design guidance quote, docs tests/wording; no
  `src/**`, pins, report, CSS or client changes; built artifacts identical to
  `ae6f358`).
- `npm run hygiene` PASS and `npm run check` PASS at `34b7feb`/final status
  commit (`i18n:check`, `assets`, `typecheck`, `lint`, `lint:dead`,
  `format:check`, `build`, `test:coverage`; **241 files, 4,770 passed | 64
  skipped (4,834)**); `test:e2e` result carries over from `ae6f358` (same
  built artifacts, **927 passed | 54 skipped**); `npm run package:check` was
  green at `dcb8b11` (106 entries) and package files are unchanged.

## Task 6.2 - pre-archive sibling rebase check

- **Canonical siblings landed before archive:** `pdf-paper-size` (B-030),
  `pdf-footer-text` (B-022, issue #49), `pdf-size-warning` (B-028, issue #50);
  no later sibling (`tagged-pdf`/`email-default-wrap`) has landed yet.
  `pdf-os-sandbox` was implemented and reviewed after those three; no later
  sibling rebase is needed before archive.
- **Spec/contract check:** `openspec validate pdf-os-sandbox --strict` exit 0
  (`Change 'pdf-os-sandbox' is valid`, zero warnings);
  `openspec validate --specs` 10 passed / 0 failed (only pre-existing
  long-requirement warnings in unchanged main specs). Delta MODIFIED blocks /
  additive inventory include `--pdf-sandbox` alongside every landed sibling
  flag (`--pdf-paper`, `--pdf-footer`/footer 12 mm inset/literal caveat,
  `--max-size` shared size warning with ordering/rounding/English/API-silent
  facts, `--pdf-format`, `--pdf-timeout`, `--pdf-header`, `--pdf-page-numbers`);
  no stale "custom paper unsupported"/"only deviations"/closed-list claim
  remains.
- **Help/docs preservation:** `node dist/cli.js --help` lists every landed
  sibling PDF flag and `--max-size` plus the new `--pdf-sandbox` line after
  `--pdf-footer`; capabilities JSON byte-identical (1,464 B/`fa405b04…`);
  landed B-030/B-022/B-028 resolutions/wording preserved in docs/BACKLOG.
- **Pins/tests:** parity fixture and pins reflect the current landed baseline
  (`pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper
  custom paper on 0.10.0 release on 0.9.0 baseline 2b57000`), declarations
  83/90/106 unchanged, public/report hashes unchanged; focused docs/API/CLI/
  parity tests green in the check suite.
- Task `6.2` complete; no archive or sibling-folder edits performed.

## Task 6.3 - final verification and handover

- `openspec validate pdf-os-sandbox --strict` green (zero warnings),
  `npm run hygiene`, `npm run check` (241 files, 4,770 passed, 64 skipped),
  `npm run test:e2e` (927 passed, 54 skipped; unchanged build carried from
  `ae6f358`, docs-only commits after it), `npm run package:check` (106 entries)
  green; `git diff --exit-code package.json package-lock.json
  THIRD-PARTY-NOTICES.md` empty.
- `sandbox-evidence.md` records the non-root Linux proof (verified unprivileged
  user namespaces + permitting seccomp profile, sandbox-active evidence),
  root negative control, Windows smoke and macOS not-run note; DROP-IN rows
  1-5 PASS recorded in `docs/DROP-IN-VALIDATION.md` and `evidence.md`; review
  verdicts in `review-evidence.md`; pre-archive rebase check above;
  capabilities/sandbox-off surfaces equal baseline; no dependency, new
  dist/tarball/package entry, out-of-scope work or guard/pin weakening; tracking
  issue #51 updated and left open until the 0.11.0 release closeout.
- Tasks 6.1-6.3 complete; change folder stays unarchived until release
  closeout; 0.11.0 release scope/approval remains separate and not yet
  approved. No tag/stage/publish/close action.

## GitHub Actions evidence (2027-01-01)

- Push of `1c504ff` (B-029 implementation/docs/handover plus local B-028 CI
  evidence): CI run
  [53199405391](https://github.com/Silasoa/tolkira/actions/runs/53199405391)
  — **all 13 jobs success** after retrying the macOS job: changes, hygiene,
  check (22/24/26), check-windows, workflows, package, e2e
  chromium/firefox/webkit, **e2e-macos success** (first attempt cancelled after
  15 min without a runner acquired — GitHub macOS runner capacity, no
  test/code failure; retry at 21:26Z acquired a runner and passed). Container
  smoke
  [53199405434](https://github.com/Silasoa/tolkira/actions/runs/53199405434)
  success; CodeQL
  [53199405408](https://github.com/Silasoa/tolkira/actions/runs/53199405408)
  success; Scorecard
  [53199405380](https://github.com/Silasoa/tolkira/actions/runs/53199405380)
  success.
