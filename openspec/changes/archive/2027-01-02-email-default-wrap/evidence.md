# Implementation evidence — email-default-wrap (B-099)

Date: 2027-01-02. Branch `main`. Implementation base `42b3c05` (rebased prep
commit over the measured baseline `ef5634e` in `baseline-evidence.md`); slice
commit `5fb7add` (`fix(email): wrap default email headings at narrow widths
(B-099)`); docs/pins `8991deb`; test-only lint fix `314383a`; missed email pin
`7187904`; gate, DROP-IN validation and task ticks `439cf1d`. Host: Windows 11
Pro `10.0.26300` x64, Node `v26.15.1`, npm `12.2.3`, Vitest `5.1.2`,
Playwright `1.66.1`, Chromium `161.0.8219.4`, Firefox `162.0.1`, WebKit `27.2`.
Tasks 1.1–5.4 are complete, ticked and committed. Blind review round 1:
SCR/CR/UXR/ILA/CMP/SEC/STR PASS; DAR FAIL on stale change-artifact
status/wording only; fixer commits `645f568`, `38b1ab2`, `2170e34` -> DAR
re-review PASS. All eight engaged review roles PASS (PCA not triggered with
recorded reason); see `review-evidence.md`.

## Change summary

- `src/email.ts` removes the conditional `metadataStyle` local and its comment
  and emits `h2{overflow-wrap:anywhere}\n` once, unconditionally, in the shared
  base `<style>` block immediately before `</style>` (same position as the
  previous conditional append). No markup, catalog, option, script, link, font,
  asset, schema, API, CLI flag or dependency change.
- All Red tests are green without weakening, skipping or deleting any
  assertion. New tests: `test/email/email-wrap.test.ts` (6 tests),
  `test/e2e/email-wrap.spec.ts` (3 tests x 3 engines = 9), and
  `test/docs/email-wrap-docs.test.ts` (5 tests).

## Measured email byte/SHA deltas

Pinned clock `2026-11-20T09:30:00.000Z`; values measured from the real renders
and verified by the updated pins and `test/email/email-wrap.test.ts`:

| Case | Baseline bytes | Post bytes | Delta | Baseline SHA-256 | Post SHA-256 |
| --- | ---: | ---: | ---: | --- | --- |
| S15 screenshot default | 4,945 | 4,972 | +27 B | `1a9290eb…` | `7c3f0e34f4f4890043318092550857e3da8ab281cc7d6036d9aa1b4f61246592` |
| S15 eight-failure default | 6,253 | 6,280 | +27 B | `b73186e4…` | `7a423272433f0578d7f28cf5f134e6cbfce26838e33c7049cd3acfea0b806a71` |
| S16 fixture default | 6,274 | 6,301 | +27 B | `74fb89bb…` | `eaf6e2a35801f91a513595317815c1d2f4efeb21d66d3db55b08190bacb6e24c` |
| CLI S15 `--email-limit` default | 6,268 | 6,295 | +27 B | `d4a6c581…` | `46776cd64e2a19ecc27228fae6c085a2504f996f9b976e3db3e044dee97ccd7a` |
| Redaction synthetic default | 4,771 | 4,798 | +27 B | `0273cddf…` | `6ee9cb86fd0cbb2033b33b9c5f5bad1e62493e60ec4748e222a9a1d22b5e6a2a` |
| Redaction synthetic errors-default | 4,940 | 4,967 | +27 B | `d6920f2b…` | `3579bcb037ab5003e0885d27d2609ffea9f087cf41964104ca3ca8279d39a954` |
| German metadata-free default | 5,083 | 5,110 | +27 B | `ea7fedab…` | verified by `email-wrap.test.ts` (+27 B, baseline SHA after removing the rule line) |
| German screenshot default | 5,013 | 5,040 | +27 B | `6da210ae…` | verified by `email-wrap.test.ts` (+27 B, baseline SHA after removing the rule line) |
| German eight-failure default | 6,390 | 6,417 | +27 B | `d89de6bd…` | verified by `email-wrap.test.ts` (+27 B, baseline SHA after removing the rule line) |

- The rule line `h2{overflow-wrap:anywhere}\n` is 27 UTF-8 bytes; the only HTML
  difference for every metadata-free default is that inserted line immediately
  before `</style>`. Metadata-off, `--meta` without `--email-meta` and
  `includeMetadata: true` with absent/empty/all-omitted metadata all equal the
  new default output byte-for-byte.
- Rendered non-empty metadata-block emails stay byte-identical to the measured
  baseline (0 B delta): English fixture 6,683 B `acfe714b…`, German screenshot
  5,423 B `14b6d06f…`, English eight-failure 6,662 B `47e4be29…`, German
  eight-failure 6,800 B `a7482a6c…`; one shared rule, no duplicate or inline h2
  wrap.
- Baseline exact values and pre-change hashes are preserved in
  `baseline-evidence.md`.

## Re-pinned default-email pins (4.1)

Only measured default/off/empty email pins changed; rendered-metadata invariant
pins and all behavior assertions stay intact. Stale test titles claiming
0.8.0 byte identity were reworded without weakening assertions.

- `test/email/email-limit-s15.test.ts`: S15 screenshot `7c3f0e34…`, eight-failure `7a423272…`.
- `test/email/email-errors-s16.test.ts`: screenshot `7c3f0e34…`, `DEFAULT_FIXTURE_SHA256` `eaf6e2a3…`.
- `test/email/email-metadata.test.ts`: `SCREENSHOT_SHA256` `7c3f0e34…`, `FIXTURE_SHA256` `eaf6e2a3…`, `EIGHT_FAILURES_SHA256` `7a423272…`.
- `test/email/redact-paths-email.test.ts`: `EMAIL_DEFAULT_BYTES` 4,798 / SHA `6ee9cb86…`, `EMAIL_ERRORS_DEFAULT_BYTES` 4,967 / SHA `3579bcb0…`, screenshot `7c3f0e34…`, fixture `eaf6e2a3…`.
- `test/cli/email-limit-cli-s15.test.ts`: `DEFAULT_EMAIL_SHA256` `46776cd6…`.
- `test/cli/email-errors-cli-s16.test.ts` and `test/cli/email-metadata-cli.test.ts`: `DEFAULT_EMAIL_SHA256` `eaf6e2a3…`.
- `test/render/render-incident-html.test.ts`: missed default-email pin found
  by the full gate, re-pinned after the measured render — metadata-free default
  email (`messages/screenshot.ndjson`, default title, clock
  `2026-01-01T00:00:00.000Z`) `181a24b5bd5e9a79360c586000eceb5ac3b030786a82439669344c73cc3f0f17`
  -> `586d00f2680619dbd1450f317c08f5c8565e4fa906f14fb352974d48af5bc62e`
  (intentional shared-rule +27 B; JSON, CI, manifest and history pins stay
  unchanged). A repo/test-wide search found no other stale default-email
  byte-length or hash pin; the only old baseline values left are the explicit
  before/after baselines in `test/email/email-wrap.test.ts`.

