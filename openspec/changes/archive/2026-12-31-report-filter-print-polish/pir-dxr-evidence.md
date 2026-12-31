# PIR and DXR evidence — report-filter-print-polish (#42)

Change: `report-filter-print-polish`, tracking issue **GitHub #42**
(`fix: tighten report filter and print polish follow-ups`). Branch `main`,
HEAD `4cc58ca3d5408482728ecb56a453cc64dcfa89a0` (`4cc58ca`), 2026-12-31.
Earlier 0.10.0 changes (`ci-browser-matrix` #46, `container-install-smoke`
#45, `seam-template-doc-wording`, `email-metadata`, `opt-in-path-redaction`,
`strip-ansi-cr-fast-path`, `incident-panel-density` #43) are complete. This
change is last in the agreed 0.10.0 order.

## Task 1.1 — Measured pre-change baseline

Recorded in [`baseline-evidence.md`](baseline-evidence.md) from the post-#43
tree at HEAD `4cc58ca` (read-only measurement): clean tracked tree (only the
untracked contract folder `openspec/changes/report-filter-print-polish/`),
`REPORT_CSS` 46,298 B / `0bba59d6…`, `CLIENT_SCRIPT` 17,492 B / `c1800e45…`,
`BASELINE_SCRIPT` 3,353 B, `BASELINE_CSS` 1,350 B, parity `report.sha256`
`01e91040…`, bundle baselines/ceilings cli 511,479/521,708 and index
438,683/447,456, declaration manifest `13e5e7d1…`, declaration/dist/tarball
counts 83/90/106, public declaration hashes, 232 catalog keys / 21 `client.*`
keys, and a passing `test/tooling/build-parity.test.ts` run (11 tests).

## Task 1.2 — PIR + DXR verdicts and maintainer spec approval

### PIR (Parity & Vision)

- Initial verdict: **FAIL** with 2 blockers, both fixed in the spec before
  code:
  1. The slowest-scenarios requirement sentence "without the option no slowest
     markup/CSS is emitted" contradicted the shared `REPORT_CSS`
     `.slowestItem` print selector (shared CSS ships in every report). Fixed to
     "no slowest markup or option-specific CSS; shared report-shell CSS changes
     incl `.slowestItem` print selector are part of `REPORT_CSS` in every
     report and re-pin default report bytes".
  2. Stale hardcoded 0.9.2 baseline/declaration/count/hash literals after
     sibling changes landed. Fixed to measured pre-change baseline wording
     (the tree at implementation start after #43); 0.9.2 values marked
     historical/indicative only.
- Spec fixer applied the blockers; blind re-review: **PASS**, no blockers.
- Non-blocking checks verified at review time:
  - historical 0.9.2/pre-#43 `REPORT_CSS` 46,074 B; the post-#43 measured
    baseline is 46,298 B (`baseline-evidence.md`);
  - `CLIENT_SCRIPT` 17,492 B / `68d10a20…` (pre-#43 hash reference; the
    post-#43 measured baseline is `c1800e45…` per `baseline-evidence.md`);
  - `.tagFilter select` already has `max-width: 100%; min-width: 0`
    (`src/render/report.css`), so no tag-filter CSS change is needed;
  - old strings present before the change: `Executed scenarios only.`
    (`details.matrixHint`) and `{count} MB` (`format.megabytes`);
  - `format.megabytes` is report-only (email and CI do not use it), so the
    `MiB` rename stays inside the report shell;
  - German plurals already agree (`triage.lead` noun on `total`/verb on `need`;
    `format.passedOfAttempted` noun on `attempted`);
  - binary MiB arithmetic (`MIB = 1024 * 1024`, 1 MiB threshold, one-decimal
    formatting) is factually correct; CLI `MB` wording stays untouched;
  - no over-promise; parity/vision acceptable.

### DXR (Developer Experience & Integration)

- Final verdict: **PASS** after fixer.
- Initial verdict: **FAIL** with 2 blockers, both fixed in the contract:
  1. `.counts`, `.featureCounts` and `.sourceCounts` lacked
     `overflow-wrap: anywhere` (only `.triageCounts` had it), so NBSP-joined
     German status labels such as `1 Fehlgeschlagen` could overflow at
     320 px / 200 % text. Fixed by adding the grouped
     `overflow-wrap:anywhere` rule for `.counts`, `.featureCounts`,
     `.sourceCounts`, `.triageCounts`, adding test assertions for those
     containers, removing the "no CSS change" claim and updating the expected
     CSS delta (`REPORT_CSS` re-pin).
  2. Hardcoded 0.9.2 declaration/pin literals collided with sibling change
     ordering. Fixed to measured pre-change baseline wording and ordering:
     #42 runs last after #43 (#43 before #42, never concurrent).
- Non-blocking findings applied:
  - updated the old matrix hint assertion at
    `test/render/render-report.test.ts:214`
    (`expect(html).toContain('Executed scenarios only.');` -> new
    reported-results hint in Slice C);
  - added `DESIGN.md` to the documentation tasks (task 5.3) to record measured
    `CLIENT_SCRIPT`/`REPORT_CSS` sizes/facts and count-label/`MiB` notes.
- Verified integration seams and pin surface:
  - `CLIENT_SCRIPT` 17,492 B at review time (post-#43 measured baseline also
    17,492 B, 7 B headroom to the unchanged strict `< 17,500 B` cap);
  - `REPORT_CSS` 46,074 B at review time (pre-#43/historical; post-#43 measured
    baseline 46,298 B per `baseline-evidence.md`);
  - 20 report characterization hashes (9 fixture rows + 1 default two-run
    Trends row + 10 option rows; the 21st hash is summary-minus-example and
    stays unchanged);
  - `.tagFilter select` styles already present (`max-width:100%;min-width:0`);
  - `format.megabytes` is report-only (`src/render/format.ts` size labels);
  - exact pin files exist: `test/helpers/asset-pins.ts`,
    `test/render/render-characterization.test.ts`,
    `test/fixtures/build/parity.json`, `test/tooling/build-parity.test.ts`,
    `test/report/display-uri-hardening-s9.test.ts`, the two golden HTML
    snapshots and the CLI/PDF/logo/third-party/CI-parity report hash pins.

### Explicit maintainer spec approval

- OpenChamber user card **`spec-approval-010`** on **2026-12-28**: picked
  **"Alle 8 Specs freigeben (Empfohlen)"**. The approval covers all eight
  0.10.0 contracts, including `report-filter-print-polish` (#42), and its
  product decisions:
  1. Keep the native tag `<select>` and `?tag=` state/option values; client
     `syncUrl()` sets `tagFilter.title` to the full active tag (empty when no
     tag is active), with behavior-preserving compaction in the same
     tag-filter path to stay under the unchanged 17,500 B `CLIENT_SCRIPT` cap.
  2. Add a slowest-scoped marker (`.slowestItem`) and include it in the
     existing print `break-inside: avoid` selector list; ordinary triage rows
     unchanged, no screen `REPORT_CSS` rule.
  3. Details matrix hint new English
     `Only scenarios with results. Scroll for all status columns.` and German
     `Nur Szenarien mit Ergebnissen. Für alle Statusspalten scrollen.`
  4. Join count and status label with NBSP (U+00A0) in count containers and add
     grouped `overflow-wrap:anywhere` for `.counts`, `.featureCounts`,
     `.sourceCounts`, `.triageCounts`; counts/sorting/data unchanged.
  5. Label binary 1024² report size values `MiB` in both locales in the report
     (`format.megabytes`); CLI options/caps/thresholds/warnings keep `MB`.
  6. English plural grammar: `triage.lead` noun agrees with `total` and verb
     with `need`; `format.passedOfAttempted` noun agrees with `attempted`;
     German values stay unchanged.
  7. Re-pin only the intentionally changed report bytes/pins against the
     measured post-#43 baseline; declarations, summary, CI, email, history,
     manifest, capabilities, help and version stay byte-identical.
  8. No new dependency, no new key/cap raise, no refactor, no #43 work.
- Approval status: **APPROVED (2026-12-28)**. The approval precedes every
  production test edit in this change.

### Validation recorded before any test edit

- `openspec validate report-filter-print-polish --strict`: exit 0,
  `Change 'report-filter-print-polish' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, **10 passed / 0 failed (10 items)**
  (same 16 pre-existing long-requirement warnings as baseline).

Tasks 1.1 and 1.2 are complete.
