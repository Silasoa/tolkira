# Tolkira report design system

**Mode:** Operate. The report is a work surface for developers and QA, not a
landing page. The tool disappears into the task: find the failure, read the
error, inspect the screenshot, move on.

## Product job

Answer five questions in under thirty seconds:

1. Did everything pass?
2. What failed, and why?
3. What did it look like?
4. Can I find the relevant scenario?
5. Can I share one file with someone else?

The default report is simple and failed-first. Deeper analysis belongs in the
optional Details view, never in the way of the failure.

## Principles

- **One file, no network.** All CSS, scripts and attachments are inline. No
  CDN, no remote font, no telemetry.
- **Status is text, not only colour.** Every status has a label; colour is a
  second signal.
- **Evidence first.** A screenshot or attachment is part of the failure, not
  decoration. Raw producer text stays the default evidence; opt-in
  `--redact-paths` / `redactPaths` path-redacts home/absolute tokens in producer
  failure/log/attachment text across HTML, JSON, CI and email snippets, without
  changing default bytes; it is path-only (no secrets/tokens, OCR/media,
  relative-path or network-URL rewrites; `file:` URL paths are in scope, while
  host-retention forms such as `//example.com/home/...` and bare
  `\\server\share` are shortened with the canonical host kept).
- **Incident first.** The first scenario in the ordered list with status
  failed, undefined, ambiguous or pending is resolved above the index in an
  incident panel; its detail is not duplicated in the row, which becomes a
  link. Other non-passing rows keep their native disclosure.
- **Native disclosure.** Use `<details>`/`<summary>` with a visible chevron for
  the index rows; search and filters open the features that contain matches.
- **Density with air.** Compact rows, but never cramped; 0.875 rem body,
  0.6875 rem metadata, 0.6875 rem minimum for functional text.
- **Accessible by default.** WCAG 2.2 AA, keyboard focus, reduced motion,
  200 % page zoom and 200 % text zoom, no colour-only status, no horizontal
  page scroll.
- **Test data is not UI copy.** Report chrome comes from the active locale
  catalog; names, steps, tags, errors and attachment content always render
  verbatim.

## Tokens

The source of truth is `src/render/styles.ts` (generated from the report CSS).
Use the token names, never raw colours.

| Token | Role |
| --- | --- |
| `--paper` | Page surface |
| `--canvas` | Page background |
| `--surface-2` | Secondary surface, row hover, panels |
| `--surface-3` | Tertiary surface, chips, table headers |
| `--ink` | Primary text |
| `--ink-2` | Strong secondary text |
| `--muted` | Secondary text, labels, captions |
| `--line`, `--line-strong` | Hairline rules and control borders |
| `--accent`, `--accent-text`, `--accent-soft` | Non-text accent, accent text, soft tint |
| `--pass`, `--pass-soft` | Passed |
| `--fail`, `--fail-soft` | Failed |
| `--pending`, `--pending-soft` | Pending |
| `--undefined`, `--undefined-soft` | Undefined / missing step definition |
| `--ambiguous`, `--ambiguous-soft` | Ambiguous |
| `--skipped`, `--skipped-soft` | Skipped |
| `--unknown`, `--unknown-soft` | Unknown |
| `--radius`, `--shadow` | Shared 6 px panel radius; no elevation (`none`) |

The Incident review palette is chart-neutral paper and ink with compact chips
and one-pixel rules. Status colours keep their role; every text role used holds
at least 4.5:1 contrast on paper, surface-2 and surface-3 in light, dark and
print (ink, ink-2, muted, accent-text, pass, fail, pending and undefined).
The ANSI palette is unchanged.

Dark mode is a token override under `prefers-color-scheme: dark`; it never
changes layout.

## Type

- System sans for body and display; system mono only for measurements,
  durations, file paths, source, error text and code.
- Body 0.875 rem/1.5; run title 1.65 rem/1.08 at 650.
- Feature title 1 rem at 650; scenario name 0.8125 rem at 550; metadata
  0.6875 rem; mono 0.6875 rem for measurements.
- Sentence case everywhere. No tracked capitals, no emoji icons.
- No fluid display headings in the report shell; fixed rem steps.

### Why rem, not fluid type

`rem` ties every text size to the root font size, so the browser's
font-size setting and text-only zoom actually work. Fluid `clamp()`/`vw`
typography is for marketing pages: in a dense report it makes text small on
phones and unpredictable at 200 % zoom.

Fixed `px` stays only where it is not text: 1 px hairlines, focus-ring
thickness, radii and the 1320 px page frame. Spacing, control heights, icon
size, thumbnails and the fixed thumbnail gutter use `rem` so they grow with
the text they sit next to. Media-query breakpoints stay in `px` because they
describe the viewport, not the font.

## Responsive

- Layout responds through content-driven primitives: `minmax()`, `flex-wrap`,
  `max-width`, two breakpoints (900 px, 560 px) and container queries at
  `16rem`. No fixed page width.
- The 720 × 450 browser test is **200 % page zoom** at a 1440 × 900 window, not
  a hardcoded layout size. 320 px and 390 px are separate phone checks.
- Text zoom is tested by doubling the root font size; the layout must reflow
  without horizontal page scroll. At `16rem` container width the feature and
  scenario rows stack and the run title steps down, so text zoom keeps a
  readable title column instead of squeezing it to zero.