## Measured bundles, ceilings and build parity (4.2)

| Bundle | Baseline bytes | Post bytes | Delta | SHA-256 (post) | Ceiling (post) | Headroom |
| --- | ---: | ---: | ---: | --- | ---: | ---: |
| `dist/cli.js` | 517,367 | **517,307** | -60 B | `0e3aa729fce897aeb8a6e0bc9798afdf5f798de6061e7343b081b22b250b2170` | 527,653 | 10,346 |
| `dist/index.js` | 441,299 | **441,239** | -60 B | `845af4b7637983eb31e1b5be8ad1f04651d3a99e09c4cf81c2b3cd97bb06bf25` | 450,063 | 8,824 |
| `dist/compat/cucumber-html-reporter.js` | 18,761 | 18,761 | 0 B | `8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60` | 19,136 | 375 |
| `dist/compat/cucumber-html-reporter.cjs` | 300 | 300 | 0 B | `9b06de9cca8471d62d8e13a3cde0848f6149ce7f97b48301f36f85de0aa32f64` | 306 | 6 |

Ceilings were generated by `npm run parity:update -- "--baseline=email-default-wrap
over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text
over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"` via
npm (standard `floor(preChangeBytes * 1.02)`; never manually raised).
`test/fixtures/build/parity.json` diff contains only the baseline label and
the measured `dist/cli.js` / `dist/index.js` `preChangeBytes` + ceilings:

- `baseline`: `email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000` (keeps `0.9.0` and `2b57000` tokens and all sibling tokens).
- Unchanged: `declarationCount` 83, `distEntries` 90, `tarballEntries` 106,
  `declarationManifest.sha256` `03fd803840993a52fee6e603494e4c61c10977c1af007c6dcd7bfe379b5ee289`,
  report SHA-256 `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`,
  all 83 declaration hashes and the three public declaration hashes.
- `test/fixtures/build/parity.json` file: baseline 15,883 B
  `a28d28a1…` -> 15,907 B
  `d20849c860769b7fc79409ec6457edf2fcb29c5f7e6c57f117906efa03d99951`.
- Source maps: `dist/cli.js.map` 993,818 B
  `0082799ecbb52d83a67e3af0305b98fc698126b497496e98b99ea86905c31d38`
  (baseline 994,004 B), `dist/index.js.map` 855,081 B
  `ba5fa4429b3a880dd17dc1938484ebf79d0733b5ca0115d3b82d84905c012a3d`
  (baseline 855,267 B), compat map unchanged 140,829 B `22775c37…`.
- Updated expectations: `test/tooling/build-parity.test.ts`
  `expectedPreChangeBytes` (`dist/cli.js` 517,307, `dist/index.js` 441,239,
  compat unchanged) and `test/report/display-uri-hardening-s9.test.ts` bundle
  ceilings (527,653 / 450,063; file stays line-neutral at 2,069 lines; allowlist
  untouched). `DESIGN.md` and `docs/ARCHITECTURE.md` record the measured bundle
  values.

## Unchanged measured surfaces

| Surface | Bytes | SHA-256 / result |
| --- | ---: | --- |
| `--help` / bare usage stdout/stderr | 4,168 | `8fb22b03970fdab8b2796c638005564668e42dc8e8e24fc82d1f3b5d037c968c` (unchanged) |
| `--version` | 7 | `dc24feb5bd35084d8ae32a4eafbec12352707d4662401fcbcc9bbd696cde77a9` (unchanged) |
| `--capabilities` | 1,464 | `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28` (unchanged) |
| `src/i18n/catalogs.ts` | 34,541 | `69208994be8e8a926ca9462258e2aadd811c4d597041e00f74162e096bbe2954` (unchanged) |
| `src/render/styles.ts` | 47,944 | `06b8cc4940ea1199b40220910da435e8f445c1e147755d2390f5312d5be95387` (unchanged) |
| `src/render/client-bundle.ts` | 21,837 | `011a125807d6dc1a8c8ab825e91bb65af3d3563df242ebe836df0039ce33f2f4` (unchanged) |
| `package.json` | 4,542 | `978fbda67ee30a9dca419bca3762d846ef1718f2e5d52a8a469699edb1ebb416` (unchanged) |
| `package-lock.json` | 181,780 | `4389a3e6d0afb3f1f3a1d06a3c754b5c7f64de2995bde572614469900a102ca5` (unchanged) |
| `THIRD-PARTY-NOTICES.md` | 1,563 | `a6cc335ff96dd54c2e4aa967ab8ad57c5c1e4ff0c31913ed6d963bc0fe71a5d343` (unchanged) |

Report HTML, report CSS, client script, catalogs, golden/characterization
snapshots, JSON summary, CI text, PDF, history, manifest, index and capabilities
are unchanged (their existing pins stay green). `npm run package:check` passed:
publint `--strict` and attw pass, packed tarball 106 entries (no new entry);
no dependency, root file, catalog key, CLI flag, API option or schema change.
`git diff` shows no changes under `src/i18n/catalogs.ts`,
`src/render/styles.ts`, `src/render/client-bundle.ts`, `package.json`,
`package-lock.json`, `THIRD-PARTY-NOTICES.md` or `src/pdf.ts`/PDF code.

## Focused test runs (after implementation and re-pins)

- `npx vitest run test/email/email-wrap.test.ts` — **6 passed (6)**.
- `npx playwright test test/e2e/email-wrap.spec.ts` — **9 passed (9)** across
  Chromium, Firefox and WebKit, no engine skipped; pre-fix RED recorded 6 failed
  / 3 passed in `red-run.md`.
- Focused e2e (`email.spec.ts`, `email-metadata.spec.ts`, `email-wrap.spec.ts`)
  — **39 passed (39)** with `--workers=3`; a first combined 6-worker Windows run
  saw transient Firefox `page.goto` setup timeouts (6 failed) and passed cleanly
  on rerun.
