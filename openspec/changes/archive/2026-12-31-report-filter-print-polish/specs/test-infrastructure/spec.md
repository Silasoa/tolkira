# Spec Delta

## ADDED Requirements

### Requirement: Keep declarations and machine outputs unchanged on report polish

Relative to the measured post-#43 pre-change baseline, public and internal declarations, JSON summary, CI, email, history, manifest, capabilities, help and version output SHALL stay byte-identical. `npm run parity:update` SHALL change only report bytes, bundle baselines/ceilings and the baseline label after inspection; declaration hashes, `declarationCount`, `distEntries`, `tarballEntries` and public declaration hashes SHALL equal that baseline, and no assertion or guard SHALL be weakened.

#### Scenario: Unchanged surfaces

- **WHEN** build outputs before and after the change are compared
- **THEN** every `dist/**/*.d.ts` and `.d.cts` hash and the declaration manifest, `declarationCount`, `distEntries`, `tarballEntries` and the three public declaration hashes are byte-identical
- **AND** JSON summary, CI, email, history, manifest, capabilities, help and version output are byte-identical
- **AND** only report HTML and the measured `dist/cli.js`/`dist/index.js` bundle sizes differ

#### Scenario: Guarded parity update

- **WHEN** `npm run build` then `npm run parity:update -- "--baseline=report-filter-print-polish over incident density on 0.9.2 release on 0.9.1 on 0.9.0 baseline 2b57000"` runs
- **THEN** the pre-update public declaration hashes, declaration manifest hash, report fixture/title and dist/tarball counts are recorded and verified unchanged after the update, except the deliberately changed `report.sha256`, bundle `preChangeBytes`/`ceilingBytes` and `baseline` label
- **AND** `test/tooling/build-parity.test.ts` gets the new `EXPECTED_REPORT_SHA256` and measured `expectedPreChangeBytes` while `EXPECTED_MANIFEST_SHA256`, `EXPECTED_PUBLIC_HASHES` and the counts stay equal to the measured pre-change baseline
- **AND** `test/report/display-uri-hardening-s9.test.ts` gets the new report prefix and bundle ceilings while its declaration manifest and public hashes stay equal to the measured pre-change baseline
- **AND** `test/fixtures/build/parity.json` keeps both `2b57000` and `0.9.0` in its `baseline` string

### Requirement: Re-pin intentional report bytes in one inspected pass

The intentional report byte change SHALL re-pin the canonical characterization hashes, both golden HTML snapshots, `test/helpers/asset-pins.ts`, all CLI/PDF/logo/third-party/CI-parity report SHA pins and the build-parity report hash in one change step. Each changed pin SHALL name its inspected cause; unchanged pins stay untouched, and no assertion, fixture guard or byte check SHALL be removed, skipped or loosened. The client bundle SHALL stay under 17,500 B.

#### Scenario: Inspected re-pin

- **WHEN** the changed hashes and golden files are re-pinned
- **THEN** every diff is explained by the shared `REPORT_CSS` slowest print rule or count-container `overflow-wrap` rule, the updated catalog copy, the count-label separator, the client tag-title sync or the slowest-row class
- **AND** unchanged pins stay byte-identical relative to the measured pre-change baseline: the summary-minus-example hash, static incident fragment, locale shell CSS, `BASELINE_CSS`/`BASELINE_SCRIPT`, and summary/CI/email/history/manifest hashes
- **AND** no pin is dropped, skipped or weakened

#### Scenario: Browser and print evidence

- **WHEN** the focused unit/e2e tests run on Chromium, Firefox and WebKit
- **THEN** at 320 px and 200 % text zoom the tag select stays in bounds with the full active tag in `title` and native value, count/status pairs do not split, count containers (`.counts`, `.featureCounts`, `.sourceCounts`, `.triageCounts`) wrap without overflow, and no page overflow appears
- **AND** a slowest row has computed `break-inside: avoid` in print media while ordinary triage rows stay unchanged
- **AND** the assertions fail on the pre-change behavior

#### Scenario: Budget and asset regeneration

- **WHEN** `npm run assets` and the client/CSS guard tests run
- **THEN** `CLIENT_SCRIPT` stays under 17,500 B with the tag-title sync included, `BASELINE_SCRIPT` stays at most 6,000 B, and no cap is raised
- **AND** `REPORT_CSS` and `CLIENT_SCRIPT` SHA pins in `test/helpers/asset-pins.ts` are re-pinned to the measured regenerated assets
- **AND** `npm run hygiene` and `npm run check` stay green