- The shell is a document, not an app canvas: it has no viewport-height frame
  and no horizontal scroll region except tables and code blocks. Every
  horizontal scroll region is focusable (`tabindex="0"`, `role="region"`,
  accessible name) so keyboard users can reach clipped columns.

## Components

| Component | File / selector | Rule |
| --- | --- | --- |
| Top bar / tabs | `.topbar`, `.views`, `.view` | Report and Details, plus Trends when the report carries two or more history runs; active tab is a text state, not a card; one scrollable tab row on narrow screens |
| Run header | `.runHead`, `.health` | Title, metadata, pass rate, segmented status bar |
| Attachment notice | `.noticeShell`, `.attachmentWarning` | One shared warning above all views when path attachments were skipped; uses the pending tokens; hidden when the count is zero |
| Toolbar | `.toolbar`, `.search`, `.filter`, `.presetFilter`, `.changeFilter` | Search and status filters; search opens matching features and scenarios; status chips only for present statuses; the `Failed only` preset appears when failed plus another present status, or when an unexecuted row can be hidden; with a baseline, a localized `.changeFilter` select (All/New failures/Fixed/Changed, AND with the other filters, `?change=` URL state, omitted in static) reuses `.tagFilter` chrome. Expand/collapse scopes to scenario rows and leaves the incident panel state unchanged; the incident panel follows active filters |
| Incident panel | `.incident`, `.incidentToggle`, `.incidentDetail`, `.incidentCompact`, `.logBox` | First incident in the ordered list; full-border tinted block below the toolbar and above the baseline and triage; summary names feature, scenario, status, failing step or hook label (no error preview) or diagnostic/status lead, step count, duration, tags, source, attempt (`Final attempt` when earlier attempts exist, otherwise `Attempt: <n>`), start, rule label when present and baseline badge; reuses the shared `renderScenarioDetail` builder from `scenarios.ts` with the `scenarioDetail incidentCompact` marker so the reused detail keeps chronological steps/hooks, full errors once, diagnostics, tables, attachments, earlier attempts and copy actions but omits repeated feature/attempt/start/grouped-scenario `.detailMeta`; default scripted text/JSON/URI-list/log incident attachments render as closed native `<details class="attachmentText">` while screenshots/video/audio stay inline (earlier-attempt text attachments follow the same rule), and scripted logs wrap the disclosure plus a client-revealed sibling `Copy log` button in `.logBox`/`.logTools`; `--static` opens every disclosure with no wrapper or controls, print/PDF opens closed disclosures through the print lifecycle and hides copy/toggle controls, and default no-JS keeps native closed disclosures operable; no index CTA; opens expanded by default with a localized header toggle (`Hide details`/`Show details`, `Details ausblenden`/`Details einblenden`; visible label is the accessible name with `aria-expanded` and `aria-controls`) kept right of the heading and badge, that collapses to the compact header/status summary (with bottom padding when the detail is hidden) and hides the non-focusable detail; in-memory state only (reload/deep link expanded), survives filter hide/show, Expand/Collapse all scenarios leave it unchanged; `#incident` hash/row/triage/same-hash link expands a visible collapsed panel; follows its incident row under shared filters (hidden while the row is hidden, restored when visible); static/no-JS/print/PDF stays expanded (print CSS hides the toggle and forces the detail visible) and `staticMode` omits the toggle, detail id and wrapper attributes; the static bytes are intentionally re-pinned for incident density |
| Triage index | `.triage` | Compact unfiltered feature index: needs-attention rows with status text, counts and up to three scenario links; five rows visible, up to fifteen more behind a disclosure; the first incident link points at `#incident`, the rest at their rows; the feature whose failed scenario is the incident lead omits `.triageReason`, while other feature rows keep the escaped 120-character first-failure excerpt |
| Source strip | `.sources` | Per-input cards for multi-file runs with real provenance; status, counts and a proportion bar; hidden at 560 px or narrower. The Report row's source badge hides at 900 px or narrower, so the Details matrix keeps the source label |
| Feature | `details.feature` | Native disclosure; status, name, counts, proportion bar, source badge (file path or `N spec files`), URI |
| Scenario | `details.scenario`, `.scenarioRowLink` | Fixed thumbnail gutter, status, name, tags, steps, duration; the incident row keeps its status, thumbnail and `scenarioId` anchor as a link to the panel with `Shown above` and no second detail |
| Step | `.step` | Status glyph plus screen-reader label, keyword, text, error, doc string, focusable table, attachments |
| Attachment | `.shot`, `.attachmentText`, `.logBox`, `.logTools`, `.copyLog`, `.fileLink` | Images inline (screenshot keeps `.shotButton` lightbox in scripted reports); text/JSON/URI-list/log in `<details class="attachmentText">` (incident default closed, static/print open; scenario rows keep their disclosure defaults); scripted logs wrap the disclosure plus a client-revealed sibling `Copy log` button in `.logBox`/`.logTools` (no wrapper/controls in static); binary as download; alt names the scenario and step |
| Details | `.analysis` | Feature-by-status matrix, status distribution, Run / Run environment / Custom metadata blocks, tag overview, run attachments, agent summary |
| Tag overview | `.tagTable`, `.tableWrap` | Details panel after the analysis grid and before the run attachments: one row per tag with executed scenario, failed and skipped counts; failing tags first, then scenario count, then fixed code-unit order; a 50-row cap with the complete tag count above the table; the content-width table (19rem minimum) does not stretch at 1024/1440 px, fits its numeric columns at 390 px and scrolls inside the labelled region at 320 px; repeats its header in print and does not react to the toolbar filter |
| Trends | `.trendsTable`, `.tableWrap`, `.spark` | Opt-in third view with two or more history runs: newest-first table of recorded time, title, status, passed/failed/skipped counts, scenario total, attempted pass rate, flaky count, flaky share and duration, plus a decorative pass-rate sparkline oldest to newest and a note on the tag-or-retry proxy. The newest row is marked `Current`; old runs without a `flaky` count show `—`; the table sits in a labelled, focusable region, spans the panel, keeps readable numeric cells behind a horizontal scroll at 320 px and prints with fixed columns; the sparkline is `aria-hidden` and skips runs without attempts |