- `npx vitest run test/email test/cli/email-metadata-cli.test.ts
  test/cli/email-limit-cli-s15.test.ts test/cli/email-errors-cli-s16.test.ts
  test/cli/cli-email.test.ts` — **11 files passed, 136 passed | 1 skipped (137)**.
- `npx vitest run test/tooling/build-parity.test.ts
  test/report/display-uri-hardening-s9.test.ts test/tooling/report-surfaces.test.ts`
  — **3 files passed, 387 passed (387)**.
- `npx vitest run test/render/render-characterization.test.ts
  test/cli/cli-equivalence.test.ts test/cli/capabilities.test.ts
  test/report/s28-ci-url-parity.test.ts test/ci/redact-paths-ci.test.ts
  test/summary/redact-paths-summary.test.ts` — **6 files passed, 88 passed | 1
  skipped (89)**.
- `npx vitest run test/docs` — **24 files passed, 162 passed (162)**, including
  the new `email-wrap-docs.test.ts` (5 passed) and unchanged metadata/limit/
  error docs guards.
- `npm run format:check` — PASS, all 460 files correctly formatted.
- `npm run package:check` — PASS (build + publint `--strict` + attw, packed
  tarball 106 entries).
- `npm run hygiene` and `git diff --check` — run before the slice commit and the
  docs/pins commit (see the task gates; no legacy/local artifacts added).

## Docs and backlog (4.3)

- `docs/BACKLOG.md`: B-099 open row and trigger removed; resolved entry dated
  2027-01-02 naming `email-default-wrap`, rule/byte facts and evidence links;
  B-100 trigger row and all earlier resolved entries/archive links preserved.
- Updated current surfaces: `docs/EMAIL.md`, `docs/PRODUCT.md`,
  `docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`, `DESIGN.md`,
  `docs/ARCHITECTURE.md`, `README.md`, `docs/AGENT-SNIPPET.md`, `llms.txt`,
  `docs/README.md`, `docs/COMPATIBILITY.md`; `docs/CHANGELOG.md` `[Unreleased]`
  Fixed entry added without touching the released 0.10.0 section. Stale claims
  (0.8.0 email byte identity, default-bytes-unchanged/off-empty wording, missing
  shared wrap scope) removed while keeping option-relative byte wording and
  existing guard phrases. Landed PDF sibling docs/statuses and archive links
  stay intact. `docs/DROP-IN-VALIDATION.md` email host-row section was added
  subsequently in task 5.2 (recorded at `439cf1d`).

## DROP-IN host validation and CMP (task 5.2, 2027-01-02)

Date: 2027-01-02. Branch `main`; validation started at HEAD `314383a`
(production slice `5fb7add`, docs/pins `8991deb`, test-only lint fix `314383a`);
a concurrent test-only re-pin `7187904` landed while recording this evidence
and did not change `src/`, tests used only the lint-fixed spec, and built
bundles stayed unchanged. Version stays `0.10.0`. Built artifact state used for
every row: `dist/cli.js` **517,307 B**, SHA-256
`0e3aa729fce897aeb8a6e0bc9798afdf5f798de6061e7343b081b22b250b2170` (ceiling
527,653 B); `dist/index.js` 441,239 B, SHA-256
`845af4b7637983eb31e1b5be8ad1f04651d3a99e09c4cf81c2b3cd97bb06bf25`; built
compat `dist/compat/cucumber-html-reporter.js` 18,761 B, SHA-256
`8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60` unchanged;
built CLI, not a packed tarball.

Host: Windows 11 Pro `10.0.26300` x64 (`win32`), Node `v26.15.1`, npm `12.2.3`,
Playwright `1.66.1`, Chromium headless shell `161.0.8219.4`, Firefox `162.0.1`,
WebKit `27.2`. Evidence root:
`%TEMP%\tolkira-0110-email-wrap-hosts` (temporary; per-variant outputs, scripts,
fixed-clock preload `fake-date.cjs`, `validate.mjs` and `results.json` not
committed; temporary root removed after recording). The task 5.2 worker did
not edit production code, tests, scripts, pins, host repos or sibling folders;
it edited only `docs/DROP-IN-VALIDATION.md` and appended this section, made no
commit and did not tick tasks. The coordinator subsequently committed this
section and ticked tasks 5.1 and 5.2 at `439cf1d`.

### Pinned host inputs (reused read-only, hash/byte-verified before and after)

