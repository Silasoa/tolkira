# Baseline evidence — email-default-wrap (B-099)

Date: 2027-01-02. Change `email-default-wrap` (backlog **B-099**, no remote
tracking issue). This file is the dated prep snapshot at prep commit `42b3c05`
over the exact starting commit `ef5634e0c33bb20e17f757ba3b52d0a2bced3b72`
(`ef5634e`, `docs(openspec): record tagged-pdf reviews and final handover
(B-027)`), clean tracked tree before these OpenSpec prep edits. Subsequent
implementation, docs/pins, gate and review status is recorded in `evidence.md`
(tasks 1.1–5.2 complete; 5.3–5.4 open). Host: Windows 11 Pro `10.0.26300` x64
(`win32`), Node `v26.15.1`, npm `12.2.3`, Vitest `5.1.2`, OpenSpec `2.5.0`,
Playwright/`playwright-core` `1.66.1`, Chromium headless shell `161.0.8219.4`,
Firefox `162.0.1`, WebKit `27.2`. At this prep snapshot the package version
stayed `0.10.0`; no production code, test, script, dependency, pin, current-doc
or version change existed in this prep.

`npm run build` regenerated only gitignored `dist/` and generated assets; no
tracked source/test/script/package file was edited. Prep writes only under
`openspec/changes/email-default-wrap/`. `git diff --exit-code -- src test
scripts package.json package-lock.json` exited 0 (empty) before these prep edits
and after them; `git diff --exit-code -- package.json package-lock.json
THIRD-PARTY-NOTICES.md` is also empty. `src/email.ts` baseline is 15,446 B
(`bc7714e1c548aa9a168114cdcccc281bf5eb05336a9a3aa98e6eee4564f18d22`) and still
contains the conditional `metadataStyle` local at lines 298-299 and its
template interpolation immediately before `</style>`.

## Task 1.1 — canonical sibling state and starting tree