### Renderer modules

- `html.ts` - shell, CSP, `renderRun` trusted entry and `renderHtml` wrapper.
- `print-script.ts` - static `beforeprint`/`afterprint` lifecycle, imported only
  by `html.ts` and emitted as a CSP-hashed inline script outside the interactive
  client bundle.
- `report.ts` - report header, toolbar, metadata line and the
  `renderReportView` shell assembly.
- `details.ts` - Details header, run/environment panels and analysis layout.
- `trends.ts` - Trends header, recorded-runs table with Flaky and Flaky share
  columns and the proxy note, and the pass-rate sparkline.
- `incident.ts` - incident lead selection (`INCIDENT_STATUSES`), cause
  classification, compact summary (identity, metadata, rule label, cause label;
  no error preview) and panel, reusing the shared detail builder exported by
  `scenarios.ts` in a copy scope with `openAttachments=false` and the
  `scenarioDetail incidentCompact` marker; emits the interactive header
  toggle/detail id and omits them with wrapper attributes in `staticMode`.
- `scenarios.ts` - the feature-row tree: backgrounds, rule blocks, outlines
  with examples, scenario rows, the shared scenario detail builder and the
  row search text; `scenarioBody` omits `.detailMeta` only when `detailClass`
  contains `incidentCompact` (scenario rows keep their meta).
- `feature-layout.ts` - pure per-feature layout plan (`planFeature`):
  outline/rule grouping, example/status ordering, `idIndex` and `topItems`, no
  markup; consumed by `scenarios.ts`.
- `steps.ts` - step and hook leaf rendering: diagnostics, parameter
  highlighting, data tables and run hooks.
- `triage.ts` - needs-attention feature index and source strip; the incident
  lead feature omits its failure-reason excerpt while other rows keep it.
- `matrix.ts` - feature-by-status matrix.
- `tags.ts` - tag overview row builder (dedupe, executed-only counts, sort, cap)
  and the panel, with `TAG_TABLE_CSS` injected only when it renders.
- `attachments.ts` - image, text, video, log and file rendering; scripted logs
  render `<div class="logBox"><details class="attachmentText">…</details>
  <div class="logTools"><button … hidden>…</button></div></div>` while static
  mode renders only the open `<details class="attachmentText" open>` with no
  wrapper or tools.
- `baseline.ts` - baseline comparison panel, named lists and row badges; joins
  the precomputed change map by pickle id.
- `ci.ts` - CI header and detail rows.
- `format.ts` - status, duration, date, bar, count, health and tag helpers.
- `types.ts` - view-facing `RenderOptions`, `DisplayStatus` and
  `OrderedFeature`.
- `i18n.ts` - locale resolution, catalogs, translator and locale-aware number,
  percent, duration and date helpers; caches `Intl` formatters per translator;
  imports `src/i18n/message-format.ts`, which owns the message grammar,
  `formatMessage` and `analyzeMessage`.
- `client-i18n.ts` - browser formatter for the embedded `client.*` block, with
  every `Intl.PluralRules` category and numeric `#` parameters; shipped-message
  parity with the server formatter is pinned by
  `test/i18n/message-format.test.ts`.

`report.ts`, `details.ts` and `trends.ts` are peers, as are `incident.ts`,
`triage.ts`, `matrix.ts`, `tags.ts` and `ci.ts`; below them `scenarios.ts`,
`feature-layout.ts`, `steps.ts` and the `attachments.ts`/`baseline.ts` pair
sit on four further layers, in that order. A module imports only from a lower
layer.
`src/cli/capabilities.ts` owns the schema-1 capabilities document and
`src/report/artifacts.ts` owns the run manifest builder and artifact ledger;
both are CLI-side and do not join the renderer layer order.

### Localisation

The visible shell is rendered from `src/i18n/locales/<locale>.json`. `renderRun`
resolves `locale` once, sets `<html lang>` and `dir`, and passes one translator
to every view. One report carries one locale; there is no in-report switcher.
All visible counts are locale-formatted (English report digits stay raw; the
email groups them), on the server and in the client. The report always embeds
the active `client.*` messages as an inert JSON block; the browser bundle contains
no non-English catalog, and a missing block or key shows the key. Test data,
Gherkin keywords, tags, errors, attachment content and names, metadata and URIs
render verbatim in every locale; the JSON summary and CI text stay English. See
[`docs/I18N.md`](docs/I18N.md) for keys, fallback, the German glossary and the
translation checklist.

### Email summary