| Variant (row) | Pinned input path under `%TEMP%\tolkira-0.8.0-host-row*` | Bytes | Verified SHA-256 |
| --- | --- | ---: | --- |
| `row1-story` (1) | `row1\artifacts\reporting_507f1f77bcf86cd799439011_1795375101243.json` | 9,782 | `6bf468020d7d59af5de1889ecb4a2f2149841b18c575c08592cbc59d8e11584c` |
| `row1-group` (1) | `row1\artifacts\group-mode\` (2 JSONs) | 8,956 + 9,033 | `fb673660d4a05f56f385907b60cab70038f4f8e068aeb0387abb5b9bde5fea58` + `91554b1e1e002fa7784645ed712dc38afb603e4b6aa24886bf5fd01dcd22f1bf` |
| `row2-legacy` (2) | `row2\cases\cucumber-js-json\input\out.json` | 3,302 | `6a76cacc6a7119c2ab17832100cd4d9d15dd8ddaa013d24c8e21d0c693cebc66` |
| `row2-messages` (2) | `row2\cases\cucumber-js-ndjson\input\out.ndjson` | 9,974 | `765ba5049f56fef25fa3a88e64632a1b32090ed6d9d4c025cf3d729de31e1de6` |
| `row3-playwright` (3) | `row3\report-check\playwright.json` | 234,816 | `03ecec3b4156befa286560b4b8cb813cf352dbc532317573dd898b500a84de9b` |
| `row4-junit` (4) | `row4\host\target\surefire-reports\` | 18 XML = 938,743 (36 files = 945,561) | byte-identical to the 0.10.0 matrix input copy; per-file hashes in temp `results.json` |
| `row5-cucumber-jvm` (5) | `row5\input\cucumber.json` | 14,774 | `186394cc85e5fb2100eee95b7b9af31b80b65e8b761e90d23da09b78c9c03095` |

All inputs matched their pinned bytes/SHA-256 before and after every run (the
two snapshots were byte-equal). Host suites, Maven and Docker were not
re-invoked because the pinned producer artifacts are unchanged; no host repo
was modified. Host data counts match the recorded rows: row 1 story 1 feature /
3 scenarios (2 passed, 1 failed), row 1 group 2 / 4 (3 passed, 1 failed), row 2
both 1 / 2 (1 passed, 1 failed), row 3 3 / 123 (121 passed, 2 skipped), row 4
20 / 79 (77 passed, 2 skipped), row 5 3 / 8 (8 passed), all equal to the
0.10.0 references.

### Reference provenance, options and commands

Exact 0.10.0 email files are not stored in the repo. Two local 0.10.0 evidence
roots supplied the stored byte references, both read-only and hash/byte-checked
before comparison: the released candidate host-matrix root
`%TEMP%\tolkira-0100-host-matrix-20261231\out-final` (2026-12-31 HEAD `cc34c3b`;
0.10.0 candidate `tolkira@0.10.0`; `results-final.json` and archived
`release-host-evidence.md` record the fixed-clock default email bytes/SHA-256
quoted in the 0.10.0 section of `docs/DROP-IN-VALIDATION.md`) and the B-025
email-metadata host root `%TEMP%\tolkira-email-metadata-hosts\out` (0.10.0
implementation-tree host run; `results.json` records default/flag/de/error
email bytes/SHA-256). **146 stored reference files** were checked against their
recorded bytes/SHA-256 (84 candidate fixed files including cand/ref default
email equality, 12 metadata 3-key files, 48 B-025 metadata-host files including
reports, 2 redaction-email files) — all matched. The clean-installed
`final-env` `tolkira@0.10.0` package
(`%TEMP%\tolkira-0100-host-matrix-20261231\final-env\node_modules\tolkira`,
`dist/cli.js` 511,678 B SHA-256
`6fe875971b3419aa5845d3c4ff9aa14717b987d2f2dc79d3677ecf4d05f7863c`,
`dist/index.js` 438,882 B SHA-256
`7437e458dd780e9d1b14f66a42e67814d229e5e7aacfb76eb1e58082ca9ecc14`) supplied an
independent 0.10.0 CLI/API reference for derived German default emails and 6-key
metadata compositions; all current output matched it. Fixed clock
`2026-11-20T09:30:00.000Z`, title `Host email`; email runs used
`--out email-report.html` (fixed-clock default email report name in the 0.10.0
matrix; 3-key metadata runs also `email-report.html`), B-025 6-key metadata
runs used `--out report.html`; `--json` stdout was captured and compared.

Commands (current CLI `node -r <preload> dist/cli.js <input> ...` with preload
only for fixed-clock runs; `<dir>` = `%TEMP%\tolkira-0110-email-wrap-hosts\out\<variant>`):

1. default fixed-clock email + report/JSON:
   `--out <dir>\email\email-report.html --email <dir>\email\email.html --json --title "Host email"`;
2. baseline default run (report/JSON/details/CI/index/manifest):
   `--out <dir>\default\report.html --json --details --ci markdown --ci-out <dir>\default\ci.md --index <dir>\default\report.md --manifest <dir>\default\manifest.json`;
3. static `--static --out <dir>\static\static.html --json`;
4. German report `--locale de --out <dir>\de\de.html --json`;
5. 3-key metadata (rows 1 story / 1 group / 2 legacy / 4; group has no stored 3-key reference, its en flag email is compared to installed 0.10.0 API): `--out <dir>\meta010\<sub>\email-report.html --email <dir>\meta010\<sub>\email.html --json --title "Host email" --meta Branch=main --meta Build=42 --meta 'Hostile=<b>B</b> & "q"'` with sub `noflag` (no `--email-meta`), `empty` (`--email-meta` only), `flag` (`--email-meta`), `flag-de` (`--email-meta --locale de`);
6. 6-key metadata (six variants with `emHost` case): same base with `--out <dir>\em6\<sub>\report.html --email <dir>\em6\<sub>\email.html --json --title "Host email"` and metadata `Branch=main`, `Build=42`, `PR=17`, `Link=https://example.test/build/42`, `Hostile=<b>Build</b> & "q"`, `<i>Tag</i>=x & y`; sub `default`, `meta-noflag` (metadata only), `meta-flag` (`--email-meta`), `meta-flag-de` (`--locale de --email-meta`), `flag-empty` (`--email-meta` only), `meta-flag-errors` (`--email-errors --email-limit 1` + metadata + `--email-meta`, standalone email);
7. row 2 legacy metadata-free error emails: `--email <dir>\redaction-email\raw.html --email-errors --json` and same with `--redact-paths --email <dir>\redaction-email\redacted.html`;
8. German metadata-free default email: `--locale de --out <dir>\de-email\de-email-report.html --email <dir>\de-email\de-email.html --json --title "Host email"` (current and installed 0.10.0 CLI).

`results.json`: **554 checks, 0 failures** across the seven variants,
references, inputs and CLI surface.

### Metadata-free default email +27 B and byte-diff proof

| Variant | Default 0.10.0 email (bytes · SHA-256) | New default email (bytes · SHA-256) | Delta | Rule-removed equals 0.10.0 |
| --- | --- | --- | ---: | --- |
| `row1-story` | 4,935 · `8a50ccd91afc73bc76d3533ac5f66a205cdd3586e7fc8ba4b1afde4760c82153` | **4,962** · `a6a3a05f11d1fd3cee59ec2269e45d912b5d2d7102776c1cc8cf9e6a405a85a9` | +27 B | yes |
| `row1-group` | 4,934 · `220c1523a7955b21917761acae83741bf12e03fbb56fc17c714a0bbd1aed7ab7` | **4,961** · `7887008aa35ef5e9a306041aa83b691c41fa3e44b4057d0d7666a5b148cf73fd` | +27 B | yes |
| `row2-legacy` | 4,969 · `fd83a37e992418e2249cf86bf2f642594f121f04ab1909a82ae456f552990546` | **4,996** · `94341ed340fa4690a02c57aaa99bdec90fcf4e4faaaa9e380fd3e77cbf94e93a` | +27 B | yes |
| `row2-messages` | 4,969 · `fd83a37e992418e2249cf86bf2f642594f121f04ab1909a82ae456f552990546` | **4,996** · `94341ed340fa4690a02c57aaa99bdec90fcf4e4faaaa9e380fd3e77cbf94e93a` | +27 B | yes |
| `row3-playwright` | 4,705 · `3f22cb4c34390dc4ebd4576d3ce213ef972468f3157e13eed20591e2ce166edb` | **4,732** · `7720caf08e8e1685c3f4a23fd6d2a01b16b87d75bf8ec9ea1ea873812ee1d985` | +27 B | yes |
| `row4-junit` | 4,703 · `08b632884a83bdd22b51b012984e44e48beaa87014ea44c52d940fd38f80dcae` | **4,730** · `0575967c781833d2d33a3d02fd8ef79e40612a54a131a5208dbc26cf873831be` | +27 B | yes |
| `row5-cucumber-jvm` | 4,482 · `0c60455ee573fe204b72b799b25a6fdf89ea0a4f5c65b22ff1fe53055d91dc91` | **4,509** · `c57b9456d416f7a7b2779ee193013a95d595f89d8289a2f6d4effa3de6adbf79` | +27 B | yes |

