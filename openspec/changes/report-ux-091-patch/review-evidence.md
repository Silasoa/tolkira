# Review evidence — report-ux-091-patch (Slices A1–A3)

Change: `report-ux-091-patch` (issue #41), Slices A1–A3 client-only changes.
Base local HEAD before the review-fix pass: `fbc1606` (A1–A3 + byte re-pins).
RED commit for the review-fix pass: `1a058d4`.

## Round 1 findings received and resolved

| Reviewer | Finding | Status in fix pass |
| --- | --- | --- |
| CR | Major: `revealHash()` cleared active filters for a tab-hidden scenario row (Details/Trends tab active, `#report-view[hidden]`) and then returned without revealing it. | Fixed: `revealHash()` returns before the filter-hidden check when the target is inside a hidden `[role=tabpanel]`. Inactive-tab targets never clear filters or mutate the URL. Fresh load calls `showView('report')` before `revealHash()`, so load-time filter-hidden scenario reveal keeps its D1 behavior. E2E covers visible scenario, filter-hidden scenario/incident row and visible incident row while Details is active; asserts URL, controls and `replaceState` counters stay unchanged. |
| CR | Minor 1: stale WebKit incident re-scroll timer from an earlier `revealHash()` could scroll back after a newer hash navigation. | Fixed: module-level `scrollTimer` is cleared at the start of every `revealHash()` and assigned when scheduling the WebKit re-scroll. E2E rapid navigation (synthetic `hashchange` from incident row to another scenario) asserts the last target keeps its focus/scroll position and the incident panel is not scrolled back into view. |
| CR | Minor 2: incident-row selector duplicated in `report-client.ts` and `scripts/baseline-client.ts`. | Decision recorded (not silently discarded): the selector stays mirrored intentionally. Exporting it from `src/render/dom-contract.ts` would change the public `dom-contract.d.ts` declaration and the `declarationManifest` / declaration hashes for a tiny internal sharing win, so both client entries keep the identical lookup. |
| SCR | Major: missing skip-rule test for the incident `<div>` row when `#incident` is hidden or absent. | Added E2E coverage: manually hidden panel before `hashchange` (focus/scroll skipped, panel not force-shown, stays hidden) and panel removed at `DOMContentLoaded` before the deferred load reveal (target row not focused, no page error). |
| SCR | Minor tests: dark/320 px/200 % `?change=` hide/restore; shared-filter + `All` ordering; D1 reveal with rich attachments and closed feature ancestor; roving tabindex scroll and trends server-button guard. | Added: `baseline-filter.spec.ts` and `slowest.spec.ts` dark/320/200 % `?change=` tests; `slowest.spec.ts` Baseline `All` while query/status filter remains active; `ui-audit-s26.spec.ts` rich-attachment D1 reveal (data-URI screenshot + ANSI log, zero network requests) and closed hidden feature-group reveal; `keyboard.spec.ts` `scrollY === 0` assertions; `incident-filter-s24.test.ts` trends tab server-button no-`tabindex` guard with history. |
| SCR | Process evidence: tick tasks 5.1/5.2 and record static SHA, 3.3 loop-free evidence and client byte length. | Done in this commit and below; `tasks.md` 5.1 and 5.2 are checked. |
| STR | S1: duplicate `#incident` hidden-target E2E test (`keeps the incident panel hidden and unfocused...` vs the richer `keeps non-scenario hidden targets...`). | Removed the earlier duplicate after assertion-by-assertion verification that its assertions are a subset of the kept test (same URL `?hide=failed#incident`, hidden state, live count, focus checks, URL parts, no page errors). Kept the richer multi-case test. Not a weakening of RED coverage. |
| STR | S2: duplicate hash assertion in `ui-audit-s26.spec.ts`. | Removed the redundant `window.location.hash` assertion; kept `new URL(page.url()).hash`. |
| STR | S3: stale failure message/comments in `build-parity`, `slowest-s14`, `pdf-format-cli-s17`, `pdf-header-cli-s18`. | Updated wording to measured-baseline / non-static re-pinned wording; no test asserted those strings. |
| DAR | M1: stale headroom number in `DESIGN.md` and `docs/ARCHITECTURE.md`. | Updated to measured final size: 17,492 B, 8 B to the 17,500 B cap, 7 B strict margin below `< 17,500` B; SHA-256 `68d10a20…`. |
| DAR | M2: missing filter-hidden print caveat for slowest/incident panels. | Added to `docs/ARCHITECTURE.md` slowest sentence and `DESIGN.md` incident print/PDF sentence: filter-hidden (`?change=` or shared filter) panels stay hidden in print; unfiltered print keeps them expanded/visible. |
| DAR | M3: S26 `Current status` wording superseded. | Added clarity note to the `DESIGN.md` S26 bullet: `S26 baseline wording; UI-6 and BASELINE_SCRIPT items superseded in 0.9.1`. |

## Task 5.1 evidence

- Pre-change static baseline (recorded in `pir-dxr-evidence.md`): 52,738 B, SHA-256
  `e789a6a1fb0f6e74e49b0d363c2a6a689d993819a63c2dba5352f44e0c549361`.
- Post-change re-render after `npm run build`:
  `node dist/cli.js test/fixtures/legacy/minimal.json --static --out <tmp>`
  gives 52,738 B and SHA-256
  `e789a6a1fb0f6e74e49b0d363c2a6a689d993819a63c2dba5352f44e0c549361`,
  byte-identical to the pre-change baseline; no `<script` and no `0.9.0`
  version literal. `REPORT_CSS` SHA-256 `45e90718…` (46,074 B) and
  `renderIncident(..., staticMode=true)` pin stay unchanged.
- Measured client bundle: `CLIENT_SCRIPT.length` = **17,492 B**
  (8 B to the 17,500 B cap; 7 B strict margin below `< 17,500` B),
  SHA-256 `68d10a207e1b519218acc68fcdc3234e4049cabaa4ae333872d3982451c45604`.
  `BASELINE_SCRIPT.length` = **3,353 B** (unchanged; no baseline source
  change). `CLIENT_SCRIPT_SHA256` copies in
  `test/render-baseline-filter.test.ts`, `test/slowest-s14.test.ts` and
  `test/render-incident-html.test.ts` are equal to the new hash.
- Baseline/client budget decision unchanged; no cap raised.

## Task 3.3 loop-free evidence (Slice A2, recorded for 5.1/5.2)

Programmatic stress of the baseline `<select>` handler while shared filters
were active: 100 rounds × 4 values = 400 select `change` events + 400 select
`input` events + 400 search `input` events (1,200 events) completed in
**154.5 ms**; `history.length` stayed **2/2** (unchanged); **0**
console/page errors.

## Task 5.2 byte re-pin evidence

- `CLIENT_SCRIPT` SHA-256 `68d10a20…` (17,492 B); all three hash copies
  re-pinned.
- Non-static report hashes re-pinned: `test/render-characterization.test.ts`
  (9 fixture hashes + two-run Trends hash), `test/chunk-fixtures.ts` (7
  non-static rows; 3 static rows unchanged), `test/slowest-s14.test.ts`
  (`PLAIN_REPORT_SHA256` + client SHA), `test/slowest-cli-s14.test.ts`,
  `test/logo-bounded-read-s7.test.ts`, `test/s28-ci-url-parity.test.ts`,
  `test/pdf-format-cli-s17.test.ts`, `test/pdf-header-cli-s18.test.ts`,
  `test/render-golden/` (only CSP meta hash, inline client script and
  report-size footer lines changed; static markup/attributes unchanged).
- Build parity: rebuilt dist bundles measured `dist/cli.js` 495,819 B
  (ceiling 505,735 B) and `dist/index.js` 422,006 B (ceiling 430,446 B);
  compat unchanged (18,696/300 B under 19,069/306 B). `parity.json` baseline
  updated via `npm run parity:update` with the `2b57000`/`0.9.0` tokens;
  `EXPECTED_REPORT_SHA256` and `expectedPreChangeBytes` in
  `test/build-parity.test.ts` updated; `test/display-uri-hardening-s9.test.ts`
  report prefix `/^b4418979/` and ceilings updated. Report characterization
  SHA-256 `b4418979791fc19d392a0ee82e025f9e0d73b98dbf8adf8a89d1bf0b9cc204ad`.
- Declaration manifest hashes unchanged (no public declaration touched).

## Gate evidence (this fix pass)

- `npm run check`: exit 0 — typecheck, lint, knip, format check, build,
  197 test files passed, 4192 passed / 64 skipped / 0 failed; coverage
  statements 96.5 %, branches 92 %, functions 97.34 %, lines 97.54 %.
- `npm run test:e2e`: exit 0 — 847 passed, 20 skipped, 0 failed across
  Chromium, Firefox and WebKit (4.3 m). Duplicate STR S1 test removed (-1 per
  browser); 9 review-branch E2E tests added (+3 per browser).
- `npm run hygiene`: PASS (run before local GREEN commit).
- Nothing pushed; local commit only.

## Round 2 re-review slots (coordinator)

| Reviewer | Round 2 verdict / notes |
| --- | --- |
| CR | PASS on `dc1fd21`: 2 Major/Minor functional findings verified closed; Chromium 52 passed; selector mirror recorded decision accepted. |
| SCR | Round 2 partial FAIL on `dc1fd21` (2 vacuous tests sharpened in `e2f9479`); final spot re-check on `e2f9479` **PASS** on 2026-12-24 (live runs on all 3 engines: keyboard three-tabs 3/3, hidden/absent incident 3/3). |
| DAR | Round 1 **PASS** (minor doc notes M1–M3 applied in `dc1fd21`; full local `npm run check` and `test:e2e` green afterwards) — closed. |
| STR | Round 1 **PASS** (minor notes S1–S3 applied in `dc1fd21`; full local `npm run check` and `test:e2e` green afterwards) — closed. |
| UXR / SEC / PCA / CMP | Round 1 **PASS** (no findings; client changes afterwards confined to `dc1fd21` CR/SCR review fixes verified by CR PASS and full re-run `npm run check` (4,192 passed / 64 skipped) and `npm run test:e2e` (847 passed / 20 skipped, 0 failed across Chromium, Firefox, WebKit), static HTML SHA `e789a6a1…` unchanged and byte-identical) — closed. |

## Round-2 verification

- CR round-2: PASS on `dc1fd21`. Two Major/Minor functional findings verified
  closed, Chromium 52 passed, selector mirror recorded decision accepted.
- SCR round-2: partial FAIL on `dc1fd21` for two vacuous assertions:
  - `test/e2e/keyboard.spec.ts`: the scroll-reset check scrolled
    `#trends-view` at a 720 px viewport, but the panel content height was also
    654 px, so `window.scrollY` stayed 0 before the key press and the reset
    assertion proved nothing. Sharpened: 400 px viewport; every tab switch now
    asserts a real `scrollY > 0` precondition first, then existing
    focus/selection/tabindex/visibility assertions plus `scrollY === 0` after
    the switch.
  - `test/e2e/ui-audit-s26.spec.ts`: removing `#incident` on
    `DOMContentLoaded` ran after the inline client script had already captured
    a truthy `incidentPanel`, so the null branch was never exercised.
    Sharpened: the incident `<section>` is stripped from a temporary report
    copy before page load (CSP blocks an injected inline script), making
    `incidentPanel` genuinely `null`; init-script `focus`/`scrollIntoView`
    spies prove no focus or JS scroll targets the scenario row, with no page
    errors and unchanged hash/filter parameters.
- SCR round-2 final verdict on `e2f9479` (2026-12-24): **PASS** — both tests verified non-vacuous on Chromium, Firefox and WebKit (3/3 keyboard scroll-reset, 3/3 hidden/absent incident skip-rule). All Slice A1–A3 review axes closed with PASS.

## Slice B review verdicts (tasks 6.1-6.3, 2026-12-24)

Scope: Red commit `f4e825c` and Green commit `54c44dd` (`report.slowestNote`
German ICU plural `one`/`other`; English `Top {count} by scenario duration.`
unchanged). All gates and reviews run on `54c44dd`.

- Local gates on `54c44dd` (coordinator-verified implementer runs):
  `npm run i18n:check` 24/24 PASS; `npm run check` exit 0 (197 files,
  4,194 passed / 64 skipped / 0 failed); `npm run test:e2e` exit 0
  (850 passed / 20 skipped / 0 failed across Chromium, Firefox, WebKit);
  `npm run package:check` PASS (97 tarball entries, 0 `.map`, publint/attw OK);
  `npm run hygiene` PASS.
- Byte parity after catalog change: `catalogs.ts` diff touches only the
  `de.report.slowestNote` line; `src/render/client-bundle.ts` and
  `src/render/report-client.ts` unchanged (`CLIENT_SCRIPT` 17,492 B unchanged,
  `src/render/` diff empty). `dist/cli.js` 495,890 B (ceiling 505,807 B) and
  `dist/index.js` 422,077 B (ceiling 430,518 B), each +71 B from catalog growth;
  `report.sha256` (`b4418979...`), declaration manifest, public declaration
  hashes, 97/81/74 counts all unchanged. Red tests (`test/slowest-s14.test.ts`,
  `test/slowest-docs-s14.test.ts`) byte-identical between `f4e825c` and HEAD.
- Blind reviews (independent subagents):
  - SCR: PASS (exact ICU template in `de.json` and generated `catalogs.ts`,
    count = shown rows, scenario wording/plural categories correct, docs and
    backlog resolution match behavior, Red tests unmodified, new e2e test
    passed on all 3 browser engines in reviewer run).
  - ILA: PASS (`Intl.PluralRules('de')` active categories `one`/`other`,
    placeholder parity `count` verified, server `#` hash formatting verified,
    German singular and 2+ plural render correctly; `i18n:check` 24/24).
  - CR: PASS (build/parity sizes match pins, `publicDeclarationHashes` and
    tarball entry counts unchanged, `DESIGN.md` sizes updated).
  - DAR: PASS (`docs/I18N.md` and `docs/BACKLOG.md` accurate, stale
    follow-up note removed, English description accurate).
  - STR: PASS (boundary tests non-redundant, no `waitForTimeout`, temp report
    cleanup in `afterAll` verified, format check clean).
  Non-blocking reviewer wording note: illustrative `Die 2/3 langsamsten` in
  `docs/I18N.md` and `docs/BACKLOG.md` is clear alongside the full ICU template.
- Verdict summary: all Slice B reviews PASS on `54c44dd`. Slice B closed.

## Slice C review verdicts (tasks 7.1-7.6, 2026-12-24)

Scope: commits `90aa185` (Red), `03a448b` (Green), `ea2cffb` (guidance pin),
`d7218e9` (host/SBOM validation) plus fixer commit(s) closing the
non-blocking review follow-ups.

- Local gates on `03a448b` (plus targeted gates after fixer):
  `npm run check` exit 0 (197 files, 4,201 passed / 64 skipped);
  `npm run test:e2e` on Playwright 1.66.1: 850 passed / 20 skipped /
  0 failed across Chromium/Firefox/WebKit; `package:check` 97 entries /
  0 `.map` / publint/attw green; `npm run hygiene` PASS.
- Slice C 7.5 host & SBOM summary: PetClinic `500158f` summary
  (`44,086 B`, sha `8088f8b4...`) and HTML (`285,937 B`, sha
  `1e9a178c...`) byte-identical parent (`90aa185`) vs Slice C; PDF
  `playwright-core@1.66.1` 138,157 B `%PDF-1.4` PASS + missing-peer
  exit 1 exact guidance PASS; baseline/filter report byte-identical and
  Playwright 1.66.1 Chromium filter interaction PASS; SBOM `--omit=dev`
  16 components with `fast-xml-parser@5.12.2` and transitive
  `1.3.4/2.0.4/0.3.1`, 0 dev components; Docker daemon stopped/Maven
  absent disclosed (pinned Surefire corpus reused), full 5-row packed
  matrix deferred to release gate.
- Review verdicts from independent blind reviewers:
  - SCR: PASS (all delta scenarios covered, `4.11.1` absent from active
    tests/scripts, WebKit timeout scoped, SBOM/externals verified, Red
    tests unmodified in GREEN).
  - STR: PASS (Red->Green only `parity-metadata` changed, 2-line guidance
    tightening pure addition; WebKit comment-strip hardening applied by
    fixer in this pass).
  - CR: PASS (8-package lock diff exact, dedup `fast-check@5.0.1` +
    `pure-rand@8.4.2` unchanged, WebKit guard scoped,
    `playwright.config.ts` untouched; Dependabot `directory`/limits/
    schedule pins added by fixer in this pass).
  - SEC: PASS (all 8 lock `integrity`/`resolved` live-verified vs
    `npm view`, no install scripts, `npm audit` 0 vulnerabilities,
    `npm audit signatures` 180 verified signatures & 87 attestations,
    0 open Dependabot alerts, externals not bundled, `ci.yml` diff 1 grep
    line only).
  - DAR: PASS (public install guidance consistent
    `playwright-core@^1.66.0` with peer range `^1.65.0 || ^1.66.0`
    documented in `docs/PDF.md`, no contradicting Dependabot prose outside
    historical 0.9.0 changelog, Open-work table has no stale pin rows,
    BACKLOG resolution and DROP-IN reuse disclosure clear).
  - UXR: PASS (CLI missing-engine guidance coherent with `PDF.md`
    headless-shell flow, 68 + 97 tests green).
- Documented non-blocking decisions (recorded so no review note is
  silently discarded per AGENTS.md):
  - `fast-check@5.0.1` lockfile `engines.node >=22.12.0` vs root
    `engines.node >=22`: dev-only dependency (not installed by Tolkira
    users); Tolkira contributor floor is already Node `>=22.18`
    (`CONTRIBUTING.md` and `tooling-config` tests pin Node 22.18+ and CI
    runs Node 22 current minor), so Node 22.18+ dev environment already
    satisfies `>=22.12.0`. Root runtime `engines` stays unchanged.
  - `docs/AGENT-SNIPPET.md:114-115` `playwright-core@^1.66.0` and
    missing-browser-shell guidance sharing `src/pdf.ts`
    `INSTALL_GUIDANCE`: wording intentionally kept identical to the
    approved spec (`pdf-export` install guidance
    `playwright-core@^1.66.0`) and `package-pdf`/docs pins, with supported
    peer range `^1.65.0 || ^1.66.0` explicitly documented in
    `docs/PDF.md`.
  - Untouched mock/producer `1.65.1` and `1.65.0` literals
    (`test/visual-gallery-s27.test.ts`, `test/bench-compare.test.ts`,
    `test/fixtures/playwright/*.json`, `test/attachments.ts` and
    `ci.yml:125` synthetic peer stub) intentionally kept per task 7.1/7.2
    (mock host metadata and producer samples, not installed-version pins
    -- recorded here as task 7.1 commit-note record).
- Coordinator note: PR #40 closure happens AFTER this green block is
  pushed to `origin/main` (per tasks Workflow follow-up).

## Slice D (8.5) release-candidate review round 1

Scope: full 0.9.1 release-candidate diff through `d6f83d3` (change
`report-ux-091-patch`, issue #41). Independent blind reviewer verdicts:

- SCR: PASS.
- CR: PASS.
- STR: PASS.
- PCA: PASS.
- UXR: PASS (208 browser checks across Chromium, Firefox and WebKit).
- ILA: PASS (German singular slowest note exact, 231 catalog keys).
- CMP: PASS (summary JSON 8,041 B sha `d531c406...` byte-identical to 0.9.0;
  static report 52,738 B sha `e789a6a1...` byte-identical).
- MKT: advisory positive (3 bullets/summary).
- SEC: PASS for code, supply chain, CSP and signatures; 12 new golden-fixture
  CodeQL quality warnings on `main` pending maintainer disposition (separate
  from the 10 pre-existing documented Scorecard open alerts).
- DAR: initial FAIL with 4 doc wording findings: stale `AGENT-INTERFACE.md`
  `?change=`/slowest/incident claims; missing inactive-tabpanel guard exception
  in `DESIGN.md`/`docs/LIMITATIONS.md` D1 deep-link clearing plus unfiltered
  slowest print wording; shipped 0.9.1 items not marked resolved in
  `docs/BACKLOG.md`; and two `docs/CHANGELOG.md` precision nits (default report
  HTML byte claim and Dependabot dev grouping). All 4 fixed in the doc fixer
  commit following round 1; DAR spot re-check pending and SEC CodeQL
  disposition pending. Task 8.5 stays open until both close.

## Slice D (8.5) final verdict summary

- Round-1 DAR fixer commit: `d4c5b31` (docs/AGENT-INTERFACE.md, DESIGN.md,
  docs/LIMITATIONS.md, docs/BACKLOG.md, docs/CHANGELOG.md aligned with shipped
  code; zero `src/`, `scripts/`, `test/` or `.github/` changes).
- DAR spot re-check on `d4c5b31`: **PASS** (`docs/AGENT-INTERFACE.md` Capabilities
  and Run manifest JSON blocks untouched; doc-pin Vitest 10/10 passed; local
  tarball measurement `418,338 B` verified via `npm pack --dry-run --json`, 97
  entries, +0.42 % over 416,596 B).
- Full local gate on `d4c5b31` (docs-only change on top of full gate green
  `1491282`/`d6f83d3`): `npm run check` exit 0 (197 files, 4,201 passed / 64
  skipped), `npm run package:check` PASS (97 entries, 0 `.map`, publint/attw
  green), `npm run release:housekeeping` PASS (`418338` bytes, `ok`), OpenSpec
  strict validation 0 warnings, `npm run hygiene` PASS.
- **All 8.5 review axes closed PASS:**
  SCR PASS, CR PASS, DAR PASS (round 2), STR PASS, UXR PASS, ILA PASS,
  SEC code/supply-chain/CSP/signature PASS, PCA PASS, CMP PASS, and MKT
  advisory positive. The only remaining GitHub-side security-posture step is
  the maintainer-approved disposition of the 12 golden-fixture CodeQL quality
  alerts (#103-#114 on `refs/heads/main` at push time; separate from the 10
  documented expected Scorecard open alerts in `SECURITY.md`).

## Release completion and live verification (2026-12-25)

- **Approval and immutable tag:** explicit maintainer 0.9.1 release approval
  on 2026-12-25 via lead.digest card `release-approval-091` ("0.9.1 jetzt
  veröffentlichen"); annotated tag `v0.9.1` (tag object
  `363339cb70879d3ea441e950e45fcad5d97ad2a2`) stays immutable on commit
  `1a6cf42b43571177410eca768452011ec0060b1f`.
- **Pre-tag CI on `1a6cf42`:** run `51682462681` attempt 2 all 9 jobs
  `success` (including executed green `e2e-macos`); CodeQL `success` with 0
  open CodeQL alerts (golden-fixture #103-#114 dismissed as `used in tests`
  with comment after maintainer approval on card `codeql-golden-091`; 10
  expected open Scorecard alerts documented in `SECURITY.md`; 0
  secret-scanning and 0 open Dependabot alerts). Pre-tag 5-row packed host
  matrix on `68ba4bd`: summary JSON, CI/index Markdown and static HTML
  byte-identical in all 9 cases; default HTML identical after normalizing
  client script/CSP hash/size footer (Docker/Maven not re-run, disclosed).
- **Release workflow run `51687681017`** (`release.yml` on tag push): attempt
  1 `gate-macos` capacity-cancelled (steps=0); attempt 2 `gate-linux`,
  `gate-macos`, `package` (185 signatures verified, publint clean, 97
  entries), `attest` and `publish` all `success`. `npm stage publish
  --provenance --access public` staged `tolkira@0.9.1` (stage ID
  `0246291e-5b39-4a7d-bba3-55c11aef4604`, Sigstore npm log index
  `4580456696`, `latest`); maintainer approved with 2FA (`npm-2fa-091`).
- **Live verification (PASS):** npm registry `0.9.1` (`latest`, `dist.shasum`
  `065af1d5c9e62e3d1606a8e11821fb9166b30d0d`); registry tarball **418,347 B**,
  SHA-256 `122f01960d28a924bc11a1a6a1d5101414e315c24c0abae5b1f75fae33983e5c`,
  byte-identical to the CI tarball, 97 files, 0 `.map`. CI SBOM 15,018 B,
  SHA-256 `679efdd7e493973ea7c9cfd70cb3b2017a6f49e7a7cbd737cd425b77b63f34ca`
  (16 production, 0 dev components). GitHub Release `v0.9.1` (ID `496753247`,
  `https://github.com/Silasoa/tolkira/releases/tag/v0.9.1`) was created as a
  draft with all 5 assets SHA-verified before publish; read-back confirmed
  `isDraft: false`, `isPrerelease: false`, `isImmutable: true`, latest, and
  target commit `1a6cf42`. Online and offline `gh attestation verify` PASS
  for both tarball and SBOM on freshly downloaded published assets (1
  attestation per asset per mode). Tracking issue #41 was closed on
  2026-12-25 after this evidence commit.