`src/email.ts` renders a second, opt-in surface from the stable summary, not from
the report shell. It is a 600 px table (`width: 100%`, `max-width: 600px`) with
inline styles and a small `<style>` block that applies below 480 px, so 600 px
keeps the 2 by 2 metric grid: an inline system font stack, the status colour as a
pill whose count and label stay separated, the validated accent as the top
border, and no image, icon, script, link, preheader or remote asset. Every
email includes the shared base style rule `h2{overflow-wrap:anywhere}` (27 B);
the failed-section heading wraps anywhere where rendered in all locales,
metadata on/off and failed or all-passed runs (an all-passed run keeps its
no-failure heading). Only an empty run (no scenario rows) has no failed-section
heading. A metadata-free empty run has no `<h2>` and carries the rule alone,
while a rendered non-empty metadata heading uses the same rule;
metadata-free, metadata-off
and empty/omitted-metadata default emails gain only that 27 B rule and equal
each other, while emails rendering a non-empty metadata block stay
byte-identical to the pre-change baseline with one shared rule. The heading,
note and failed names wrap anywhere, and displayed feature, scenario and
report-name strings are capped at 200 characters with an ellipsis. The layout is
intentionally plainer than the report so a mail client that strips `<style>`
still shows a readable summary. The content is the title and status, generation
time, attempted pass rate as a percentage with a full-sentence note that skipped
scenarios are not attempts, every non-zero status plus unexecuted,
feature/step/duration totals, the inline-attachment count
labelled `Attachments in the run`, and by default the first five failed
scenarios in summary order (`--email-limit <n>` / `EmailOptions.maxFailed` set
1 to 50); the full report is referenced by basename, or the note says that no
full report is attached. The empty and all-unexecuted states are distinct.
English email digits are grouped (`8,509 bytes`) and durations use a human form
(`12 ms`, `12.3 s`, `1 min 5 s`, `1 h 2 min`) through email-local helpers; German
counts and dates reuse the report translator, and the report helpers
stay unchanged. `--email-errors` / `EmailOptions.includeErrors` opt in to one
short failure snippet per listed failed row, unredacted by default (shared
failure-message selection, controls/bidi stripped, whitespace collapsed,
200-code-point cap with an ellipsis, HTML-escaped under the localized
`email.errorLabel`), adds no bytes relative to the default email; `--redact-paths` /
`EmailOptions.redactPaths` opts in to path-only home/absolute redaction of
those snippets before the cap. `--email-meta` / `EmailOptions.includeMetadata`
(off by default) adds one metadata block between the metrics and failed list
from explicit `--meta`/`metadata` entries, using the localized
`email.metadataLabel` heading (`Metadata` / `Metadaten`) and sanitized,
200-code-point-capped, HTML-escaped plain `key: value` rows with no links;
empty entries are omitted and metadata-off or empty/omitted metadata equals the
new default output with the same shared 27 B rule, while rendered non-empty
metadata blocks stay byte-identical. The 27 B move and removal of the
conditional metadata branch measure −60 B on each built bundle
(`dist/cli.js` 517,307 B, ceiling 527,653 B; `dist/index.js` 441,239 B, ceiling
450,063 B; compat unchanged 18,761/300 B under 19,136/306 B). A standard
summary with typical names stays under 100 KB; escape-heavy names, messages or
metadata entries can exceed it.

## Interaction rules

- Feature and scenario summaries are the only click targets that toggle; a
  click inside the detail does not close it.
- Chevron rotates on open; `prefers-reduced-motion` removes the transition.
- Search and filters: trim the query once at the input and URL boundaries
  (internal whitespace stays; whitespace-only behaves like empty/unfiltered) and
  use that normalized query for matching, tag-expression evaluation,
  highlighting, URL state, live count, empty state, search note and
  triage/source visibility. Hide non-matches and open matching features; search
  also opens at most 20 newly opened real `details[data-scenario]` rows (the
  non-DETAILS incident row remains filterable and visible-counted but is never
  opened, capped or counted in the note), updates a polite live region and shows
  an empty state when nothing matches. `#tolkira-search-note` is derived from
  the current visible open/closed detail rows (pluralizing `{visible}` via the
  existing `client.searchNote` ICU copy) and recomputed after apply,
  Expand/Collapse all, manual toggles and `revealHash()` opening a target; it is
  hidden and cleared when the query is empty or no closed visible detail remains
  (fresh-load whitespace URLs leave the live region empty until an input or
  filter event runs `apply()`). Expand/Collapse all is scoped to currently
  visible `details[data-scenario]` rows (`!row.hidden`, no `[hidden]` ancestor):
  hidden rows keep their prior/bookkept open state via `hiddenOpen`, hidden
  feature groups stay closed, Expand all opens non-hidden feature groups, and
  the incident panel toggle state is unchanged.
  Triage and sources hide under the same active shared filter state and restore
  when cleared. The incident panel and the opt-in slowest panel also follow the
  baseline change filter: the incident panel hides whenever its row is excluded
  and the slowest panel hides for any non-`all` change filter, and both restore
  on `All` when no shared filter is active; static/no-JS reports ignore
  `?change=`. The native tag `<select>` keeps its option values, toolbar markup,
  localized label and `?tag=` state; `syncUrl()` sets its `title` to the full raw
  active tag (empty when no tag is active) before `replaceState` so selection,
  URL restore, clear and filter resets stay in sync, staying inside the viewport
  with no page overflow at 320 px/200 % text. Same-path client compaction
  (`[...tagFilter.options]`, chained `tagFilter.value` restore, inline
  `serializeUrlState` call) keeps `CLIENT_SCRIPT` under 17,500 B.
  Recognized lowercase `query`/`hide`/`tag` URL
  parameters keep only effective canonical state (trimmed query, valid hide/tag,
  duplicates collapsed, empty/unknown removed) via `replaceState`; case-variant
  `HIDE`/`TAG`/`QUERY`, unrelated parameters and the hash stay untouched and
  `replaceState` failures stay non-fatal. Fresh-load scenario deep links defer
  `revealHash()` to window `load` unless `document.readyState` is `complete`;
  `revealHash()` also runs on `hashchange`. A target inside an inactive tab
  panel (`target.closest('[role=tabpanel][hidden]')`, for example a row in
  `#report-view` while Details or Trends is active) is skipped before filter
  handling: `revealHash()` returns without clearing filters, writing the URL or
  revealing/focusing, so the conflict clearing below applies only on the active
  Report view (fresh load runs `showView('report')` first and still reveals).
  When a hash targets an existing
  `[data-scenario]` row hidden by shared filters and/or `?change=`, the client
  clears `query`/`hide`/`tag`/`change` together in one pass (synchronizing
  shared filter state, controls and the baseline `<select>` via
  `replaceState`, never `pushState`), then reveals, opens, focuses and scrolls
  the target; already-visible scenario targets keep active filters and repeated
  navigation to the same hash performs no extra `replaceState`. Unrelated and
  case-variant parameters and the hash stay intact. `#incident` and other
  non-scenario targets hidden by filters stay hidden and untouched and never
  clear filters; missing, malformed or unfilterable hashes are no-ops.
  `<details>` targets focus the target summary across engines; the
  non-`<details>` incident scenario `<div>` row hash focuses `#incident`
  (expanding a visible panel and scrolling it below the sticky bar; skipped
  when the panel is absent or hidden).
