# TDD-Red run — email-default-wrap (B-099)

Date: 2027-01-02. Branch `main`, starting HEAD `42b3c05` (prep commit
`docs(openspec): prep email-default-wrap approval, rebase and baseline
(B-099)`), clean tracked tree. No production code, script, package, lockfile,
existing test assertion or pin was changed; only the three new test files and
tasks 2.1–2.4 were added/edited for the Implementer. No commit was created.

Host: Windows 11 Pro `10.0.26300` x64, Node `v26.15.1`, npm `12.2.3`,
Vitest `5.1.2`, Playwright `1.66.1`, Chromium `161.0.8219.4`, Firefox
`162.0.1`, WebKit `27.2`.

## New test files

- `test/e2e/email-wrap.spec.ts` — 488 lines (soft 600 / hard 1000).
- `test/email/email-wrap.test.ts` — 670 lines (soft 800 / hard 1200).
- `test/docs/email-wrap-docs.test.ts` — 292 lines (soft 800 / hard 1200).
- Untouched sizes: `test/e2e/email.spec.ts` 511, `test/e2e/email-metadata.spec.ts`
  175, `test/e2e/helpers.ts` 521 (hard 600),
  `test/report/display-uri-hardening-s9.test.ts` 2,069 (allowlist ceiling,
  line-neutral), `test/tooling/build-parity.test.ts` 627. No allowlist edit.

## Focused new tests (RED)

### `npx vitest run test/email/email-wrap.test.ts`

Result: **1 file failed, 4 failed | 2 passed (6 tests)**. All failures are the
intended missing shared rule (no setup or type error).

- `emits exactly one shared h2 wrap rule for en/de, metadata states and run
  shapes` — `en failed metadata absent: rules: expected [] to have a length of
  1 but got 0` (pre-fix default/off/empty styles omit the rule).
- `keeps default, metadata-off and empty/omitted metadata byte-equal with the
  shared rule` — `screenshot en default: rules: expected [] to have a length of
  1 but got 0`.
- `changes metadata-free defaults only by the added 27-byte rule line` —
  `S15 screenshot default: rules: expected [] to have a length of 1 but got 0`.
- `keeps CLI --meta without --email-meta and empty --email-meta equal to
  default output` — `metadata-off --meta: rules: expected [] to have a length of
  1 but got 0`.
- Baseline guards passing pre-fix (recorded separately): rendered non-empty
  metadata-block invariants (English fixture 6,683 B `acfe714b…`, German
  screenshot 5,423 B `14b6d06f…`, English eight-failure 6,662 B `47e4be29…`,
  German eight-failure 6,800 B `a7482a6c…`) already have exactly one rule and
  match the measured SHA; failed/metadata heading markup and content guard
  already passes.

### `npx vitest run test/docs/email-wrap-docs.test.ts`

Result: **1 file failed, 5 failed | 0 passed (5 tests)**. All failures are the
intended missing docs updates; existing docs guards are untouched and pass (see
below).

- `resolves B-099 in BACKLOG ...` — `B-099 open row: expected '| B-099 | Email
  | P3 | Pre-existing G…' to be undefined`.
- `documents shared failed-heading wrap ... EMAIL.md and PRODUCT.md` —
  `EMAIL.md` still matches `/byte-identical to 0\.8\.0/i`.
- `updates AGENT-INTERFACE, LIMITATIONS, DESIGN and ARCHITECTURE ...` —
  `AGENT-INTERFACE.md` email section lacks shared failed-heading wrap wording.
- `adds an Unreleased B-099 entry ...` — `[Unreleased]` does not contain
  `B-099`.
- `keeps option byte-token guards satisfied and removes stale byte claims ...`
  — canonical docs still match `/byte-identical to 0\.8\.0|match 0\.8\.0/i`
  (`docs/EMAIL.md`).

## Browser spec RED (`npx playwright test test/e2e/email-wrap.spec.ts`)

Result: **6 failed, 3 passed (9 tests)** across Chromium, Firefox and WebKit,
no engine skipped. The German metadata-free default test fails pre-fix on all
three engines at the horizontal-overflow assertion; the failure message carries
the measured metrics below. No injected-style fallback was needed.

