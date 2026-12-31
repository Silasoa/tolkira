# Proposal

## Why

GitHub issue #42 bundles three small, bounded report polish follow-ups recorded
in `docs/BACKLOG.md` after the 0.9.1 release-candidate review; they were
deliberately left out of the 0.9.1 patch:

1. **B-070 — long tag select label at narrow zoom:** the native tag
   `<select>` clips a long active tag at 320 px viewport width with 200 % text
   zoom, so the active tag is unreadable in the control.
2. **Slowest row print breaks:** slowest rows reuse `.triageItem`, which is not
   in the print `break-inside: avoid` list, so a slowest row can split across
   printed pages.
3. **Small label and unit wording polish:** the Details matrix hint still says
   `Executed scenarios only.`; at 320 px a status count pair such as `1 failed`
   can split the number from its status word; `format.megabytes` divides by
   1 MiB but labels the value `MB`; and English singular strings such as
   `1 of 2 scenarios need attention` and `1 of 1 attempted scenarios passed`
   keep plural grammar (German is already correct).

The next release is 0.10.0. These items are small and reviewable together
because they touch the same report shell/CSS/catalog copy and share one
deliberate report-byte re-pin.

## What Changes

- **Tag filter readability (B-070):** keep the native tag `<select>` and the
  existing `?tag=` state/option values, keep the control inside the viewport
  with no horizontal page overflow at 320 px and 200 % text zoom, and expose
  the full active tag through the control's `title` tooltip and native selected
  value on selection, URL restore and clear. The accessible name remains the
  localized `Tag` label; no custom filter model or multi-select is added.
- **Slowest row print integrity:** give slowest rows a slowest-scoped marker
  and print `break-inside: avoid` so a slowest row stays whole in browser print
  and PDF, while screen layout and ordinary triage-row print behavior stay
  unchanged.
- **Label, unit and English plural polish:**
  - rewrite the Details matrix hint to the reported-results vocabulary
    (`Only scenarios with results. Scroll for all status columns.` / German
    `Nur Szenarien mit Ergebnissen. Für alle Statusspalten scrollen.`);
  - keep numeric counts attached to their following status labels in count
    summaries with a non-breaking separator so `1 failed` does not split at
    320 px/200 % text, while count containers allow `overflow-wrap:anywhere` so
    long localized labels may still wrap inside the word without overflow;
  - label binary 1024² report size values as `MiB` instead of `MB` in both
    locales with the existing 1 MiB threshold, one-decimal locale formatting
    and exact-byte row; CLI option/cap/threshold/warning `MB` wording stays
    unchanged;
  - add the missing English ICU plural branches for `triage.lead` (noun agrees
    with `total`, verb agrees with `need`) and `format.passedOfAttempted`
    (attempted-scenario noun agrees with `attempted`); German values stay
    unchanged.
- **Deliberate byte and pin update:** the shared report CSS, catalog copy and
  client script change report bytes intentionally, so the canonical
  characterization hashes, both golden HTML snapshots, asset hash pins, CLI/
  PDF/report hash pins, and build-parity report hash/bundle baselines are
  re-pinned in one inspected step. Public and internal declarations, JSON
  summary, CI, email, history, manifest, capabilities, help and version bytes
  stay byte-identical to the measured pre-change baseline. No new font,
  dependency, schema, CLI option or API surface is added.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `report-rendering`: MODIFIED `Filter scenarios by tag`,
  `Compare features in the Details matrix`, `Show slowest scenarios when
  requested` and `Show the exact report HTML size`; ADDED `Keep status count
  pairs readable at narrow widths`.
- `localisation`: ADDED `Format report sizes in binary MiB` and `Use English
  plural grammar and reported-results wording`.
- `test-infrastructure`: ADDED `Keep declarations and machine outputs unchanged
  on report polish` and `Re-pin intentional report bytes in one inspected pass`.

## Impact

- **Product surfaces:** report HTML (Report, Details, Trends and print/PDF
  copies), localized en/de catalog copy, and the inline client script/CSP hash.
  Tag selection keeps its full `?tag=` URL state; no filter model, summary JSON
  counts/fields or `schemaVersion` (stays 2) changes.
- **Byte/parity impact (deliberate):** every report embedding shared
  `REPORT_CSS` changes through the slowest-scoped print rule and the
  count-container `overflow-wrap` rule; catalog copy changes
  (`details.matrixHint`, `format.megabytes`, `triage.lead`,
  `format.passedOfAttempted`) and count-pair non-breaking separators change
  affected report text; `CLIENT_SCRIPT` changes to sync the tag `title` while
  staying under 17,500 B; `--slowest` reports add the row marker class.
  Characterization hashes, golden snapshots, `REPORT_CSS`/`CLIENT_SCRIPT` hash
  pins, report/CLI/PDF/logo/third-party/CI-parity hashes, `parity.json`
  `report.sha256` and bundle baselines/ceilings are re-pinned from the measured
  pre-change baseline after inspection. Declarations, summary, CI, email,
  history, manifest, capabilities, help and version output remain byte-identical
  relative to that measured baseline.
- **Dependencies and tooling:** none added or changed; no new scripts, assets,
  fixtures or refactors. Client bundle cap (17,500 B), baseline script cap
  (6,000 B) and CSS/report-size budgets are preserved.
- **Verification:** `npm run hygiene`, `npm run check`, `npm run test:e2e`
  (Chromium/Firefox/WebKit at 320/390/768/1024/1440 px plus 320 px at 200 % text),
  `npm run package:check`, and the required DROP-IN host rows (or a recorded
  approved exception) per `docs/DROP-IN-VALIDATION.md`.
- **Sequence and baseline:** this change is last in the agreed 0.10.0 order:
  `ci-browser-matrix` (#46) -> `container-install-smoke` (#45) ->
  `seam-template-doc-wording` (docs-only, independent, any time) ->
  `email-metadata` -> `opt-in-path-redaction` -> `strip-ansi-cr-fast-path` ->
  `incident-panel-density` (#43) -> `report-filter-print-polish` (#42, this
  change). Never run parity/report-pin-changing changes concurrently. The
  pre-change baseline is the tree measured after #43 at implementation start;
  0.9.2 values are historical/indicative only.

## Out of Scope (Non-goals)

- No incident-panel layout, density or attachment-open redesign (tracked
  separately in issue #43).
- No new filter model, no multi-select tags, no custom dropdown/replacement
  filter control and no `schemaVersion` or summary JSON field/count change.
- No rename of CLI `--max-size`, early-input-warning, attachment-cap, logo or
  PDF warning `MB` text; only report shell size labels use `MiB`.
- No new locale, RTL, pseudo-locale, switcher, dependency or refactor; no
  removal or weakening of existing pins/guards.
- No commit/push/tag/stage/publish/archive decision in the planning artifacts;
  implementation follows spec approval, PIR/DXR and the TDD pair workflow.