- `Failed only` turns off every other present status chip and adds the
  `unexecuted` sentinel to `hide`, so statusless rows hide too; pressing it again
  restores every chip and drops the sentinel. Any manual chip change drops the
  sentinel, and the toggle is pressed only for the exact preset state. Pressed,
  it uses the ink mode style (paper text on ink, pill radius), not the failed
  status colour.
- Switching tabs scrolls to the top; the previous panel's scroll position is
  not restored. Each tab toggles the panel named by its `aria-controls`, so
  Report, Details and the conditional Trends tab share one path; a missing panel
  is ignored. The client initializes roving `tabindex` (`0` on the active tab,
  `-1` on inactive tabs) in `showView()` and keeps it synchronized with
  `aria-selected` and focus on clicks and Arrow/Home/End keys, so `Tab` leaves
  the tablist from the active tab into its panel; server tab markup stays
  unchanged.
- Trends shows attempted (non-skipped) pass rates and flaky shares and `—` when a
  run had no attempt; an old run without a `flaky` count shows `—` in both flaky
  cells, and a positive share below 0.1% shows a less-than boundary. The
  sparkline is decorative and skips those runs; two points form a line only when
  they are adjacent in time.
- The lightbox locks background scrolling, restores focus to its trigger on
  Escape, Close, backdrop click and padding click, and reserves header space so
  Close never covers the screenshot. `min-width: min(8rem, 94vw)` keeps the
  close control clickable when a tiny screenshot (for example 1×1) would
  otherwise collapse the dialog narrower than its button.
