# S26 implementer evidence

Date: 2026-12-23
Scope: task 27.2 of `ci-gate-agent-model` (meta-issue #38), S26 UI audit
bug-fix pass after 8ed609b (TDD-Red commit). No release, tag, stage, publish or
archive was performed.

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
  Expand/Collapse all, filter changes and manual summary clicks (click plus a
  zero-delay tick; programmatic toggles from apply no longer recompute/resurrect
  the note under the baseline change filter). Expand all while a query is
  active records newly opened rows in `searchOpened` so filter hide/restore
  returns to the capped 20; baseline synthetic empty-query input keeps its
  feature-open state.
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
- **Scope kept.** No server markup, CSS (`REPORT_CSS` 45,956 B), catalogs
  (21 `client.*` keys), `BASELINE_SCRIPT` (3,133 B) or new script file changes.
  Removing the now-unused exported `SEARCH_OPEN_CAP` (internal constant kept)
  was needed for knip; no public `dist/index` API or `publicDeclarationHashes`
  changed.

## Corrected Red test arithmetic

The TDD-Red S26 tests expected `1 of 4 scenarios visible` for query `alpha` on
the tag fixture, but `data-search` includes the feature name (`Alpha feature`),
so the trimmed query matches both `alpha one` and `gamma three` (existing
product behavior). The two expectations were corrected to `2 of 4 scenarios
visible` (`test/e2e/ui-audit-s26.spec.ts`, whose check now also asserts
`gamma three` is visible; `test/e2e/slowest.spec.ts`). No Red test was deleted,
skipped or weakened.

## Budget, sizes, hashes and pins

Final measured sizes (after the final build; ceilings and caps unchanged - no
budget exception was needed):

| Artifact | Final | Cap/ceiling | Headroom | Pre-S26 baseline |
| --- | ---: | ---: | ---: | ---: |
| `CLIENT_SCRIPT` | 16,995 B | 17,000 B | 5 B | 16,604 B (S25, +391 B) |
| `dist/cli.js` | 492,539 B | 493,000 B | 461 B | 491,892 B |
| `dist/index.js` | 418,726 B | 419,000 B | 274 B | 418,079 B |
| compat ESM/CJS | 18,696/300 B | 18,715/306 B | 19/6 B | unchanged |

An intermediate S26 candidate measured 17,013 B (`CLIENT_SCRIPT`) before
reuse/compaction; the final tree is under the fixed 17,000 B cap, and no
ceiling, cap or compat ceiling was changed. The recorded 2026-12-22 public-safe
market comparison still applies (no equal/superset peer; qualified smallest
feature-rich single-file offline report on the tested shared fixtures; bundle
ceilings are an engineering budget), and the parity fixture/pins were updated
explicitly. `scripts/build-search.mjs`, `scripts/update-build-parity.mjs`,
`test/build-parity.test.ts`, DESIGN/ARCHITECTURE/BACKLOG, the S26 contract
spec/design/tasks budget baseline and `test/fixtures/build/parity.json` record
the post-measure values.

Final hashes:

- `CLIENT_SCRIPT` SHA-256 `f944d92c10865fa6caec804ff94ec68151368fa5e82fa63bbca2e68b80487d26`
- `BASELINE_SCRIPT` SHA-256 `d61082e09aa2a49c19b6eedc9b3e0d61666901331c468b5038e777aab5359b18` (unchanged)
- `REPORT_CSS` SHA-256 `a36e72d517b1b137f976101cd407ee66863a1d2125175cb73e96f42b9c006b97` (unchanged)
- Parity declaration manifest SHA-256 `aa9bcc0372223f752da68da3720c5c2aa7bccd4ca8c781f4cf17d4cf2227964c`
- Parity report (legacy happy Characterization) SHA-256 `ffcf2c9d14f1412b7d8019d85c4ed8ca5d6d536acc246fd29ff89837752856e5`
- Public declaration hashes unchanged (`dist/index.d.ts` `1a222efa…`, compat
  `.d.ts` `cfc76693…`, `.d.cts` `eaf9f492…`)

Intentional S26 re-pins (first and only S26 pin update; static bytes/CSS/
catalog/summary/CI/email/history/manifest/capabilities/help/version pins stayed
unchanged): characterization 9 fixture hashes (`aa209125…`, `03d46537…`,
`5ad7ab08…`, `4ca77f1d…`, `ffcf2c9d…`, `f0548413…`, `68b9a994…`, `d280d923…`,
`79a3ffb7…`) and trends `25fae5b2…`; golden `minimal.html` and
`attachments-presentation.html`; `render-incident-html` client hash;
`render-baseline-filter` client hash; `slowest-s14` plain report `aed29620…` and
client hash; `slowest-cli-s14` plain report `aed29620…`; `render-chunks` /
`report-chunks-cli` matrix non-static hashes (7; 3 static hashes unchanged);
`logo-bounded-read-s7` `2c18ec85…`; `pdf-format-cli-s17` `00703435…`;
`pdf-header-cli-s18` `58d4f80f…`; `build-parity` fixture and test constants;
`display-uri-hardening-s9` parity prefix pins; `tooling-config` suppression map
(one new loop-func plus one new unsafe-type-assertion suppression with reasons).

## Verification

- `npm run check` (i18n check, assets, typecheck, lint, knip, format check,
  build, unit/coverage tests): **189 files, 3,981 passed, 63 skipped
  (4,044 tests)**, coverage 96.5% statements / 91.77% branches / 97.34%
  functions / 97.56% lines.
- `npm run test:e2e`: **735 tests, 715 passed, 20 skipped, 0 failed** across
  Chromium, Firefox and WebKit (includes S26 ui-audit/search/search-state/
  slowest specs, S24/S25 incident guards, visual/print/PDF/email/responsive
  gates).
- `npm run package:check`: packed tarball 100 entries; publint all good; attw
  green (configured node10 ignore); package smoke passed.
- `npm run hygiene`: ok (run before commit).
- `openspec validate ci-gate-agent-model --strict`: valid.
- `npm audit --audit-level=high`: 0 vulnerabilities.

## Host report-shell rows 1-5 and UXR/ILA smoke

All five required host rows passed on the final built `dist/cli.js` with the
pinned 0.8.0 host inputs reused from `%TEMP%\tolkira-0.8.0-host-row1` through
`row5` (host suites, Maven and Docker were not re-invoked; evidence root
`%TEMP%\tolkira-s26-hosts`, outputs/`results.json`/`browser-smoke.json` not
committed; built CLI, not a packed tarball; full packed matrix remains S20).
`ROW 1 OK` through `ROW 5 OK`. Comparing 69 generated content outputs against
the verified S25 outputs in `%TEMP%\tolkira-s25-fixer-hosts`: 50 byte-identical
(static reports, summaries, CI Markdown, shim sidecar) and 19 non-static HTML
reports differed only by the intended S26 shared client script (`CLIENT_SCRIPT`
+391 B), its CSP hash and embedded report-size digits; 0 unexpected diffs. All
baseline summary/HTML/CSP checks passed; non-static baseline HTML sizes row 1
105,387 B, row 2 86,599 B, row 3 297,547 B, row 4 299,994 B, row 5 109,519 B;
`REPORT_CSS`/`BASELINE_SCRIPT`/static bytes unchanged.

Chromium UXR/ILA browser smoke on the built host outputs
(`%TEMP%\tolkira-s26-hosts\browser-smoke.json`): row 1 story, row 1 `--slowest
3`, row 2 German `out.ndjson`, row 3, row 4 and row 5 reports loaded with no
page errors or remote requests; whitespace-only search left all rows visible,
live count localized, note hidden and URL `query` removed; row 1 fresh-load
deep link focused the target summary and hidden `?hide=passed` target stayed
hidden/unfocused/open false; row 1 slowest report hid the panel on search and
status filter and restored it; all checked at 1440x900, 390x844 and 320x700 at
200% text/dark with overflow <= 1 px; the German report showed `Bestanden`/
`Fehlgeschlagen` with no English fallback. Host browser smoke is Chromium-only
for real host outputs; the S26 fixture specs cover search/filter/cap/deep-link/
slowest interactions on Chromium, Firefox and WebKit.

## Outstanding reviews and residuals

Task 27.2 stays open pending blind reviews: SCR, CR, DAR, STR, UXR, ILA, SEC;
PCA conditional if the +391 B client delta or 5 B client headroom is treated as
material/tight. Deferred triggers remain recorded in `docs/BACKLOG.md`: UI-6
hidden-target conflict cleanup (UI-6 deferred); baseline change-filter combined
incident/toggle awareness and independent slowest-panel awareness under
`?change=` alone; incident-panel noise/open-attachments brainstorm; tabs roving
tabindex; Expand-all opening filtered-out rows and Collapse-all state undone by
the next apply; incident `div` row focus target; remaining S14 residuals
(slowest print row splitting, German singular note, global control-character
escaping); S20 packed tarball/full host matrix and final 0.9.0 re-baseline.