- Canonical six-change 0.11.0 "PDF delivery controls" order:
  `pdf-paper-size` -> `pdf-footer-text` -> `pdf-size-warning` ->
  `pdf-os-sandbox` -> `tagged-pdf` -> `email-default-wrap` (this change last),
  never concurrent; all pin-changing changes are sequential. All five preceding
  siblings landed in that order by `ef5634e` and remain unarchived (spec sync at
  0.11.0 closeout), with their evidence folders on `main`:
  - `pdf-paper-size` (B-030): opt-in `--pdf-paper <width>x<height>` /
    `PdfOptions.paper?: { widthMm: number; heightMm: number }`, 30-5000 mm each
    with up to two decimals, `--pdf-paper requires --pdf`, conflict with
    `--pdf-format`/`format` (exit 2/reject naming both before reads/writes or
    launch), width x height used as given (orientation follows dimensions, no
    named landscape option), maps to Chromium `width`/`height` mm strings
    without `format`, keeps 12 mm `@page` margins, narrow `30x150` leaves a
    6 mm content box; resolved B-030 entry preserved.
  - `pdf-footer-text` (B-022, issue #49): opt-in `--pdf-footer <text>` /
    `PdfOptions.footer?: string`, off by default, empty/whitespace/
    sanitized-empty treated as off, missing/ambiguous values parse-fail naming
    `--pdf-footer`, requires `--pdf`; sanitize/cap (200 code points + `…`)/
    escape/` onerror=` hardening; literal only with no placeholder or template
    expansion and no auto URL/date/path/title; caller-supplied text stays
    literal (including paths/URLs/date/secret) and is not path-redacted;
    centered 8 px span alone; combined with page numbers one full-width 8 px
    flex row inset 12 mm left/right
    (`width:100%;box-sizing:border-box;padding:0 12mm`) with text left and
    unbroken `pageNumber`/`totalPages` right; long/wide footer text may wrap
    upward and narrow paper may clip/overflow as accepted limits; resolved B-022
    entry preserved.
  - `pdf-size-warning` (B-028, issue #50): CLI-only advisory PDF size warning
    after a successful PDF write sharing `--max-size <mb>` (default 10 MB,
    strict-above exact bytes, one-decimal MiB-as-MB display labelled MB, exact
    one-line English stderr copy, reduction hint); post-write warning block
    emits report HTML warning first, then PDF warning, then skipped-attachment
    warning, after report/PDF/email/history writes and before
    `--ci-out`/index/manifest/stdout; email/history write failures suppress it
    while later `--ci-out`/index/manifest failures occur after it; plain English
    in every locale including `--locale de`; `renderPdf` stays silent and
    `PdfOptions` adds no size/warning option; no hard cap, abort, discard,
    compression, rewrite or streaming; `--capabilities` byte-identical with
    `defaults.reportWarnMb: 10` documented as the shared default; resolved B-028
    advisory-slice entry preserved.
  - `pdf-os-sandbox` (B-029, issue #51): opt-in `--pdf-sandbox`/
    `chromiumSandbox?: boolean`, default launch stays unsandboxed
    (`chromiumSandbox: false`/`--no-sandbox` with `{ headless: true }` and no
    key); `true` launches Chromium once with `{ headless: true,
    chromiumSandbox: true }` and no silent fallback/retry; non-boolean rejects
    naming `chromiumSandbox` before launch; sandboxed launch failure uses fixed
    single-line guidance (non-root, Linux sandbox support/user namespaces,
    container, omit option; raw detail only on cause), CLI exits 1 naming the
    PDF path, keeps report, skips later outputs, leaves no partial PDF; install
    guidance takes precedence for missing engine/browser; root lacks sandbox
    privileges and fails clearly; verified non-root Linux path uses unprivileged
    user namespaces with a permitting runtime/seccomp policy; Chromium headless
    shell ships no SUID helper and SUID-helper support is not verified or
    documented as available; Windows/macOS use their OS sandbox; resolved B-029
    entry preserved.
  - `tagged-pdf` (B-027, issue #52): opt-in `--pdf-tagged` / `PdfOptions.tagged?:
    boolean`, off by default, needs `--pdf`; non-boolean rejects naming
    `tagged` before engine launch; `tagged: true` adds only `tagged: true` to
    `page.pdf` print options (no outline, no unknown key, no runtime PDF
    structure parsing); no silent fallback; Chromium best-effort tagged
    structure on supported Playwright/Chromium versions; **no PDF/UA, WCAG or
    Section 508 compliance claim** and no guarantee of complete/correct reading
    order, alt text, headings, lists, tables, links, attachments or
    screen-reader behavior; no automatic report-HTML remediation; fixture
    growth 141,442 B vs 111,447 B untagged (+29,995 B / +26.9%) and host
    growth +26.4% to +140.8%, can trigger the advisory `--max-size` PDF warning
    with no cap/compression; manual reading-order audit recorded with honest
    limits (no screen-reader validation claimed); B-100 residual Chromium/
    reader quirk trigger recorded in `docs/BACKLOG.md`; resolved B-027 entry
    preserved.
- No later pin-changing sibling has landed; no `email-default-wrap` production
  code/test exists at baseline. Clean tree before prep; no production diff vs
  the spec handoff. `docs/BACKLOG.md` keeps B-099 as the open P3 row with Issue
  column `—` and trigger note; resolved B-022/B-028/B-029/B-030/B-027 and the
  B-100 trigger are present and preserved. No sibling option/status was dropped
  by the prep rebase.
- Tracking issue: no remote tracking issue exists for B-099 (Issue column
  `—`). Per tasks 1.1 / design open question 2, IR review and a remote issue
  are optional; the coordinator may open one after IR or record the no-remote
  decision in change evidence. Prep creates no issue or draft and leaves this
  coordinator-open.
- `openspec validate email-default-wrap --strict`: exit 0, `Change
  'email-default-wrap' is valid`, zero warnings after the prep rebase.
- `openspec validate --specs`: exit 0, totals 10 passed / 0 failed; only
  pre-existing long-requirement (>500 characters) warnings in unchanged main
  specs remain.

## Measured CLI surface baseline

Measured from the fresh `npm run build` tree at `ef5634e` (`node dist/cli.js`,
raw stdout/stderr buffers hashed with SHA-256):

| Invocation | Exit | Stream | Bytes | SHA-256 |
| --- | ---: | --- | ---: | --- |
| `--help` | 0 | stdout | **4,168** | `8fb22b03970fdab8b2796c638005564668e42dc8e8e24fc82d1f3b5d037c968c` |
| bare usage (`[]`) | 2 | stderr | **4,168** | `8fb22b03970fdab8b2796c638005564668e42dc8e8e24fc82d1f3b5d037c968c` |
| `--version` | 0 | stdout | **7** | `dc24feb5bd35084d8ae32a4eafbec12352707d4662401fcbcc9bbd696cde77a9` |
| `--capabilities` | 0 | stdout | **1,464** | `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28` |

- These rows match the current pins in `test/cli/cli-equivalence.test.ts`, the
  capabilities pins in `test/cli/capabilities.test.ts`,
  `test/cli/email-metadata-cli.test.ts` and `test/docs/*`.
- `docs/AGENT-INTERFACE.md` capabilities JSON block: 1,464 bytes (JSON content
  plus trailing newline), SHA-256
  `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28`, byte-equal
  to live `capabilitiesJson()` / `--capabilities` stdout; `defaults.reportWarnMb:
  10` is documented as the shared default for report HTML and PDF warnings; no
  additive email/PDF flag or `modifiers` token is enumerated. `--capabilities
  --pdf-tagged` and `--capabilities --max-size 5`: exit 2, stdout 0 B, stderr
  4,262 B (capabilities-alone message + usage; usage grew with the landed
  sibling flags).
- Current help order (lines 8-20): `--pdf <file>`, `--pdf-format <a4|letter>`,
  `--pdf-paper <width>x<height>`, `--pdf-timeout <ms>`, `--pdf-header`,
  `--pdf-page-numbers`, `--pdf-footer <text>`, `--pdf-sandbox`, `--pdf-tagged`,
  `--email <file>`, `--email-limit <n>`, `--email-errors`, `--email-meta`; the
  `--max-size <mb>` line is line 40: `Warn when the report or PDF exceeds this
  size (default 10)`. No email flag or help line changes in this change.
- Intentional re-pins later: only default-email byte/SHA pins in tasks 4.1 and
  measured declaration/bundle pins in tasks 4.2. `--help`/bare usage,
  `--capabilities`, `--version`, capabilities JSON example, landed sibling pins
  and default non-email outputs stay at this baseline.

## Measured parity fixture, bundles, declarations and assets

`test/fixtures/build/parity.json` at `ef5634e` (verified by the green
`build-parity`/`display-uri-hardening-s9`/`report-surfaces` tests):

- `baseline`: `tagged-pdf over pdf-os-sandbox over pdf-size-warning over
  pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0
  baseline 2b57000` (contains `0.9.0` and `2b57000` tokens; keeps all five
  landed-sibling tokens).
- `declarationCount`: **83** (82 `.d.ts` + 1 `.d.cts`); `distEntries`: **90**
  (87 non-map entries + 3 source maps); `tarballEntries`: **106**.
- `declarationManifest.sha256`:
  `03fd803840993a52fee6e603494e4c61c10977c1af007c6dcd7bfe379b5ee289`.
- `report`: fixture `test/fixtures/legacy/happy.json`, title `Characterization`,
  SHA-256 `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`
  (`EXPECTED_REPORT_SHA256`).
- `publicDeclarationHashes` / `EXPECTED_PUBLIC_HASHES`:
  `dist/index.d.ts` `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`;
  `dist/compat/cucumber-html-reporter.d.ts`
  `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`;
  `dist/compat/cucumber-html-reporter.d.cts`
  `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`.
- Sibling-changed declaration hashes (current values match built `dist/`):
  `dist/pdf.d.ts` `689d7e5e9e29e6ed8f12dd4f427eb9fdc705cda6f125433df8dfcf2cefe74cf4`;
  `dist/cli/args.d.ts` `6fc162b5695e14761105ab7b67b636bb0e589044056cd6b3d4ed3da3a15e2adc`;
  `dist/cli/options.d.ts` `98d4cc61851561f3a64e02f268914223fe45fe488900d02a79d6fad08a04de03`;
  `dist/cli/plan.d.ts` `dfd6715b5c07280837c6d08e7bf73cab40124f83506d8c8d641ddeae0afec63f`;
  `dist/cli/execute.d.ts` unchanged 403 B /
  `6b5e1189fdcff9c220a010444c4f212800e1715a9e5f0fe821533d4675517de0`.
- `test/fixtures/build/parity.json` file itself: 15,883 B,
  `a28d28a17c6eea1de50af092c90d0aa838466ca21e69ebe4026bfb8459428a80`.
- Source maps: `dist/cli.js.map` 994,004 B
  (`bebc2f8c98cba6e55e919192097484022eb3d968005b8ac61ec21cc7de04a4d6`),
  `dist/index.js.map` 855,267 B
  (`bec82a9d677c6c32c93370460186774d31ad6bc6066211a4d4465ea677fec34a`),
  `dist/compat/cucumber-html-reporter.js.map` 140,829 B
  (`22775c37eb27e774bf649eb07cb8a18ccaae1fd81a3a984874f68f640d332e44`).

| Bundle / surface | Measured bytes | SHA-256 | Ceiling | Headroom |
| --- | ---: | --- | ---: | ---: |
| `dist/cli.js` | **517,367** | `a0796b0e77ce3a1cc636b4a26b9232063d8850ae4b7f6cded3ff6b46738d9832` | 527,714 | 10,347 |
| `dist/index.js` | **441,299** | `e3e7540c80bba1d06d606f9cb323317498e165bcd30fd571a252563c1f30b603` | 450,124 | 8,825 |
| `dist/compat/cucumber-html-reporter.js` | **18,761** | `8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60` | 19,136 | 375 |
| `dist/compat/cucumber-html-reporter.cjs` | **300** | `9b06de9cca8471d62d8e13a3cde0848f6149ce7f97b48301f36f85de0aa32f64` | 306 | 6 |

Ceilings are the fixture values (`floor(preChangeBytes * 1.02)`); no ceiling was
raised manually.

Generated assets (fresh `npm run build`):

- `src/i18n/catalogs.ts`: 232 keys x 2 locales, 34,541 B, SHA-256
  `69208994be8e8a926ca9462258e2aadd811c4d597041e00f74162e096bbe2954`.
- `src/render/styles.ts`: 46,394 B `REPORT_CSS` + 1,350 B `BASELINE_CSS`, file
  47,944 B, SHA-256
  `06b8cc4940ea1199b40220910da435e8f445c1e147755d2390f5312d5be95387`;
  pin `test/helpers/asset-pins.ts` `REPORT_CSS_SHA256`
  `6b31180c13d49a138044659802901b3346b8a5fc6db89e441c18873a50fcea35`.
- `src/render/client-bundle.ts`: 17,487 B `CLIENT_SCRIPT` (budget 17,500) +
  3,353 B `BASELINE_SCRIPT` (budget 6,000), file 21,837 B, SHA-256
  `011a125807d6dc1a8c8ab825e91bb65af3d3563df242ebe836df0039ce33f2f4`;
  pin `CLIENT_SCRIPT_SHA256`
  `fb906f8018980d7b439f09f474db05369c6009f1bc810c506090817a75950ed0`.

## Package metadata and dependency surface

Measured at `ef5634e`:

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `package.json` (version `0.10.0`) | 4,542 | `978fbda67ee30a9dca419bca3762d846ef1718f2e5d52a8a469699edb1ebb416` |
| `package-lock.json` | 181,780 | `4389a3e6d0afb3f1f3a1d06a3c754b5c7f64de2995bde572614469900a102ca5` |
| `THIRD-PARTY-NOTICES.md` | 1,563 | `a6cc335ff96dd54c2e4aa967ab8ad57c5c1e4ff0c31913ed6d963bc0fe71a5d343` |

`peerDependencies['playwright-core']` stays `'^1.65.0 || ^1.66.0'` with
`peerDependenciesMeta['playwright-core'] = { optional: true }`;
`devDependencies['playwright']` is `^1.66.1` and the lockfile resolves
`playwright-core`/`playwright`/`@playwright/test` `1.66.1`; `engines.node` is
`>=22`; `files` includes `llms.txt` and the docs set; no new dependency,
source-root file, dist entry or tarball entry.

## Default report, summary, CI, manifest and history pins

Read from current tests/pins and verified by the green focused baseline batch at
`ef5634e`:

- Parity report HTML (`test/tooling/build-parity.test.ts`):
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`.
- Screenshot fixture S17 (`test/cli/pdf-format-cli-s17.test.ts`): report SHA-256
  `d34196f503f97f0dbe1f3894698afcf6c9b2a85957f5c45040fcb1e6b6acb426`;
  summary SHA-256
  `09c4be0d7b20f5f9981521956e94d3b7cffc7a932856850090d49c3cce9b2da8`.
  S18 (`test/cli/pdf-header-cli-s18.test.ts`): report SHA-256
  `52b49cbec6369822594bdcead9ad64726261d0de8ac99427698d5c938a5d031f`;
  same summary SHA.
- CI defaults (`test/ci/redact-paths-ci.test.ts` `CI_BASELINES`, title
  `Redaction synthetic`): github 212 B
  `5a4d30087c653c468df2b4dbaa5b8c2d8907e2c4f3886d4be5e1a035fb40d4a3`;
  azure 226 B
  `578d237c85265dd2197de8e1dd9361fd9bf58b07c1a9308f3a7336aa6c8aa2d6`;
  generic 206 B
  `bbcd0ce77a1e38c14696b6ff0ec3aa9288d7d7466f2011c7710c9b546a7b7cc0`;
  markdown 539 B
  `b38e89ad9a2ca1c4a669f440eed2bf6687de089a4104e705af1c7c253083c58b`;
  index 621 B
  `4b2764395dde4d4ab0c41c63c134fd1323e14f06cb5738e20c170b7b3a2b5874`.
  No-baseline Markdown SHA-256
  `008bd39c34932402c0b0b1bdfbe71d8c44453fa1284baf544d3bcef80c18ad9f`
  (`test/ci/ci-baseline-lists.test.ts`).
- CI fixture default report HTML (`test/report/s28-ci-url-parity.test.ts`):
  `ci-full.ndjson`
  `e82aa4f9c21716872d4f7482740046f705d28f2aa27288490c0d183a6cfc324b`;
  `ci-url-only.ndjson`
  `04a101e56b94d7a1b9d711456d8828cd2e15083de5efc53004deef976d64f14b`;
  `ci-unsafe.ndjson`
  `ba1e1c507cff61441f5237b342dfded2e4c91ef5ad6cb7c8301938119cf60ced`.
- Manifest baseline (`test/summary/redact-paths-summary.test.ts`, schema 1,
  redaction fixture, `run.json`): **796 B**
  `0bada12eaa1eb34781300fd3f805a4dcb214040ba53cb483ced85d602d1baf3d`;
  summary baseline **1,373 B**
  `3efe28eda13544630bc5f46c7845eafb57228381447b908a89fa543cfed2b626`;
  history baseline **854 B**
  `0c58479bd2fdf4dbbbda93ef514a575aa483de1faba7e7598aac042382ecaa44`.
  No PDF/paper/footer/sandbox/tagged field appears in default summary, manifest,
  CI, email or history outputs.

## Default email and rendered-metadata baseline

Measured at `ef5634e` with pinned clock `2026-11-20T09:30:00.000Z` from the
built `dist/index.js` (same values as the current test pins; metadata-rendered
hashes are new baseline invariants for task 1.1):

| Case (summary / options / metadata) | Bytes | SHA-256 | Current pin source |
| --- | ---: | --- | --- |
| S15 screenshot default (`messages/screenshot.ndjson`, title `S15 default`, reportName `report.html`, accent `#1b5e20`, now pinned) | **4,945** | `1a9290eb7075c073a766cacc5812b5069b79f4296ddb5fce41863c794c08dba5` | `email-limit-s15`, `email-errors-s16`, `email-metadata`, `redact-paths-email` |
| S15 eight-failure default (`failedScenarios(8)`: names `Failure 01`..`Failure 08`, features `Feature 01`..`Feature 08`, uri `features/s15.feature`, ordered durations 5000/1000/8000/2000/7000/3000/6000/4000; same S15 options) | **6,253** | `b73186e48138c2150ef154a1fa00e85bbe5ec60f309c8af825f3425ee5b720bb` | `email-limit-s15`, `email-metadata` |
| S16 fixture default (`legacy/email-errors-s16.json`, title `Email errors`, now pinned) | **6,274** | `74fb89bbf30a79ee9c399c58260d13dfa5cbb881253ad9eff8ad4ef7def80f0e` | `email-errors-s16`, `email-metadata`, `email-metadata-cli`, `email-errors-cli-s16` |
| CLI S15 `--email-limit` default (`legacy/email-limit-s15.json`, title `Default cap`, now pinned; reproduced through `renderEmail` with the CLI options) | **6,268** | `d4a6c58174b9d04a441b76bd27b193d16b52547c28b7538fb948495f4e7d9e3c` | `email-limit-cli-s15` |
| Redaction synthetic default (`writeRedactionFixture`, title `Redaction synthetic`, reportName `report.html`, accent `#1b5e20`, now pinned) | **4,771** | `0273cddf975369eb4b3106112d9d248031b942c377bd8ca4676ee49e5a3fe704` | `redact-paths-email` |
| Redaction synthetic errors-default (`includeErrors: true`, unredacted) | **4,940** | `d6920f2b5cb0ab79ca4e0ace51926f9809eebd3ce06d1af657a78c2f23a744d3` | `redact-paths-email` |
| German metadata-free default (`fixtures/i18n/german-testdata.json`, title `Monatsbericht`, locale `de`, no metadata) | **5,083** | `ea7fedab0f75a9084f0fc68e74eb5cd6144999eff4f2adf05e254a146aef8b3d` | prep baseline (unpinned); CLI real-clock email also 5,083 B, exit 0 |
| Rendered metadata English fixture (S16 summary, title `Email errors`, now pinned, `includeMetadata: true`, metadata `{ Branch: 'main', Build: '42' }`) | **6,683** | `acfe714bc744051adbe3957b0c1ea5d63173d72306588649ab2cc5f0ac12226d` | prep invariant |
| Rendered metadata German fixture (screenshot summary, title `Monatsbericht`, locale `de`, now pinned, metadata `{ Branch: 'main', Build: '42' }`) | **5,423** | `14b6d06f5e57f53e6c4e5b258cf3ca1a8932eda4ad6be8b974434d39ad058adf` | prep invariant |
| Rendered metadata English summary (eight-failure summary, S15 options, metadata `{ Branch: 'main', Build: '42' }`) | **6,662** | `47e4be292c7c2fdf11b6561c708d176e2083c95fac6eb7d89142843ebb2d2bf4` | prep invariant |
| Rendered metadata German summary (eight-failure summary, locale `de`, title `Monatsbericht`, accent `#1b5e20`, reportName `report.html`, metadata `{ Branch: 'main', Build: '42' }`) | **6,800** | `a7482a6c4e54b297d411e0ccb40ae9f3f5e52cb9b45ac684bc82cb96d7a84fc5` | prep invariant |

Default equivalents for the metadata representatives: screenshot German default
5,013 B (`6da210aea9de1193efe8406a29a212e57893691644c3ab423c4c1b917b3111c2`);
eight-failure English default 6,253 B (`b73186e4…`); eight-failure German
default 6,390 B (`d89de6bd2c8ca52fa97d269bb14968a4217cab94e4e530aa2de538b9b5df328b`).

Metadata state/equivalence baseline (screenshot summary, S15 options):

- `includeMetadata: false` with metadata, metadata present without
  `includeMetadata`, `includeMetadata: true` with `{}` and with absent metadata
  all render byte-equal to the default email (all `true`).
- Rule occurrence baseline: metadata-free default and German metadata-free
  email contain **0** `h2{overflow-wrap:anywhere}` rules; English/German
  rendered-metadata emails contain exactly **1** rule.
- Current stylesheet tail:
  - default metadata-free: `@media (forced-colors:active){body{background-color:Canvas}table{background-color:Canvas}}\n</style>`
  - rendered metadata:
    `@media (forced-colors:active){body{background-color:Canvas}table{background-color:Canvas}}\nh2{overflow-wrap:anywhere}\n</style>`
- The rule line `h2{overflow-wrap:anywhere}\n` is exactly 27 UTF-8 bytes
  (measured). Moving it unconditionally to the same position before `</style>`
  keeps rendered-metadata emails byte-identical; metadata-free/off/empty emails
  gain only those 27 bytes and equal the new default output (planned semantics,
  not applied in prep).

## B-099 reproduction baseline (pre-fix)

Generated the German metadata-free default email at `ef5634e`
(`test/fixtures/i18n/german-testdata.json`, title `Monatsbericht`, `--locale de`,
no `--email-meta`): pinned-clock HTML 5,083 B / SHA
`ea7fedab0f75a9084f0fc68e74eb5cd6144999eff4f2adf05e254a146aef8b3d`; CLI run
(real clock) exit 0 and 5,083 B; fail-heading word
`Fehlgeschlagene Szenarien`; no wrap rule (`overflow-wrap: normal`). A temporary
diagnostic outside the repo (`%TEMP%\opencode\b099-baseline`, not committed)
opened the email at 320x900, injected
`*{font-family:'DejaVu Sans','Courier New',monospace !important}` and doubled
each element's computed font size once (200 % text):

| Engine (version) | Metadata-free overflow | Failed h2 `overflow-wrap` | Failed h2 rect (left/right/width/height) | Word `Fehlgeschlagene` Range | Metadata email (conditional rule) overflow |
| --- | ---: | --- | --- | --- | ---: |
| Chromium `161.0.8219.4` | **49 px** (`scrollWidth` 369, `innerWidth` 320) | `normal` | 33 / 336.08 / 303.08 / 89.59, outside viewport | 1 rect, 1 line, maxRight 336.08 (no internal break) | 0 px |
| Firefox `162.0.1` | **49 px** (`scrollWidth` 369) | `normal` | 33 / 336.07 / 303.07 / 89.6, outside viewport | 1 rect, 1 line, maxRight 336.07 | 0 px |
| WebKit `27.2` | **49 px** (`scrollWidth` 369) | `normal` | 33 / 336.08 / 303.08 / 89.59, outside viewport | 1 rect, 1 line, maxRight 336.08 | 0 px |

The German rendered-metadata email at the same 320x900/200 %/wide-metric
conditions has 0 px overflow, `overflow-wrap: anywhere` on both h2s, one rule,
and `Fehlgeschlagene` breaks internally into 2 lines (2 distinct line tops,
maxRight 269.89, inside viewport) on all three engines. This matches the
archived 49 px Windows DejaVu-simulation note. The TDD-Red run must confirm the
same failure on all three engines and record measured per-engine overflow and
word-break evidence in `red-run.md`; no engine skip.

## Existing email test and size pins at baseline

- Default-email pin files for tasks 4.1: `test/email/email-limit-s15.test.ts`
  (S15 screenshot `1a9290eb…`, 4,945 B; eight-failure `b73186e4…`, 6,253 B),
  `test/email/email-errors-s16.test.ts` (screenshot `1a9290eb…`, fixture
  `74fb89bb…`, 6,274 B), `test/email/email-metadata.test.ts`
  (`SCREENSHOT_SHA256`, `FIXTURE_SHA256`, `EIGHT_FAILURES_SHA256`),
  `test/email/redact-paths-email.test.ts` (`EMAIL_DEFAULT_BYTES` 4,771 /
  `0273cddf…`, `EMAIL_ERRORS_DEFAULT_BYTES` 4,940 / `d6920f2b…`, screenshot
  `1a9290eb…`, fixture `74fb89bb…`), `test/cli/email-limit-cli-s15.test.ts`
  (`DEFAULT_EMAIL_SHA256` `d4a6c581…`, 6,268 B measured),
  `test/cli/email-errors-cli-s16.test.ts` and
  `test/cli/email-metadata-cli.test.ts` (`DEFAULT_EMAIL_SHA256` `74fb89bb…`,
  6,274 B). No pin, guard or cap is re-pinned in this prep; all are green at
  baseline.
- `test/e2e/email.spec.ts` **511 lines**, `test/e2e/email-metadata.spec.ts`
  **175 lines**, `test/e2e/helpers.ts` **521 lines** (hard 600),
  `test/report/display-uri-hardening-s9.test.ts` **2,069 lines** (allowlist
  `overLimit` `maxLines: 2069`; later pin updates must stay line-neutral),
  `test/tooling/build-parity.test.ts` **627 lines**; no allowlist edit.
- Existing sibling/email e2e specs and the new `test/e2e/email-wrap.spec.ts`
  (task 2.1) are not created in prep.

## Focused baseline test runs (at ef5634e, after fresh build)

- `npx vitest run test/tooling/build-parity.test.ts
  test/report/display-uri-hardening-s9.test.ts
  test/tooling/report-surfaces.test.ts test/render/render-characterization.test.ts
  test/cli/cli-equivalence.test.ts test/cli/capabilities.test.ts
  test/cli/cli-attachment-roots.test.ts test/tooling/package-pdf.test.ts` —
  **8 files passed, 455 passed | 1 skipped (456 tests)**, 7.57 s.
- `npx vitest run test/email test/cli/email-metadata-cli.test.ts
  test/cli/email-limit-cli-s15.test.ts test/cli/email-errors-cli-s16.test.ts
  test/cli/cli-email.test.ts test/ci/redact-paths-ci.test.ts
  test/summary/redact-paths-summary.test.ts` — **12 files passed, 141 passed |
  1 skipped (142 tests)**, 5.42 s.
- `npx vitest run test/docs` — **23 files passed, 157 passed**, 4.91 s.
- `npm run build`: PASS; generated assets and bundle sizes equal the measured
  baseline above.

## Prep validation and handoff checks

- `openspec validate email-default-wrap --strict`: exit 0, `Change
  'email-default-wrap' is valid`, zero warnings (after rebase).
- `openspec validate --specs`: exit 0, totals 10 passed / 0 failed; only
  pre-existing long-requirement (>500 characters) warnings in unchanged main
  specs remain.
- `npm run hygiene`: PASS — `hygiene: checked 1447 tracked files and 1138
  commits`, `ratchet: ok (406 files checked, 14 allowlisted, 60 over soft)`,
  `hygiene: ok`.
- `git diff --check`: clean.
- `npm run format:check`: PASS — all 457 files use the correct format.
- `git diff --exit-code -- src test scripts package.json package-lock.json`:
  exit 0 (empty) at spec handoff; `git diff --exit-code -- package.json
  package-lock.json THIRD-PARTY-NOTICES.md`: exit 0 (empty).
- At this prep snapshot, maintainer spec approval was recorded 2027-01-01 (card
  `spec-approval-011`, "Alle 6 Specs freigeben (Empfohlen)") in
  `pir-dxr-evidence.md`; tasks 1.1, 1.2 and 1.3 were ticked and tasks 2.1
  onward remained open. No issue was created; no production code, test,
  current-doc edit, push, tag, stage, archive or publish happened in this prep
  (later implementation and gate commits are recorded in `evidence.md`).