For every row: the new email contains exactly one `h2{overflow-wrap:anywhere}`
rule (one line `h2{overflow-wrap:anywhere}\n` = 27 UTF-8 bytes immediately before
`</style>`), no inline h2 `overflow-wrap`, and no duplicate/conflicting rule;
removing that line from the new email equals the stored 0.10.0 reference
byte-for-byte; the stored 0.10.0 default email contains 0 rules. Current CLI
email equals installed 0.10.0 API `renderEmail` plus the same single rule line
(old reference also equals installed 0.10.0 API `renderEmail`). Metadata-off
(`--meta` without `--email-meta`) and empty metadata (`--email-meta` without
`--meta`) emails are byte-equal to the new default output on all seven variants
and their rule-removed bytes equal the 0.10.0 references; rule proof `+27 B`
passed for both on rows 1 story / 2 legacy / 4 stored 3-key runs, the six B-025
6-key variants and row 1 group against the stored 0.10.0 default. `--email-errors` metadata-free row 2 legacy:
raw 5,221 `f766c012f4236b01ed532be7e888de4cc19224a2f106fda6767508fa6d222a2f`
-> **5,248** `5e2539a6ba8fc5abafef1a3028858d5a91bff05ca346f0842b7f4e41ad3e61ca`,
`--redact-paths` 5,134
`899e8d64a6436b8d79745e8e3e01bff1baf4b6b060c4c40505e3551a19fed0f6` -> **5,161**
`71a277e1b9bbf5f84335afe705cc5f39593e5f0cc14bd768663d781f3fc5a2eb`; both
+27 B with rule-removed bytes equal to the stored 0.10.0 files and rule count
1 vs 0 old.

### Emails rendering a non-empty metadata block (0 B delta, byte-identical)

All metadata-block emails matched their 0.10.0 references byte-for-byte with the
same SHA-256, one shared rule, same position and no duplicate/inline wrap:

| Variant | 3-key metadata en (bytes · SHA-256) | 3-key metadata de (bytes · SHA-256) | 6-key metadata en / de / errors (bytes · SHA-256) |
| --- | --- | --- | --- |
| `row1-story` | 5,511 · `4d66dcdf13d84ec02029295d9aed8f042160713e1a4368f706a2c60ff9cdab30` | 5,603 · `81672ff641f253d9483058f01cc32f68f373ad5f08594029109295bd56bf6018` | 5,937 · `4c8e901806a05eaee38c0bdffb17a2c023bdb039fb801f5b901700466316169b` / 6,029 · `fe8bc2b0b78b337f9944ac35dad6862a5b4aeff85507598290b01b4072a0084c` / 6,055 · `56b5fdc1a1a8ec9bc71b969f931fda53fa16a460ecad67e494a2e63b563d72d6` |
| `row1-group` | en 5,510 · `4e851e8b0adccc35de2621be237cca45bc9dc1e6fb1c85f225f2dc30dadaeb98` (installed 0.10.0 API; no stored 3-key/de) | — | — (no stored 6-key reference) |
| `row2-legacy` | 5,545 · `6e90ff6468db77e8f5f3f243c61af9fa61113c5a8ddc03e2471e3e508075a31d` | 5,638 · `0aa549215cd5dadf8f5c138fb4b362b003ecd97f2cf73e379bc6d04847bf6986` | 5,971 · `fea453d969e4379aeddf3d334783738b1b221e55d941de20ae8eff9a58ec1906` / 6,064 · `f4f4e475e23ebf7a7a5dfd11d92d1e5250a5b0315fb629bcdb1d8f9be6a2b3a5` / 6,221 · `7b22c0a61d1ec22483cc5cd78ae8f0e3c37f3079dad0f59ce98a5bfefc378ecc` |
| `row2-messages` | — (no stored 3-key) | — | same as `row2-legacy` (5,971 / 6,064 / 6,221 B, same SHA-256) |
| `row3-playwright` | — (no stored 3-key) | — | 5,707 · `acc94b54fe46da47ed5844f316d028fb28655850fd0886695f8530958f67f127` / 5,803 · `1173d2ce71dc718d0861fa2c00929ee97f1768a20fb637f9ff3f24ab846fe1c9` / 5,678 · `2b054cd51532d7229cebfd3e1b200771c30ec5110fb5a61d5d8aaddedde5eac5` |
| `row4-junit` | 5,279 · `7990eac6ed765a691cb580f90f1e3bb56b8077f31d0c7899979746612909af66` | 5,375 · `1e9321530aec528224d4e2cbe0731ec636e69188b926d13b51a97572cd6a9de5` | 5,705 · `7ee8b1056272d5c6d9dfad8a43d5ec85fdf51281e5b5fca15cc799c6511a2eed` / 5,801 · `0f5e3df6ed87b5651f4b259f224945376e314625ded4a685dbf7ddc6344748b3` / 5,676 · `f6b60ce314b95274cb23b754f67085f06d33b2106cbbb8e564bf3b6230f8c20e` |
| `row5-cucumber-jvm` | — (no stored 3-key) | — | 5,484 · `5bcad807b1200b532a4df1844d638e1b713791cdfe40c133ec2fedbca98f20e3` / 5,559 · `922c6b9035a2c3f4ff45b75a9a625f0489175d81f7ac239928ebfcc6e0b5b5bb` / 5,455 · `0f0287a866f77e90c48624009f50e6f533df7bf915c9ee5bc4beb749e725924b` |