- Print is a CSS mode plus a small static inline script, emitted beside the
  client as a CSP-hashed inline script (after the conditional baseline filter
  script when present); the interactive client bundle is 17,487 bytes, 13 B to
  the 17,500 B cap (12 B strict margin below < 17,500 B; pre-#120 historical
  17,490 B / SHA `ce8f86cf…`) (raised from 16,000 B
  to 17,000 B by user approval on 2026-12-22, then stepwise to 17,500 B for the
  S26 review fix under the recorded lead budget decision and fresh 2026-12-22
  public-safe market comparison; S26 SHA-256 `a93999cb…`, 0.9.1 SHA-256
  `68d10a20…`; the post-#43 baseline is 17,492 bytes with 8 B to the cap and
  7 B strict margin, kept at 0 B growth by 0.10.0 incident density through
  swapping the equal-length log-copy selector literal, SHA-256 `c1800e45…`;
  after the 0.10.0 incident-density re-baseline measured bundles
  `dist/cli.js` 511,479 B (ceiling 521,708 B) and `dist/index.js` 438,683 B
  (ceiling 447,456 B), and compat stays 18,761/300 B under 19,136/306 B
  ceilings (pre-hardening `26c2a3b` CI fix measured 492,634/418,821 B and
  45,979 B CSS, historical; the post-S26 CI fix adds 23 B to shared
  `REPORT_CSS` for `.triageCounts`, post-S26 CSS hardening adds a further
  95 B, and incident density adds 224 B for compact `.incidentCause` and
  `.logBox` layout: final `REPORT_CSS` 46,298 B, SHA-256 `0bba59d6…`;
  `BASELINE_SCRIPT` is 3,353 B; 0.10.0 re-baseline ceilings recorded in
  `parity.json`). Report polish (report-filter-print-polish, #42) adds slowest
  rows `triageItem slowestItem` with `.slowestItem` in the shared print
  `break-inside: avoid` list (no screen rule; ordinary triage rows keep default
  breaks), joins count/status pairs with U+00A0 in `attentionCounts()`/
  `countPills()` with grouped `overflow-wrap:anywhere` for `.counts`,
  `.featureCounts`, `.sourceCounts` and `.triageCounts`, labels binary report
  sizes `MiB` (`format.megabytes` `{count} MiB`; CLI `MB` unchanged), uses
  English `triage.lead`/`format.passedOfAttempted` plural agreement (German
  values unchanged) and the reported-results `details.matrixHint` copy with
  `overflow-wrap:anywhere` for the 320 px/200 % hint wrap. Measured values
  relative to the post-#43 baseline: `CLIENT_SCRIPT` 17,487 B (pre-#120
  historical 17,490 B / `ce8f86cf…`; final `fb906f80…`, −5 B vs 17,492 B, 13 B
  below the cap), `REPORT_CSS` 46,394 B
  (`6b31180c…`, +96 B vs 46,298 B: `.slowestItem` +13 B, grouped count wrap
  +60 B, `.matrixHint` wrap +23 B), parity bundles `dist/cli.js` 511,678 B
  (ceiling 521,911 B) and `dist/index.js` 438,882 B (ceiling 447,659 B) with
  compat unchanged 18,761/300 B under 19,136/306 B, parity report SHA-256
  `eba3e404…`; the sequence was report polish 511,680/438,884 B, +1 B for the
  0.10.0 version bump (which changes only the `dist/version.d.ts` version
  literal in the declaration manifest `b72678b5…` and leaves public declaration
  hashes unchanged), then −3 B for the pre-release CodeQL #120 copy-helper
  cleanup to the final values; the characterization hashes and goldens re-pin
  for the #120 script cleanup (`minimal.html` 75,075 B / `56074ccf…`,
  `attachments-presentation.html` 79,385 B / `2cf87707…`; 17 values changed,
  the 3 static option hashes stay unchanged) while summary-minus-example stays
  6,152 B / `88c7fb25…`. The 0.11.0 PDF delivery controls and shared email
  heading wrap re-baseline the current parity bundles to `dist/cli.js` 517,307 B
  (ceiling 527,653 B) and `dist/index.js` 441,239 B (ceiling 450,063 B), compat
  unchanged 18,761/300 B under 19,136/306 B; the email move measures −60 B on
  each bundle with the shared 27 B heading rule in every email and rendered
  non-empty metadata-block emails byte-identical. The 0.11.0 version bump
  re-pins only the version-bearing surfaces: declaration manifest `0d536bd2…`
  (version literal only), `--version` 7 B / `795d6bc7…` and `--capabilities`
  1,464 B / `6efc95e8…`; bundle sizes, public declaration hashes and report SHA
  `eba3e404…` stay unchanged. The 0.11.1 message-format-leaf and
  feature-layout-planner refactors re-baseline the current parity bundles to
  `dist/cli.js` 517,728 B (ceiling 528,082 B) and `dist/index.js` 441,660 B
  (ceiling 450,493 B), compat unchanged 18,761/300 B under 19,136/306 B; the
  0.11.1 version bump re-pins only the version-bearing surfaces: declaration
  manifest `49016604…` (version literal only), `--version` 7 B / `fe8b2341…`
  and `--capabilities` 1,464 B / `371eeb78…`; bundle sizes, public declaration
  hashes and report SHA `eba3e404…` stay unchanged.
  `beforeprint` adds `body.printing`; its reveal rule lives inside
  `@media print`, so it cannot change the screen, and `afterprint` removes it.
  The handler stores the originally closed details, the open lightbox and the
  `html` overflow, opens every `<details>`, requests lazy thumbnails eagerly
  (`loading=eager`) and restores the lazy state, closes an open lightbox with a
  guarded `close()` and releases the scroll lock. The active panel's `hidden`
  state is never touched: removing `printing` restores it. `afterprint` returns
  the previous state in browsers that fire it; a missed event cannot stack
  panels on screen because the reveal is print-scoped. The print stylesheet
  hides interactive chrome through explicit selectors (screenshots are buttons
  and must print), hides `.incidentToggle` and forces `.incidentDetail[hidden]`
  visible so a collapsed screen panel prints expanded, repeats the light
  palette including all 16 ANSI foreground slots for dark-mode screens, fits
  every `.tableWrap` table including the German Trends case, and starts each
  present view on a new page. Without JavaScript the active Report prints with
  its closed state; a print button and custom browser-print headers/page numbers
  are deliberately absent. The PDF export can add opt-in header, literal footer
  text, page numbers and custom paper dimensions without browser chrome.
