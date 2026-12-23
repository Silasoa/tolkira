# S26 implementer evidence

Date: 2026-12-23
Scope: task 27.2 of `ci-gate-agent-model` (meta-issue #38), S26 UI audit
bug-fix pass. Commits (full SHAs): Red
`8ed609bf4cfb3075ed28c3923441b03388721f12` (`8ed609b`), implementation
`3caf08c07248ee0f65ca5ec65972d4da7ef5d955` (`3caf08c`), review fixer
`f1a39f46b60aa74a32baee61ee9ad16d24c48514` (`f1a39f4`), docs/spec/comment fixer
`31f10acdb12cb5a7c5da0d1fa92cb414a7b81fa6` (`31f10ac`). No release, tag, stage,
publish or archive was performed.

Status: S26/S27 contract PIR + DXR re-review PASS on 2026-12-22 (contract
`5fa3fbd`, fixer `8ca46ff`; PIR and DXR re-review PASS on `8ca46ff`). Final
implementation reviews PASS: SCR, CR, SEC, UXR and PCA initial PASS with
residuals fixed; ILA, STR and DAR round-1 FAIL blockers fixed by `f1a39f4`;
ILA, STR and DAR re-review PASS on `f1a39f4`; DAR re-review PASS after
`31f10ac`; CR re-review PASS. Task 27.2 is complete; CI evidence and residuals
are recorded below. The follow-up post-S26 CI overflow fix (2026-12-23, issue
#38) is recorded in its own section below and supersedes the current CSS,
bundle-size and pin values; the S26 review-scope statements remain historical
for commits through `31f10ac`.

## Post-S26 CI fix (2026-12-23, issue #38)

The main-branch CI red on Linux Chromium (`test/e2e/slowest.spec.ts:235`,
German slowest panel at 320 px + 200% text; `ol.triageList` scrollWidth -
clientWidth = 15, expected <= 1) was root-caused as follows: at 320 px, Linux
15 px scrollbar gutter, 32 px root font, `.shell` 1rem padding (64 px) and
`.triage` 1.25rem padding + 1 px borders (82 px) leave 159 px for
`.triageList`. The status word `Fehlgeschlagen` (22 px at 0.6875rem * 2) is
about 174 px wide in Linux DejaVu Sans; `.triageCounts` had no `overflow-wrap`
(or break opportunity), so the word overflowed the list by 15 px. Windows
Segoe UI measured ~157 px, which is why the local Windows gate passed; forcing
wider status glyph spacing reproduced list overflow (17 px) and the fix
removed it, including with long unbroken label/feature/source/status text.

The fix is CSS-only and minimal: `.triageCounts` in `src/render/report.css`
now has `overflow-wrap: anywhere` (regenerated into `src/render/styles.ts` by
`npm run assets`). Existing `.triageFeature` (labels + `.triageMore` feature),
`.triageScenarios a`, `.triageReason` and `.scenarioSource` rules already
wrapped anywhere, and `.triageItem` already had `min-width: 0`; the status
span inherits wrapping from `.triageCounts`/its row container. No server
markup, client script, catalog, `BASELINE_CSS`/`BASELINE_SCRIPT` or compat
files changed. A unit CSS assertion was added to `test/slowest-s14.test.ts`;
no test was weakened, deleted or skipped.

Measured assets after the fix (`npm run build`):

| Artifact | Post-fix | Cap/ceiling | Headroom | Delta from S26 final |
| --- | ---: | ---: | ---: | ---: |
| `CLIENT_SCRIPT` | 16,999 B | 17,500 B | 501 B | unchanged (`a93999cb…`) |
| `dist/cli.js` | 492,634 B | 493,000 B | 366 B | +23 B |
| `dist/index.js` | 418,821 B | 419,000 B | 179 B | +23 B |
| compat ESM/CJS | 18,696/300 B | 18,715/306 B | 19/6 B | unchanged |
| `REPORT_CSS` | 45,979 B | n/a | n/a | +23 B from 45,956 B |
| `BASELINE_CSS` / `BASELINE_SCRIPT` | 1,350 / 3,133 B | 6,000 / 6,000 B | n/a | unchanged |

No ceiling changed. Updated hashes/pins:

- `REPORT_CSS` SHA-256 `b60c10f80108452d4cb82be5a4435824353cc5ac0ea4d7e6da73923eb2b446e5`
  (`CLIENT_SCRIPT` `a93999cb…` and `BASELINE_CSS`/`BASELINE_SCRIPT` hashes
  unchanged).
- Parity declaration manifest `aa9bcc03…` and public declaration hashes
  unchanged; parity report (legacy happy Characterization) SHA-256
  `085d73cd9ad384bcbd0d580af205584fcb41c5fec5e4e3d26fbf194932d1139d`
  (also `display-uri-hardening-s9` prefix `085d73cd`).
- Characterization 9 fixture hashes: `d6eee6ba…`, `776c076d…`, `1a0fdc48…`,
  `310be963…`, `085d73cd…`, `623ed6a6…`, `030eb4c4…`, `6f0f5527…`,
  `d413fef8…`; trends `074f8515…`.
- Chunk matrix 10 hashes (static and non-static): `69ab48cf…`, `66e1a7dc…`,
  `1cfe5e64…`, `dee4d965…`, `bf40f463…`, `7326a9f0…`, `c888d2d4…`,
  `c30ee403…`, `94c63199…`, `d918ddba…`.
- Goldens `test/fixtures/render-golden/minimal.html` and
  `attachments-presentation.html` re-pinned; slowest plain report
  (`slowest-s14`/`slowest-cli-s14`) `2c89b285…`; logo `a33d284b…`;
  third-party static `e86cee2d…`; PDF default S17 `7796c5f7…`, S18
  `6886905f…`; `test/fixtures/build/parity.json` regenerated with
  `scripts/update-build-parity.mjs`.

Verification (post-fix):

- `npm run check`: i18n check, assets, typecheck, lint, knip, format check and
  build passed. Coverage tests outside the untouched pre-existing red S27
  suite: **189/189 files, 3,981 passed, 63 skipped (4,044 tests)**, coverage
  96.5% statements / 91.77% branches / 97.34% functions / 97.56% lines. The
  only failure in the full `npm run check` invocation is the untouched S27
  contract suite (`test/visual-gallery-s27.test.ts`: 21 tests, 19 failed / 2
  passed because `scripts/visual-gallery.mjs` does not exist; pre-existing red
  on HEAD `9a1630a`, S27 files not touched).
- `npm run test:e2e`: **741 tests, 721 passed, 20 skipped, 0 failed** across
  Chromium, Firefox and WebKit; `slowest.spec.ts` 30/30 (10 per engine)
  including the previously failing line 235 test.
- `npm run package:check`: packed tarball 100 entries; publint/attw/package
  smoke green.
- `npm run hygiene`: ok; `openspec validate ci-gate-agent-model --strict`:
  valid; `npm audit --audit-level=high`: 0 vulnerabilities.

Host rows: regenerated 70 host content outputs from the existing
`%TEMP%\tolkira-0.8.0-host-row1` through `row5` inputs with the post-fix built
`dist/cli.js` and compat shim into `%TEMP%\tolkira-s26-ci-fix-hosts` (outputs
not committed) and compared them with the verified S26 review-fix outputs in
`%TEMP%\tolkira-s26-fixer-hosts`: 39 outputs byte-identical (all summaries, CI
Markdown, row 1 shim sidecar and baseline JSON) and 31 HTML reports differed
by exactly +23 B each (only the shared `REPORT_CSS` addition and updated
embedded report-size digits; 0 unexpected diffs). Baseline HTML sizes grew by
23 B: row 1 105,447 B, row 2 86,659 B, row 3 297,607 B, row 4 300,054 B,
row 5 109,579 B; row 1 `--slowest 3` 100,859 -> 100,882 B. Host suites, Maven
and Docker were not re-invoked; built CLI used, not a packed tarball (full
packed matrix remains S20); Chromium host browser smoke was not re-run for the
new outputs (fixture e2e covers all three engines; the S26 smoke results
below are historical for the pre-fix CSS).

## Implemented behavior

- **UI-2 query normalization.** `src/render/search.ts` exports the single
  `normalizeQuery` rule (`trim`, preserving internal whitespace; whitespace-only
  becomes empty) and uses it in `parseUrlState`/`serializeUrlState`. The client
  uses the normalized query for state, matching, tag-expression evaluation,
  highlighting, URL state, live count, empty state, note and
  triage/sources/slowest visibility. Whitespace-only input behaves like empty
  (all rows/features visible, no `query` URL, note/highlight cleared, full live
  count after `apply()`); fresh-load `?query=%20%20`/`?query=+` stays like an
  unfiltered load (live region empty until the next input/filter event) while
  removing the URL query. Input state stores the normalized value without
  rewriting the in-progress field; URL restore writes the normalized value.
  Trimmed text/tag expressions match/serialize/highlight consistently.
- **UI-3 real detail rows only for open/cap.** All `[data-scenario]` rows
  (including the non-DETAILS incident `div.scenario`) drive visibility and live
  counts; real `details[data-scenario]` rows alone drive `rowsToOpen`,
  `searchOpened`, `hiddenOpen`, the 20-row cap, `open` assignment and note
  counts. `rowsToOpen` accepts detail-only input and an optional `detail` flag
  (missing = detail, `detail: false` skipped) and returns nothing for
  non-positive caps. The incident row never receives an `open` expando.
- **UI-4 DOM-derived search note.** `#tolkira-search-note` uses visible
  open/closed real detail counts and visible scenario rows (including the
  incident row); it shows `client.searchNote` only while a normalized query is
  active and a visible closed detail remains, and is hidden/cleared when the
  query is empty or no closed detail remains. It recomputes after apply,
  Expand/Collapse all, filter changes, manual summary clicks (click plus a
  zero-delay tick) and after `revealHash()` opens/focuses a target beyond the
  cap (so `?query=@a#scenario-1-25` updates from 20 to 21 open details and shows
  `21 of 25 matches expanded...`, hiding when no closed detail remains).
  Programmatic toggles from apply no longer recompute/resurrect the note under
  the baseline change filter. Expand all while a query is active records newly
  opened rows in `searchOpened` so filter hide/restore returns to the capped 20;
  baseline synthetic empty-query input keeps its feature-open state.
- **ILA search-note plural and description (review round 1).** The existing
  `client.searchNote` key (no new key; 21 `client.*` keys stay) now pluralizes
  `{visible}` in ICU:
  English `{expanded} of {visible, plural, one {# match} other {# matches}} expanded. Use Expand all scenarios to open the rest.`
  and German `{expanded} von {visible, plural, one {# Treffer} other {# Treffern}} erweitert. Alle Szenarien ausklappen, um die übrigen zu öffnen.`,
  with the English description updated to say it is shown while a query is
  active and a visible detail row is closed. `npm run assets` regenerates
  `src/i18n/catalogs.ts`; a German single-match + collapse e2e asserts
  `0 von 1 Treffer erweitert. Alle Szenarien ausklappen, um die übrigen zu öffnen.`
- **UI-5 deferred deep-link focus.** Initial `revealHash()` defers through
  `window.addEventListener('load', revealHash)` while
  `document.readyState !== 'complete'` and runs immediately when `complete`.
  `hashchange`, in-page links, same-hash incident clicks and S25 expansion stay
  synchronous. Fresh-load `#scenario-*` targets open, scroll and keep focus on
  the target summary in Chromium, Firefox and WebKit; `#incident` focus/expand
  is preserved; targets hidden by restored URL/baseline state stay hidden,
  closed and unfocused (no auto-unhide; UI-6 deferred).
- **UI-7 canonical URL cleanup.** `restoreUrlState` parses/normalizes, applies
  shared state and calls `syncUrl` (now also after whitespace-only/empty URL
  states) to remove recognized lowercase `query`/`hide`/`tag` values with empty
  effective state and collapse duplicates; invalid `hide`/`tag`, empty or
  whitespace-only `query` and valid canonical state are handled while
  case-variant `HIDE`/`TAG`/`QUERY`, unrelated parameters (`utm`) and the hash
  stay untouched. `?change=` cleanup remains in `BASELINE_SCRIPT`;
  `replaceState` failures stay non-fatal (optional call inside the existing
  try/catch).
- **Slowest panel filter consistency.** `apply()` locates the S14 panel via the
  existing `#slowest-heading` ancestor `<section>` and hides the whole panel
  with the same shared-filter condition as triage/sources; clearing restores
  it. `?change=` alone leaves it visible, combined with an active shared filter
  it hides, static/no-JS/unfiltered print stays visible; `BASELINE_SCRIPT` is
  unchanged and independent baseline awareness remains excluded.
- **Scope kept (S26 commits through `31f10ac`; superseded for CSS bytes by
  the post-S26 CI fix above).** No server markup, CSS (`REPORT_CSS` 45,956 B
  at `31f10ac`; 45,979 B after the post-S26 CI fix),
  `BASELINE_SCRIPT` (3,133 B) or new script file changes. The catalog key set
  stays at 21 `client.*` keys (only the existing `client.searchNote` plural
  copy/description changed; catalogs regenerated). Removing the now-unused
  exported `SEARCH_OPEN_CAP` (internal constant kept) was needed for knip; no
  public `dist/index` API or `publicDeclarationHashes` changed. The suppression
  guard now recognizes inline comment directives anywhere on a line (including
  the ternary-adjacent directive at `report-client.ts:208`) and validates rule
  plus reason; the `report-client.ts` `typescript/no-unsafe-type-assertion` pin
  count is 7 (6 -> 7). The S26 implementation added one
  `eslint/no-loop-func` and two `typescript/no-unsafe-type-assertion`
  suppressions (not one unsafe assertion; corrected here), all with reasons.

## Corrected Red test arithmetic

The TDD-Red S26 tests expected `1 of 4 scenarios visible` for query `alpha` on
the tag fixture, but `data-search` includes the feature name (`Alpha feature`),
so the trimmed query matches both `alpha one` and `gamma three` (existing
product behavior). The two expectations were corrected to `2 of 4 scenarios
visible` (`test/e2e/ui-audit-s26.spec.ts`, whose check now also asserts
`gamma three` is visible; `test/e2e/slowest.spec.ts`). No Red test was deleted,
skipped or weakened.

## Budget, sizes, hashes and pins

S26 final measured sizes at `31f10ac`, before the post-S26 CI fix (the
post-S26 CI fix table above gives current values: `REPORT_CSS` 45,979 B,
`dist/cli.js` 492,634 B, `dist/index.js` 418,821 B; the client cap was raised
stepwise from 17,000 B to 17,500 B for the review fix under the recorded
2026-12-22 user-autonomy budget decision and fresh public-safe market
comparison, while bundle and compat ceilings stayed unchanged):

| Artifact | Final | Cap/ceiling | Headroom | Pre-S26 baseline (post-S19) | Delta |
| --- | ---: | ---: | ---: | ---: | ---: |
| `CLIENT_SCRIPT` | 16,999 B | 17,500 B | 501 B | 16,604 B (17,000 cap, 396 B) | +395 B over S25; +4 B over S26 implementation 16,995 B |
| `dist/cli.js` | 492,611 B | 493,000 B | 389 B | 492,132 B (868 B) | +479 B |
| `dist/index.js` | 418,798 B | 419,000 B | 202 B | 418,319 B (681 B) | +479 B |
| compat ESM/CJS | 18,696/300 B | 18,715/306 B | 19/6 B | 18,696/300 B | unchanged |

The post-S18 491,892/418,079 B bundle sizes are historical. An intermediate S26
candidate measured 17,013 B before reuse/compaction; the implementation landed
at 16,995 B (5 B headroom under the fixed 17,000 B cap). The review fix added
4 B (`16,999 B`, leaving 1 B under 17,000 B), so the cap was raised stepwise to
17,500 B (501 B headroom) under the recorded 2026-12-22 user-autonomy budget
decision and fresh 2026-12-22 public-safe market comparison (no equal/superset
peer; qualified smallest feature-rich single-file offline report on the tested
shared fixtures; bundle ceilings are an engineering budget). `scripts/build-search.mjs`
sets `MAX_BYTES = 17_500`; the deliberate `< 17_500` pins in
`test/client-bundle.test.ts`, `test/incident-collapse-s25.test.ts`,
`test/render-baseline-filter.test.ts` and `test/render-print.test.ts`, the
specs, DESIGN/ARCHITECTURE/BACKLOG, design/tasks/proposal, parity script/comment
and evidence record the measured values. No bundle or compat ceiling was
changed; `REPORT_CSS` 45,956 B and `BASELINE_SCRIPT` 3,133 B stayed unchanged
at `31f10ac` (the post-S26 CI fix adds 23 B to `REPORT_CSS`; see above).

Final hashes:

- `CLIENT_SCRIPT` SHA-256 `a93999cb796674f9c26ee0dd01d15625c7b327f9e7bb82134937c8c7d243dfbc`
- `BASELINE_SCRIPT` SHA-256 `d61082e09aa2a49c19b6eedc9b3e0d61666901331c468b5038e777aab5359b18` (unchanged)
- `REPORT_CSS` SHA-256 `a36e72d517b1b137f976101cd407ee66863a1d2125175cb73e96f42b9c006b97`
  (at `31f10ac`; superseded by `b60c10f8…` in the post-S26 CI fix)
- Parity declaration manifest SHA-256 `aa9bcc0372223f752da68da3720c5c2aa7bccd4ca8c781f4cf17d4cf2227964c` (unchanged)
- Parity report (legacy happy Characterization) SHA-256 `a45bb067380e5124e4b45352690f23095d2077988f8e65af2bda627a1cb653bf`
  (at `31f10ac`; superseded by `085d73cd…` in the post-S26 CI fix)
- Public declaration hashes unchanged (`dist/index.d.ts` `1a222efa…`, compat
  `.d.ts` `cfc76693…`, `.d.cts` `eaf9f492…`)

Intentional S26 pins at `31f10ac` (the post-S26 CI fix re-pins the shared
`REPORT_CSS`-affected set listed in the section above; static bytes and
CSS-free summary/CI/email/history/manifest/capabilities/help/version pins stay
unchanged): characterization 9 fixture hashes (`f87c5785…`, `ff42b5d0…`, `de10084f…`,
`8adcfd9b…`, `a45bb067…`, `48e6d365…`, `18b2bbff…`, `dea5aa81…`, `e2b11eb7…`)
and trends `84945db5…`; golden `minimal.html` and
`attachments-presentation.html`; `render-incident-html` client hash `a93999cb…`;
`render-baseline-filter` client hash `a93999cb…`; `slowest-s14` plain report
`3191941b…` and client hash `a93999cb…`; `slowest-cli-s14` plain report
`3191941b…`; `render-chunks`/`report-chunks-cli` matrix (7 non-static hashes
updated: `5595048c…`, `85cf7d63…`, `88538dbd…`, `2547c7d3…`, `3a28fbd9…`,
`a235a1c9…`, `d9d673e6…`; 3 static hashes unchanged: `02a57cd1…`,
`f62ccf50…`, `ddf646c9…`); `logo-bounded-read-s7` `c70bd862…`;
`pdf-format-cli-s17` `218b6850…`; `pdf-header-cli-s18` `aa627ad9…`;
`build-parity` fixture and test constants; `display-uri-hardening-s9` parity
prefix `a45bb067`; `tooling-config` suppression map (7 unsafe-type-assertion
entries for `report-client.ts`, inline directives enforced).

## Verification

- `npm run check` (i18n check, assets, typecheck, lint, knip, format check,
  build, unit/coverage tests): **189 files, 3,981 passed, 63 skipped
  (4,044 tests)**, coverage 96.5% statements / 91.77% branches / 97.34%
  functions / 97.56% lines (run on the final tree before commit).
- `npm run test:e2e`: **741 tests, 721 passed, 20 skipped, 0 failed** across
  Chromium, Firefox and WebKit (includes 14 `ui-audit-s26` tests per engine
  including the German singular note and `?query=@a#scenario-1-25` note update,
  S24/S25 incident guards, visual/print/PDF/email/responsive gates).
- `npm run package:check`: packed tarball 100 entries; publint all good; attw
  green (configured node10 ignore); package smoke passed.
- `npm run hygiene`: ok (run before commit).
- `openspec validate ci-gate-agent-model --strict`: valid.
- `npm audit --audit-level=high`: 0 vulnerabilities.

## GitHub Actions evidence (observed 2026-12-23)

- `3caf08c` (implementation): CI `51202267404` failure (hygiene, workflows,
  check (22/24/26), check-windows and package success; e2e failed on Chromium
  `test/e2e/slowest.spec.ts:235` German 320 px/200% panel-list overflow 15 > 1;
  e2e-macos cancelled), CodeQL `51202267294` success, Scorecard `51202267327`
  success.
- `f1a39f4` (review fixer): CI `51208025627` cancelled (hygiene, workflows,
  check (22/24/26), check-windows and package success; e2e and e2e-macos
  cancelled by the next push), CodeQL `51208025785` success, Scorecard
  `51208025544` success.
- `31f10ac` (docs/spec/comment fixer; no production byte change): CI
  `51209694393` failure/cancelled (hygiene, workflows, check (22/24/26),
  check-windows and package success; e2e failed on the same Chromium
  `test/e2e/slowest.spec.ts:235` German 320 px/200% panel-list overflow 15 > 1;
  e2e-macos cancelled), CodeQL `51209694404` success, Scorecard `51209694347`
  success.
- The e2e failure on `3caf08c`/`31f10ac` is the same pre-existing CI-only
  Chromium failure observed on the pre-S26 S25 implementation `9c566a0` (CI
  `51150388015`); it did not occur in the local Windows gate. It is fixed by
  the post-S26 CI fix section above. Post-docs CI run coordinator-updated if
  pending.

## Host report-shell rows 1-5 and UXR/ILA smoke

All five required host rows passed on the final fixer-built `dist/cli.js` with
the pinned 0.8.0 host inputs reused from `%TEMP%\tolkira-0.8.0-host-row1` through
`row5` (host suites, Maven and Docker were not re-invoked; evidence root
`%TEMP%\tolkira-s26-fixer-hosts`, outputs/`results.json`/`browser-smoke.json`
not committed; built CLI, not a packed tarball; full packed matrix remains S20).
`ROW 1 OK` through `ROW 5 OK`. Comparing 69 generated content outputs against
the verified S26 implementation outputs in `%TEMP%\tolkira-s26-hosts`: 50
byte-identical (static reports, summaries, CI Markdown, shim sidecar) and 19
non-static HTML reports differed only by the intended review-fix changes
(`CLIENT_SCRIPT` 16,995 -> 16,999 B, +4 B; only the existing `client.searchNote`
plural message copy, not its catalog description, is in the embedded JSON
block, +33 B en/+35 B de; total +37 B en/+39 B de including CSP hash and
report-size digits); 0 unexpected diffs. All baseline summary/HTML/CSP checks
passed; static reports remained byte-identical at that check; non-static baseline
HTML sizes at the S26 review fix (historical; the post-S26 CI fix adds +23 B
`REPORT_CSS` to every HTML report) row 1 105,424 B (SHA-256
`dd05c503…`), row 2 86,636 B (`4f9c93d8…`), row 3 297,584 B (`28e235a7…`),
row 4 300,031 B (`0a8ff71c…`), row 5 109,556 B (`41a1b35f…`);
`REPORT_CSS`/`BASELINE_SCRIPT`/static bytes were unchanged at that check. The
row 1 `--slowest 3` host report was regenerated with the S26 fixer CLI
(100,859 B; post-fix 100,882 B).

Chromium UXR/ILA browser smoke on the built host outputs
(`%TEMP%\tolkira-s26-fixer-hosts\browser-smoke.json`): row 1 story, row 1
`--slowest 3`, row 2 German `out.ndjson`, row 3, row 4 and row 5 reports
loaded with no page errors or remote requests; whitespace-only search left all
rows visible, live count localized, note hidden and URL `query` removed; row 1
fresh-load deep link focused the target summary and hidden `?hide=passed` target
stayed hidden/unfocused/open false; row 1 slowest report hid the panel on search
and status filter and restored it; all checked at 1440x900, 390x844 and 320x700
at 200% text with no horizontal overflow (raw document -15 px scrollbar
gutter); the German report showed `Bestanden`/`Fehlgeschlagen` with no English
fallback; all smoke fields are identical to
the S26 implementation smoke. Host browser smoke is Chromium-only for real host
outputs; the S26 fixture specs cover search/filter/cap/deep-link/slowest
interactions (including German singular note and deep-link note refresh) on
Chromium, Firefox and WebKit.

## Final reviews, CI and residuals

Task 27.2 is complete: SCR, CR, SEC, UXR and PCA round-1 PASS residuals are
fixed; ILA, STR and DAR round-1 blockers are fixed in `f1a39f4`; ILA, STR and
DAR re-review PASS on `f1a39f4`; DAR re-review PASS after `31f10ac`; CR
re-review PASS. PCA is advisory because the +4 B review delta remains a
measured engineering budget with recorded fresh 2026-12-22 public-safe market
comparison. CI evidence for `3caf08c`/`f1a39f4`/`31f10ac` is recorded above;
the post-docs CI run is coordinator-updated if pending. `31f10ac` changed only
docs/specs, comments and the parity test comment; production bytes, build
sizes, pins and host outputs remain valid. Host residuals: host suites, Maven
and Docker were not re-run; real-host browser smoke is Chromium-only (fixture
e2e covers all three engines); no packed tarball/full packed matrix until S20.
Deferred triggers remain recorded in `docs/BACKLOG.md`: UI-6 hidden-target
conflict cleanup (UI-6 deferred); baseline change-filter combined incident/
toggle awareness and independent slowest-panel awareness under `?change=`
alone; incident-panel noise/open-attachments brainstorm; tabs roving tabindex;
Expand-all opening filtered-out rows and Collapse-all state undone by the next
apply; incident `div` row focus target; remaining S14 residuals (slowest print
row splitting, German singular slowest note, global control-character
escaping); S20 packed tarball/full host matrix and final 0.9.0 re-baseline.