3-key metadata references: stored 0.10.0 candidate `meta/flag` and
`meta/flag-de` emails on rows 1 story / 2 legacy / 4; 3-key flag report
`email-report.html` also byte-identical to stored 0.10.0 (row1 100,511 B
`3382b983cd25e102d02a9500bb0b4d8a5a7d4ba6c32a5c1fa09d6b17fc103425`, row2
82,334 B `c04e7ac17819cd93cc50b78896288f5b1b8701fbb3773964d7bb2c630075735f`,
row4 287,947 B
`8b932ebe49d895f09a98fbc5f7938d657a9e57417bfd9da9f62164f55cd16b651`) and
`--json` stdout unchanged by `--email-meta`. 6-key metadata references: stored
B-025 host-run emails (report.html name) on six variants for en/de/errors and
`--email-errors --email-limit 1`; row 1 story / 2 legacy / 4 3-key also match
the 0.10.0 matrix stored refs; 6-key reports (default and `meta-flag`) matched
released 0.10.0 / installed 0.10.0 CLI bytes. B-025 stored report files were not
used for report identity because that pre-release tree predates the 0.10.0
client-script -3 B cleanup; released 0.10.0 stored/installed outputs were used
instead. Old stored metadata emails already contained 1 rule; current contains
the same 1 rule at the same position.

### Report, JSON and CI unchanged otherwise (baseline hashes)

Every compared report/JSON/CI/index/manifest/static/German output was
byte-identical to the stored 0.10.0 candidate files (all matching recorded
hashes) on all seven variants: baseline default `report.html`, details
`--json` summary, `ci.md`, `report.md`, `manifest.json`; static `static.html` /
`summary-static.json`; German `de.html` / `summary-de.json`; email-run
`email-report.html` and `summary-email.json` (stdout). Current baseline default
report/details summary/manifest highlights: row1 story 100,212 B
`82b77fdefaa2b50564dbed177ef5b3109a9d67de67319c07e9c7da957cbf58b2` / 3,675 B
`dee780a791bebefbe9f8605214ec907145b86bbe931eddc86a137b663ff0ae76` / 1,006 B
`d667f2fac42cd10d4be5d77d22df36246f2f55f30e52505d172ff36ff7dc90e6`; row1
group 118,911 B `f580da38431e5dc3b802fb331d20467aeed8b32ffddc126209a4b2f4842b2d80`
/ 4,641 B `9b2cefbe764569a89be61512962a357f4f72b3d80183a56a94e310d5cc38af3a` /
1,007 B `7946efd6717fb04d6619a487229f7f09f1e2aa8e800de612171807473cea64f2`;
row2 legacy 82,035 B
`fcb331ff2320eb5ae407c4c17f70c5ed439b23e64e4616ed5e258210a4221390` / 2,350 B
`89ec52c3432651a88f0ef046eb076a3e8de0e8478eeaf01a7d81022cbf91e218` / 1,024 B
`3f2b8dd948f804353b6b790b1ebb65462d30b261438d6fd23fcce45105813f01`; row2
Messages 82,311 B
`202b2db149cc442177e7a14d49a3550ad83c84f9d8f9d985de0043ec146db338` / 2,582 B
`daf274715b8824c1d75d2ececd675e2531f0ae1c7913a056f887531a08e2d099` / 1,043 B
`95bba4e8b4d4919b53c8d4fd2c9de78f9784a759c711177fbb1b174939ec6b43`; row3
292,547 B `78a0a3ba67f7cbd7a0fd20b2007fff1a5376425cf600beaad6e9d99c956f48da` /
87,129 B `89957e0f34745939a7c84a601269f37e1fb2861c91830c6b069341287483b775` /
859 B `568e0e23b3ef9ca442a22cdffd2ca6138827bb2a3292fe1abffa3267f75441dc`;
row4 287,648 B
`5edb25c23271c2797326542e6108ad694d41a99fabfdb0f250b9d653e1413395` / 44,195 B
`4f6df3d84af916acb3ab77bc680db23c94d4e57fc8b127740aa9c8291bcbbafd` / 859 B
`a2dc97206a1c0c1056d9af7a09e4929fc1258c00b06bb943e39dc4dcc156dace`;
row5 104,762 B
`d7cd8603e8f92eba292e5f5f9eb0c0da19c1a3622f142b1b3df23b84ce7bd4ea` / 11,432 B
`a1430b9435163d0a3f7f4d0222873525b1ea4fb30cf16379eb9866992a868009` / 853 B
`2c50fb7c2efdff9c9441997d5e5d1a136487d3e47152def53aa9cf1abc19b42a`.
Email-run report / plain summary / CI bytes and SHA-256 (all equal stored 0.10.0):

| Variant | `email-report.html` (B · SHA-256) | `summary-email.json` (B · SHA-256) | baseline `ci.md` (B · SHA-256) |
| --- | --- | --- | --- |
| `row1-story` | 100,200 · `1ca20fea7f54959d96a57e062cf87ba2ed3d8fd9fe6781cf92d610370bda3c07` | 3,497 · `114398c08b7d4c08b44d2e1ad646d67962aa44680823dfa70a1a040015dc542c` | 512 · `609618e5a9905c85074bd301e9433fb5aa51c9c09580e56d6d029ee38f26cc65` |
| `row1-group` | 118,899 · `db7b9b23fe741d4952a9154db24fc2915ae83f6cba9fd8c0a6398fc9a2c40577` | 4,446 · `94ae7bd7ad97030cf95c914d20ba021f04c397a7428d83b931f96ff7266d896f` | 513 · `34ebd355ac628445498d27d87a1405713a47a65e568d9a9d90600d852a786608` |
| `row2-legacy` | 82,023 · `74053da0388ecbc71356c2b2911e5cec39761a906947b1c103f80eb9b097c2d0` | 2,191 · `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306` | 664 · `e732b4643863cca72a573ac4cfa5ae1ec601b26e5a22b740308c95a8cbe0bff7` |
| `row2-messages` | 82,299 · `72abd9672122af16b6205b79ea295e42764a01c32dfcbc626120e383c2eb617e` | 2,191 · `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306` | 664 · `e732b4643863cca72a573ac4cfa5ae1ec601b26e5a22b740308c95a8cbe0bff7` |
| `row3-playwright` | 292,535 · `bdc7147b733cfc957881589ff16dbb315403b9e689b81d6733c43248157f657f` | 73,582 · `ffcf5697e8b6fd8b86f09ecd18ee1bee22a8a0c0b6f9299f0c4bfb292e419623` | 483 · `1283d8664583218a6df6b9d86e8c926438dfe0d43971cf9184ca3535c61068be` |
| `row4-junit` | 287,636 · `602a61ec6565487a7996926f7ff88ed2ef52d8892b798f341a2da09a68973163` | 44,080 · `77559d167e158acc11d26b5575c346502935d79971f1a2c53fa19d9290ddfb2b` | 541 · `aee4f31e1b6cdca48ff237fdda5f1558604fc6360c37d91d9873d36215351f3f` |
| `row5-cucumber-jvm` | 104,750 · `b6c32aa67c113c187798f76d01911f00fd2c3ab2b6c801b01d3632af45b3591d` | 11,166 · `808c41c04c084a52d22acfc7f2dbb335fbf803783359e942fa61668ecdbce212` | 342 · `8f31148fa6db1510f19c4a2ac1deafc6c2b2af827e613f09b8c90201aee923d0` |