- The opt-in PDF export prints that exact print state through Playwright
  Chromium: `page.setContent` with the report HTML, lazy images set eager, HTTP(S)
  subresources aborted, fonts and images awaited, A4 portrait by default via
  `format: 'A4'` (or Letter via `format: 'letter'`/`--pdf-format letter`, or
  custom millimetre dimensions via `--pdf-paper <width>x<height>`/`paper:
  { widthMm, heightMm }`, 30 to 5000 each with up to two decimals, mutually
  exclusive with format and mapped to Chromium `width`/`height` mm without a
  `format` key) with the print CSS 12 mm margins, `printBackground` and
  `preferCSSPageSize`, no header/footer by default. Width × height sets the
  orientation, so landscape is not a named option, and narrow custom paper may
  wrap or clip wide matrices (use wider paper or browser print). Opt-in `--pdf-header`/
  `header` adds an escaped, sanitized title header (default `Tolkira report`,
  200-code-point cap with ellipsis), `--pdf-footer <text>`/`footer` adds literal
  escaped, sanitized, capped footer text (off by default; empty treated as off;
  no placeholder expansion and no auto URL/date/path/title) and
  `--pdf-page-numbers`/`pageNumbers` adds a language-neutral
  `pageNumber`/`totalPages` footer; enabling any sets `displayHeaderFooter: true`,
  the disabled template stays empty, footer text alone is centered and with page
  numbers is one full-width flex row inset 12 mm left and right with escaped text
  left and unbroken page numbers right (long/wide text may wrap or clip and
  narrow paper may clip or overflow, an accepted limit; keep footer text short),
  and Tolkira never auto-adds a URL/date/path; caller-supplied header/footer
  text is literal after sanitization/escaping (including any path/URL/date/secret
  in it) and is not path-redacted. Opt-in `--pdf-tagged`/`tagged` (off by
  default, needs `--pdf`) adds Chromium best-effort tagged PDF structure on
  supported Playwright/Chromium versions with no silent untagged fallback and no
  PDF/UA or WCAG compliance claim; it composes with `--pdf-paper`, `--pdf-footer`,
  `--pdf-sandbox` and the advisory `--max-size` warning. The font/image wait and print use an
  explicit five-minute deadline (`--pdf-timeout`/`PdfOptions.timeoutMs`), because
  `page.pdf` has no timeout option. It is a fresh page, so the CLI filter does not
  apply; the browser print stays the filtered route (landscape-shaped PDF pages
  come from `--pdf-paper` dimensions, not a named option). The
  engine is an optional dynamic import (`src/pdf.ts`, resolved beside Tolkira or
  from the project) and never enters the report bundle; the default Chromium
  launch stays unsandboxed (`chromiumSandbox: false` / `--no-sandbox`). Opt-in
  `--pdf-sandbox` (off by default, needs `--pdf`) / `chromiumSandbox: true`
  launches Chromium once with the Chromium OS sandbox and no silent fallback;
  root lacks sandbox privileges and fails clearly, and a container needs a
  non-root user with Linux sandbox support (verified with unprivileged user
  namespaces and a permitting runtime policy); Windows/macOS use their OS
  sandbox; the Chromium headless shell package ships no SUID helper, and
  SUID-helper support is not verified or documented as available.
  An advisory PDF size warning shares
  `--max-size` (default 10 MB): a successfully written PDF strictly above the
  threshold adds one plain English stderr line; PDF bytes, print options and
  stdout stay unchanged, and `renderPdf` stays silent. See
  [`docs/PDF.md`](docs/PDF.md).
- Status is never colour-only: scenario badges carry text, step markers carry a
  shape glyph plus a screen-reader label, and forced-colours mode keeps the
  glyph, marker border and disclosure chevron visible.
- The incident panel is open by default with a header toggle that collapses it
  to a compact header/status line and expands it again; the toggle state is
  in-memory only, survives active filters, and is left unchanged by Expand all/
  Collapse all scenarios. The panel follows active filters (hidden with its
  incident row, restored when that row is visible); static/no-JS and unfiltered
  print/PDF keep the server-rendered panel expanded, while a filter-hidden
  panel (shared filter or `?change=`) stays hidden in print via `[hidden]`, with
  `staticMode` omitting the toggle, detail id and wrapper attributes. The
  compact summary carries identity, metadata and cause; the reused
  `incidentCompact` detail carries full evidence once without `.detailMeta`.
  Default scripted text/JSON/URI-list/log incident attachments are closed native
  `<details class="attachmentText">` (screenshots stay inline); scripted logs
  sit in `.logBox` with a visible sibling `.logTools` copy button that reads the
  closed `<pre>`, while static opens all disclosures and omits wrappers/tools,
  print opens closed disclosures through the lifecycle and hides copy/toggle
  controls, and no-JS keeps native disclosures operable. Other non-passing rows keep their native
  disclosure; screenshot-bearing scenarios and their features also open;
  everything else is scannable when collapsed.
- No right-click-only actions; use visible buttons or a `…` menu. Keyboard and
  touch must reach the same actions.
- No modal for a task that inline disclosure can solve.

## Styling policy

**Plain CSS with tokens, not Tailwind.** The report is generated as one HTML
string with inline CSS; Tailwind would add a build step, content scanning of
TypeScript template strings, and safelists for dynamic status classes. The
report has ~20 components and a 46,394-byte (~46 KB) minified stylesheet. A
small, explicit token system is easier for agents to read, test and change than
utility soup in template strings. A local utility layer is fine when it removes
repetition.

## Agent workflow

1. Read `docs/PRODUCT.md`, this file, `src/report/model.ts`,
   `src/render/report.ts` (the report-view shell), `src/render/scenarios.ts`,
   `src/render/steps.ts`, `src/render/incident.ts`, `src/render/details.ts`
   and `src/render/styles.ts`.
2. Change the view model first if the data is missing; keep `src/summary.ts`
   independent.
3. Use tokens and existing component classes; do not add a UI framework.
4. Add a unit test for the model/HTML and a browser test for the interaction.
5. Render a real fixture at 1440×900 and 390×844; check focus, overflow,
   reduced motion, 200 % text zoom and dark mode.
