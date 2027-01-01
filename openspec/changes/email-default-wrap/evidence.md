# Implementation evidence — email-default-wrap (B-099)

Date: 2027-01-02. Branch `main`. Implementation base `42b3c05` (rebased prep
commit over the measured baseline `ef5634e` in `baseline-evidence.md`); slice
commit `5fb7add` (`fix(email): wrap default email headings at narrow widths
(B-099)`); measured re-pins, docs and this evidence follow in the docs/pins
commit. Host: Windows 11 Pro `10.0.26300` x64, Node `v26.15.1`, npm `12.2.3`,
Vitest `5.1.2`, Playwright `1.66.1`, Chromium `161.0.8219.4`, Firefox
`162.0.1`, WebKit `27.2`.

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
  stay intact. `docs/DROP-IN-VALIDATION.md` email host-row section remains for
  task 5.2.