`--help` 4,168 B `8fb22b03970fdab8b2796c638005564668e42dc8e8e24fc82d1f3b5d037c968c`,
`--capabilities` 1,464 B
`fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28`,
`--version` 7 B `dc24feb5bd35084d8ae32a4eafbec12352707d4662401fcbcc9bbd696cde77a9`
unchanged.

### German metadata-free default email and 320 px/200 % browser wrap

German metadata-free default emails against installed 0.10.0 CLI/API
(`--locale de --title "Host email"`), +27 B with rule-removed bytes equal and
report/JSON unchanged:

| Variant | 0.10.0 German default (bytes · SHA-256) | New German default (bytes · SHA-256) | Delta | German report (bytes · SHA-256) |
| --- | --- | --- | ---: | --- |
| `row1-story` | 5,029 · `311c284dffd08f6043fcc76dee44f5f0283f960f1438fd77f8c90e68aa2d9be0` | **5,056** · `bf48106745136f8b68df6ad2b6d0afabb142e578e261a3bd20553f51e26ed7d7` | +27 B | 102,254 · `a3e240d5adc0b5dcc36cf0590fe362aeb5f00be8e801d2f8f1484044837a5c65` |
| `row1-group` | 5,029 · `5be48474e9a473172aaa7c990be3057c72383bf4bbc3777f2f746383969ba0e4` | **5,056** · `99a84f0c0a8f38eb1fbb3de4684a046d2575849fea54102c1c89aa6a98ba1e26` | +27 B | 121,002 · `91e02d71f0f4148a899b7100fe16d69d07c560a1f0c62fdc227870e8fad77b46` |
| `row2-legacy` | 5,064 · `742b65eb1489d599add79aaf828a0db85f02d2456ae9679208e431e4a6fedd84` | **5,091** · `d486bcba7bf1ddb28c6201d0470b165219655eea29d3f7287037186989783b3a` | +27 B | 83,924 · `e386e111b78887cdc3dec102247db9c4249b3c69c9782eae28d4a081b496fe15` |
| `row2-messages` | 5,064 · `742b65eb1489d599add79aaf828a0db85f02d2456ae9679208e431e4a6fedd84` | **5,091** · `d486bcba7bf1ddb28c6201d0470b165219655eea29d3f7287037186989783b3a` | +27 B | 84,222 · `c0a8599a6c058dd519d5f14389c3f2bf48a6f8f315a69f640cac005834343e11` |
| `row3-playwright` | 4,803 · `fbfe2b629953919b84881264e10acb5b27aac2a4f0175a7a248f3dd947673ea6` | **4,830** · `e3f34c1e423a8def305c9657122c08739036cf94e57d3b124eb6737cedaa4b48` | +27 B | 297,049 · `a1dbe1803dbbe641d7624032b963a427dc1ca4fe336a0987d2aa3afdfb9b1f7b` |
| `row4-junit` | 4,801 · `ef3f6d0b41cb88540efef32ee8311b6de1dd997dbe27a2fb06bf9f781ae34b71` | **4,828** · `aa2fc5d5016121d72453e7dd319f1bc448b95501982143a7ce7f2fbb86401c25` | +27 B | 290,464 · `48807103a156372ebaa51b73bd82a88c0bf05d2de4c762b206f0a7a7a2091c35` |
| `row5-cucumber-jvm` | 4,559 · `71841bcb4897becc2dbad6d8f7c3700ae7831fe519e924419f5d7dc37402bc63` | **4,586** · `8a66ebdd1036407a20df4556e52d2605dcbe69758dcc8ace3bab2e451135c974` | +27 B | 106,801 · `5521ccbf325e696c48cdf841a86e009ca519d0b9083aaf9ea0110038df754fc2` |

Browser smoke: `npx playwright test test/e2e/email-wrap.spec.ts --workers=3
--reporter=line` — **9 passed (9)** in 37.2 s (Chromium `161.0.8219.4` 3/3,
Firefox `162.0.1` 3/3, WebKit `27.2` 3/3; no engine skipped). The spec generates
the German metadata-free default email with built `writeEmail`
(`fixtures/i18n/german-testdata.json`, `--locale de`, no `--email-meta`) and
opens it at 320x900 with injected
`*{font-family:'DejaVu Sans','Courier New',monospace !important}` and doubled
computed font sizes (200 % text); its three tests assert failed h2
`overflow-wrap:anywhere`, word-internal `Fehlgeschlagen` break (>=2 line rects),
document horizontal overflow <=1 px, heading inside card/viewport,
title/heading/failed scenario/counts/report note visible and no
scripts/links/images/remote requests, plus a rendered-metadata English/German
case and a metadata-off/empty German case with one shared rule. Pre-fix RED
failure measurements are preserved in `red-run.md` and `baseline-evidence.md`.

### CMP parity comparison (task 5.2, required order; local pinned tools/research read-only)

- **Official Cucumber HTML formatter first — `@cucumber/html-formatter@24.4.0`**
  (local pinned install `%TEMP%\cmp-official` with `@cucumber/messages@35.0.0`;
  package `bin` absent): no CLI and **no email artifact**. `email`/`mailto`
  hits in bundled `dist/main.js` are markdown autolink helpers, not email
  reporting; CSS has no `overflow-wrap`/`word-break`/`word-wrap`. No email
  artifact to compare; no regression.