6. Run `npm run check` and `npm run test:e2e`.
7. For a new visual world, use the Hallmark/Impeccable loop in
   `docs/ui-loop/`; for a normal change, stay inside this system.

## Current status

Direction A is implemented in production:

- warm paper tokens, hairline sections and monospace measurements;
- incident panel above the triage for the first failed, undefined, ambiguous
  or pending scenario, with a compact summary/detail split (rule label in the
  summary, no repeated detail meta), a link row in the index and collapsed
  non-screenshot incident attachments with a visible log-copy control
  (`incident-panel-density`, #43);
- fixed thumbnail gutter on every scenario row, also on mobile;
- chevrons, failed-first disclosures and search that opens matching features;
- exception-first Report order, a triage index and a source strip;
- feature counts/proportion bars and a feature-by-status matrix in Details;
- `undefined` is a distinct status, not a neutral one;
- Details tab with producer, runtime, OS, CPU, protocol and user metadata;
- Trends tab with an aggregate run table (pass rate, flaky count and flaky
  share) and a pass-rate sparkline, plus a note on the tag-or-retry proxy, when
  the report carries two or more history runs;
- English and German report chrome from one catalog, with test data verbatim;
- empty state for search/filter results;
- query normalization, detail-row search cap/note, canonical filter URL
  cleanup, deferred deep-link focus and slowest-panel hiding under shared filters
  (S26; server/static markup and `BASELINE_SCRIPT` unchanged at S26 through
  `31f10ac`/`26c2a3b`; no new catalog key, existing `client.searchNote` plural
  copy/description updated; the post-S26 CI fix for issue #38 adds
  `overflow-wrap:anywhere` to shared `.triageCounts`, +23 B `REPORT_CSS` =
  45,979 B, historical/pre-hardening and re-pins report bytes; post-S26 CSS
  hardening adds +95 B for `.triage h2`/`.triageLead` wrapping, shrinkable
  `.triageStatus` and `.triageScenarios a`, S26 final `REPORT_CSS` = 46,074 B,
  re-pinning static and non-static report bytes; see `s26-evidence.md`; S26
  baseline wording; UI-6 and BASELINE_SCRIPT items superseded in 0.9.1;
  0.10.0 incident density adds +224 B to `REPORT_CSS` = 46,298 B, keeps the
  client at 17,492 B (0 B growth, SHA `c1800e45…`), and re-pins report/parity
  bytes per `openspec/changes/archive/2026-12-31-incident-panel-density/gate-evidence.md`;
  0.10.0 report-filter-print-polish adds +96 B to `REPORT_CSS` = 46,394 B
  (`.slowestItem` +13 B, grouped count wrap +60 B, `.matrixHint` wrap +23 B),
  took the client to 17,490 B (pre-#120 historical, SHA `ce8f86cf…`), and the
  pre-release CodeQL #120 copy-helper cleanup (unused result initializer
  removed, no behavior change) takes it to 17,487 B (SHA `fb906f80…`, 13 B
  below the cap); re-pins characterization, goldens and parity bytes; the
  0.10.0 version bump changes only the `dist/version.d.ts` version literal in
  the declaration manifest (`b72678b5…`) while public declaration hashes stay
  unchanged, per
  `openspec/changes/archive/2026-12-31-report-filter-print-polish/gate-evidence.md`
  and `release-prep-evidence.md`);
- screenshot lightbox with a close button and Escape support;
- browser print/Save as PDF for the complete text and screenshot archive: all
  views and details by default (an active filter still narrows the Report
  view), light palette, fitted tables and page breaks, with the screen state
  restored where `afterprint` fires and a no-JavaScript fallback for the active
  Report;
- opt-in `--pdf`/`--pdf-format`/`--pdf-paper`/`--pdf-footer`/`--pdf-sandbox`/`--pdf-tagged`/`--pdf-timeout`/`--pdf-header`/`--pdf-page-numbers`
  export of that complete print state through
  optional Playwright Chromium, A4 portrait/12 mm by default, Letter or custom
  paper dimensions (width × height sets orientation; landscape is not a named
  option; narrow custom paper may wrap or clip wide matrices), with
  opt-in escaped/capped title header, literal escaped/capped footer text and
  language-neutral `pageNumber`/`totalPages`
  footer (default no header/footer/page numbers, unchanged default options/bytes),
  composed with the report, email, history, JSON
  and CI outputs; the advisory PDF size warning shares `--max-size` (default
  10 MB) without changing default bytes or options;
- an opt-in 600 px HTML email summary from the same status and counts, with the
  first five failed scenarios in summary order by default (1 to 50 via
  `--email-limit`/`EmailOptions.maxFailed`), opt-in short failure snippets via
  `--email-errors`/`EmailOptions.includeErrors`, the opt-in escaped metadata
  block via `--email-meta`/`EmailOptions.includeMetadata` (off by default, no
  links) and the report basename (or a no-report note), but no image or script.

CSS lives in `src/render/report.css`; `scripts/build-styles.mjs` generates
`src/render/styles.ts` for the inline report.

Still open: chart lenses in Details and optional map/compact lenses.

## Non-goals

- React, Tailwind, Bootstrap, jQuery, CDN fonts or charts.
- Old reporter themes.
- A server, watch mode, telemetry or test-management workflows.
- Right-click-only context menus.