| Engine | Metadata-free overflow | Failed h2 `overflow-wrap` | `Fehlgeschlagene` word lines | Word maxRight | Heading right / card right |
| --- | ---: | --- | ---: | ---: | --- |
| Chromium `161.0.8219.4` | **49 px** (`scrollWidth` 369, `innerWidth` 320) | `normal` | 1 (one rect, no internal break) | 336.078125 | 336.078125 / 361.078125 |
| Firefox `162.0.1` | **49 px** (`scrollWidth` 369, `innerWidth` 320) | `normal` | 1 (one rect, no internal break) | 336.066650390625 | 336.066650390625 / 361.066650390625 |
| WebKit `27.2` | **49 px** (`scrollWidth` 369, `innerWidth` 320) | `normal` | 1 (one rect, no internal break) | 336.078125 | 336.078125 / 361.078125 |

- German metadata-off and empty-metadata test fails pre-fix on all three
  engines at `shared rule count: expected 1, received 0` (intended missing
  shared rule; the browser bound assertions follow the rule check).
- German/English rendered-metadata guard passes pre-fix on all three engines
  (conditional `metadataStyle` already emits one rule; 0 px overflow,
  `overflow-wrap:anywhere`, German word-internal break 2 lines, headings inside
  the card/viewport, no scripts/images/links/subresources/remote requests).
- Temporary outside-repo simulation (inserting the D1
  `h2{overflow-wrap:anywhere}` line into the generated German metadata-off
  email only; no repo file touched) measured the expected post-fix shape on all
  three engines: 0 px overflow, `overflow-wrap:anywhere`, 2 word lines,
  heading right 287 <= card right 312 <= viewport 320, confirming the browser
  assertions pass once the rule is moved to the shared base style.

## Existing suites at baseline (guards green)

`npx vitest run test/email/email-catalog.test.ts test/email/email-errors-s16.test.ts
test/email/email-limit-s15.test.ts test/email/email-metadata.test.ts
test/email/email.test.ts test/email/redact-paths-email.test.ts
test/cli/email-metadata-cli.test.ts test/cli/email-limit-cli-s15.test.ts
test/cli/email-errors-cli-s16.test.ts test/cli/cli-email.test.ts
test/docs/email-errors-docs-s16.test.ts test/docs/email-limit-docs-s15.test.ts
test/docs/email-metadata-docs.test.ts` — **13 files passed, 153 passed | 1
skipped (154 tests)**. No existing email/CLI/docs assertion was weakened,
skipped or deleted; existing default-email pins remain untouched for task 4.1.

## Corrected test defects (no production or assertion weakening)

- Initial shared style-tail assertions used `html.endsWith(...)` although the
  `<style>` block is in `<head>`; corrected to exact `toContain(STYLE_TAIL)`
  after confirming the literal tail matches the rendered metadata email style
  exactly (`...Canvas}}\nh2{overflow-wrap:anywhere}\n</style>`).
- The unit test `plainText` helper lacked the space-before-colon normalization
  used by existing email tests, rendering `Branch : main`; added
  `.replaceAll(/\s+:/g, ':')`.
- The e2e card selector `table[style*="max-width:600px"]` did not match across
  engines; replaced with a computed-style lookup of the table whose
  `maxWidth === '600px'`. Heading/card/viewport assertions were not weakened
  and pass pre-fix on the rendered-metadata guard.

## Hygiene and diff checks

- `npx oxfmt --check` — PASS, all 460 files use the correct format.
- `npx tsc --noEmit` — PASS (exit 0).
- `npm run hygiene` — PASS: `checked 1448 tracked files and 1139 commits`,
  `ratchet: ok (406 files checked, 14 allowlisted, 60 over soft)`.
- `git diff --exit-code -- src scripts package.json package-lock.json
  THIRD-PARTY-NOTICES.md` — exit 0 (no production/package/lockfile diff).
- Working-tree paths are limited to the three new test files,
  `openspec/changes/email-default-wrap/red-run.md` and task ticks 2.1–2.4 in
  `openspec/changes/email-default-wrap/tasks.md`; no pins, docs, sibling change
  folders, `openspec/specs/**` or generated artifacts changed.