- **Allure 3 mail:** local `allure@3.22.1` CLI install
  (`%TEMP%\cmp-allure`) does not include the optional
  `@allurereport/plugin-mail` package; pinned research snapshot
  (`%TEMP%\tolkira-research\allure3-mail-render.ts`, `allure3-mail-data.ts`,
  `allure-mail-readme.md`, package metadata `@allurereport/plugin-mail`
  3.33.0) renders a 640 px MJML `mail.html` from stats, pass rate, duration,
  optional report link (when known), async CI build/branch/PR probing and
  failed/broken names with shortened errors (default `maxFailed` 20, 300-char
  messages, no locale option). Static inspection: zero `overflow-wrap`/
  `word-wrap`/`word-break`/`hyphens` declarations, `white-space:nowrap` on stat
  cells, failed rows without an anywhere-wrap rule; `<mj-preview>` preheader
  and MJML dependency. Tolkira intentionally differs (600 px offline table,
  explicit `--email-meta`, no report link/CI probing/preheader/MJML, 5 default
  failed rows, `en`/`de`) and its shared `h2{overflow-wrap:anywhere}` now covers
  failed/metadata headings in every email, closing the default-email gap
  relative to the 0.10.0 email; no regression.
- **MCHR — `multiple-cucumber-html-reporter@4.6.0`** (local pinned install
  `%TEMP%\cmp-mchr`): `emailReport`/`--email` writes `email-report.html` with
  KPIs/statistics/top-five slowest, 960 px max-width, embedded Tailwind and CDN
  Font Awesome, localized including RTL; `dist/templates/email.liquid` has zero
  `overflow-wrap`/`word-wrap`/`word-break`/`hyphens`, uses `overflow-x:auto`
  wrappers, `overflow:hidden` and `white-space:nowrap` stats/durations, and has
  no failed list/heading. It offers no narrow-width unbreakable-heading wrap
  guarantee; Tolkira's deliberate no-CDN/no-Tailwind/no-logo/no-slowest-list
  differences and offline 600 px table are documented non-goals. No new gap.
- **Classic `cucumber-html-reporter@7.2.0`** (local pinned research install
  `%TEMP%\opencode\parity-2026-11\cucumber-html-reporter`): no email option or
  artifact (`emailReport`/`--email`/`mail.html` absent from `lib`/`index.js`/
  package); report templates only, with legacy Bootstrap hierarchy
  `word-wrap`/`word-break` rules and one `overflow-wrap` in the bootstrap report
  template. No email artifact to compare; the compat shim adds no email option.
  No regression.
- **Playwright `1.66.1`** (local pinned `node_modules/playwright` +
  `playwright-core`; host row 3 uses 1.62.1): no official email reporter or
  email artifact; `lib/reporters` has no mail/email output, and local
  `word-wrap`/`word-break` hits are in dashboard/trace-viewer/CodeMirror UI
  assets, not an email template. The third-party `playwright-mail-reporter`
  (SMTP, optional result link/errors) is not official per
  `docs/research/email-report-practices.md` / `pw-mail-readme.md`. Tolkira
  writes one local offline file only, no SMTP/network/linkifier; deliberate
  non-goal unchanged. No regression.
- **Findings:** no regression and no new parity gap; the new 27-byte shared
  failed-heading wrap is consistent with the existing metadata-email behavior
  and improves narrow-width/200 % default emails; competitor emails
  (Allure 3/MCHR) do not provide a stronger unbreakable-word wrap guarantee and
  classic/official/Playwright have no email artifact. Deliberate differences
  remain documented non-goals in `docs/EMAIL.md`, `docs/PRODUCT.md`,
  `docs/LIMITATIONS.md` and `docs/COMPATIBILITY.md`; **no durable follow-up
  issue or backlog item is needed** and no remote issue was opened.

### Limitations and readiness

Built `dist/cli.js` in the repo with read-only pinned inputs, not a packed
tarball; host suites/Maven/Docker were not re-invoked because producer
artifacts are unchanged and hash-verified before/after. Exact 0.10.0 email bytes
exist only in temp evidence roots (hash/byte-verified against recorded hashes)
and are not committed; row 1 group has no stored 0.10.0 non-empty metadata
reference (checked via installed 0.10.0 API) or 6-key metadata reference;
German metadata-free default reference is derived from installed 0.10.0
CLI/API (no 0.10.0 German default host row stored). Browser smoke uses the
fixture-generated German default email across all three engines at 320 px/200 %
wide metrics, not a real-host browser render; CMP Allure 3 mail was inspected
from the pinned source snapshot because `@allurereport/plugin-mail` is not
installed in local `allure@3.22.1` (no live MJML render); MCHR/official/classic/
Playwright CMP is static template/source/package inspection; no host
screenshots, PDF or report-browser rows were re-run because report HTML/PDF
bytes are unchanged and covered by landed sibling records/e2e gate. Temporary
evidence root removed; no generated artifacts or local paths committed.
**Readiness:** task 5.2 host-row and CMP evidence is **PASS on all five rows /
seven variants** (554 checks, 0 failures; 9/9 browser wrap tests across three
engines); recorded in `docs/DROP-IN-VALIDATION.md` and here. `tasks.md` was not
edited or ticked by the task 5.2 worker; the coordinator ticked tasks 5.1 and
5.2 at `439cf1d`. No push, tag, stage, archive or publish was performed.

## Blind review fixer round (2027-01-02, task 5.3 in progress)

- Blind review round 1: SCR, CR, UXR, ILA, CMP, SEC and STR PASS; DAR FAIL on
  stale change-artifact status text only, plus cheap doc-wording notes
  (user-facing docs, evidence and pins verified accurate).
- A separate fixer fixed the DAR blockers and wording notes in the local commit
  after `439cf1d`: status headers/dated snapshot wording in `tasks.md`,
  `pir-dxr-evidence.md`, `proposal.md`, `evidence.md` and
  `baseline-evidence.md`; empty-run wording tightened in `docs/EMAIL.md`,
  `docs/PRODUCT.md`, `docs/LIMITATIONS.md`, `docs/AGENT-INTERFACE.md`,
  `docs/BACKLOG.md`, `docs/CHANGELOG.md`, `docs/ARCHITECTURE.md` and `DESIGN.md`
  (the shared rule is in every email; the failed-section heading wraps anywhere
  where rendered); byte-identical referent clarified in `README.md` and
  `docs/COMPATIBILITY.md`; LIMITATIONS Email summary row rephrased; the docs
  guard updated to assert the corrected wrap wording without weakening other
  assertions.
- No production code, pins, bundles, `openspec/specs/**` or sibling folders
  changed; tasks 5.3 and 5.4 stay open and unticked; re-review is pending with
  the coordinator; no push, tag, stage, archive or publish was performed.
