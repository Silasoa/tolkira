# Gate evidence - email-default-wrap (B-099)

Date: 2027-01-02. Change `email-default-wrap` (backlog **B-099**). Branch
`main`, starting HEAD `42b3c05`, implementation `5fb7add`, docs/pins `8991deb`,
lint fix `314383a`, missed email pin `7187904` (clean tree; version stays
`0.10.0`).

## Task 5.1 - full local gate

- **`npm run hygiene`:** PASS (ratchet ok, 409 files checked, 14 allowlisted,
  60 over soft).
- **`npm run check`:** chain `i18n:check`, `assets`, `typecheck`, `lint`
  (type-aware, zero warnings), `lint:dead`, `format:check`, `build` passed.
  The coverage suite under default parallel workers hit only a pre-existing
  timing assertion (`test/report/redact-text-idempotence.test.ts` "handles large
  malformed space-continued tokens in linear time", 4,631 ms vs <4,000 ms)
  while an unrelated local game process loaded the CPU; all other 245 files
  passed (4,809 passed, 64 skipped) and the same coverage suite with
  `--maxWorkers=4` passed **246 files, 4,810 passed | 64 skipped (4,874)**. No
  assertion was weakened; CI runs the full `npm run check` on a clean runner.
- **`npm run test:e2e`:** PASS - **940 passed | 65 skipped** (8.7 min;
  Chromium/Firefox/WebKit at 320/390/768/1024/1440 px and 320 px at 200% text;
  new `email-wrap.spec.ts` 9/9 passed across all three engines, zero skipped
  new tests; `email.spec.ts` + `email-metadata.spec.ts` + `email-wrap.spec.ts`
  39/39 passed).
- **`npm run package:check`:** PASS - `tolkira-0.10.0.tgz`, 106 entries,
  publint all good; `git diff --exit-code package.json package-lock.json
  THIRD-PARTY-NOTICES.md` empty.
- **Email deltas measured:** metadata-free/off/empty default emails are equal
  to each other and **+27 B** each vs baseline (e.g. S15 screenshot 4,945 ->
  4,972 `7c3f0e34…`, eight-failure 6,253 -> 6,280 `7a423272…`, S16 fixture
  6,274 -> 6,301 `eaf6e2a3…`, CLI S15 6,268 -> 6,295 `46776cd6…`, redaction
  default 4,771 -> 4,798 `6ee9cb86…`, redaction errors 4,940 -> 4,967
  `3579bcb0…`, German metadata-free defaults +27 B); emails rendering a
  non-empty metadata block are **byte-identical** (0 B delta: en fixture 6,683
  `acfe714b…`, de fixture 5,423 `14b6d06f…`, en eight-summary 6,662
  `47e4be29…`, de eight-summary 6,800 `a7482a6c…`, one shared rule).
  Re-pinned default-email pins incl the missed incident-render email hash
  (`181a24b5…` -> `586d00f2…` in `test/render/render-incident-html.test.ts`,
  `7187904`); metadata invariants untouched.
- **Measured surfaces:** `dist/cli.js` **517,307 B** (-60 B) / ceiling
  **527,653** (headroom 10,346 B); `dist/index.js` **441,239 B** (-60 B) /
  ceiling **450,063** (headroom 8,824 B); compat 18,761 B ESM / 300 B CJS
  unchanged; `--help`/bare usage **4,168 B** / `8fb22b03…`, `--capabilities`
  **1,464 B** / `fa405b04…`, `--version` **7 B** / `dc24feb5…` unchanged;
  manifest `03fd8038…`, report `eba3e404…`, public/declaration hashes, counts
  **83/90/106**, catalogs/styles/client-bundle hashes unchanged;
  `display-uri-hardening-s9.test.ts` remains 2,069 lines; `cli-execute.test.ts`
  1,503; `test/e2e/helpers.ts` 521; no allowlist edit. Parity baseline label:
  `email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning
  over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0
  baseline 2b57000`; parity diff only label + measured cli/index
  preChangeBytes/ceilings.
- **Validation:** `openspec validate email-default-wrap --strict` exit 0 zero
  warnings; `openspec validate --specs` 10 passed / 0 failed (only
  pre-existing main-spec requirement-length warnings in unchanged main specs).
- Task `5.1` ticked.

## Task 5.2 - DROP-IN email validation and CMP

- Built `dist/cli.js` 517,307 B `0e3aa729…` / `dist/index.js` 441,239 B
  `845af4b7…` (test-only `7187904` did not change `dist/`); pinned host inputs
  `%TEMP%\tolkira-0.8.0-host-row1`..`row5` reused read-only, hash/byte-verified;
  host suites/Maven/Docker not re-invoked (producer artifacts unchanged).
- **All five rows / seven variants PASS** (554 checks, 0 failures; 146 stored
  0.10.0 reference files hash/byte-verified):
  - Metadata-free default emails +27 B exactly: row 1 story 4,935 -> 4,962 and
    group 4,934 -> 4,961; row 2 `out.json`/`out.ndjson` 4,969 -> 4,996;
    row 3 Playwright 4,705 -> 4,732; row 4 Surefire 4,703 -> 4,730; row 5
    Cucumber-JVM 4,482 -> 4,509. Removing the single
    `h2{overflow-wrap:anywhere}\n` line before `</style>` reproduces the stored
    0.10.0 email byte-for-byte on all seven; no inline/duplicate rule;
    metadata-off/empty equal the new default; row 2 `--email-errors`
    5,221 -> 5,248 and `--redact-paths` 5,134 -> 5,161 (+27 B each,
    rule-removed equals 0.10.0).
  - Non-empty metadata emails byte-identical to 0.10.0 references (0 B delta)
    en/de incl 3-key and 6-key B-025 metadata and `--email-errors --email-limit
    1`; report/JSON/CI/index/manifest/static/German outputs byte-identical to
    stored 0.10.0 files; help/capabilities/version unchanged.
  - German metadata-free default emails +27 B on all seven with rule-removed
    bytes equal to installed 0.10.0 CLI/API; browser smoke
    `test/e2e/email-wrap.spec.ts --workers=3`: 9 passed across Chromium
    161.0.8219.4, Firefox 162.0.1, WebKit 27.2, no skipped engine.
- **CMP parity:** official `@cucumber/html-formatter` 24.4.0 has no email
  artifact; Allure 3 mail (local 3.22.1 lacks optional plugin-mail; pinned
  research source `@allurereport/plugin-mail` 3.33.0) is 640 px MJML with no
  wrap CSS; MCHR 4.6.0 email is 960 px with CDN assets and no wrap CSS; classic
  `cucumber-html-reporter` 7.2.0 has no email artifact; Playwright 1.66.1 has
  no official email reporter. No regression/new gap; deliberate differences
  documented; no follow-up issue/backlog item needed.
- Recorded in `docs/DROP-IN-VALIDATION.md` (dated `email-default-wrap`
  section) and `evidence.md`; temp evidence root removed; no host artifacts
  committed. Task `5.2` ticked.
