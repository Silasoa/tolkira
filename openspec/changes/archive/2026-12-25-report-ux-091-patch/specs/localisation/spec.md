# Spec Delta

## MODIFIED Requirements

### Requirement: Localize the new report and email labels

The report and email SHALL render the new visible labels from the active locale catalog under the existing JSON catalog rules (sorted keys, English descriptions, German value parity, ICU syntax, no HTML/quotes violations). JSON summary keys/values, CLI output/errors, CI text and manifest/index content SHALL stay English. Test data SHALL render verbatim in every locale; no new locale, RTL layout, pseudo-locale or switcher is added.

#### Scenario: Required catalog label copy

- **WHEN** the English and German catalogs are validated
- **THEN** they include at least these keys with the stated copy:

  | Key | English | German |
  | --- | --- | --- |
  | `baseline.newFailuresList` | `New failures` | `Neue Fehler` |
  | `baseline.fixedList` | `Fixed` | `Behoben` |
  | `baseline.filterLabel` | `Baseline change` | `Baseline-Änderung` |
  | `baseline.filterAll` | `All` | `Alle` |
  | `baseline.filterNewFailures` | `New failures` | `Neue Fehler` |
  | `baseline.filterFixed` | `Fixed` | `Behoben` |
  | `baseline.filterChanged` | `Changed` | `Geändert` |
  | `report.slowestHeading` | `Slowest scenarios` | `Langsamste Szenarien` |
  | `report.slowestNote` | `Top {count} by scenario duration.` | `{count, plural, one {Das # langsamste Szenario nach Szenariodauer.} other {Die # langsamsten nach Szenariodauer.}}` (`{count}` is the number of rows actually shown, i.e. min(requested n, executed, non-skipped scenarios), not the requested n) |
  | `report.slowestList` | `Slowest scenarios` | `Langsamste Szenarien` |
  | `report.finalAttemptMeta` | `Final attempt` | `Letzter Versuch` |
  | `email.errorLabel` | `Error` | `Fehler` |

#### Scenario: English and German baseline labels

- **WHEN** a baseline report with named lists and the change filter is rendered
  in English and German
- **THEN** the headings and filter labels use the English/German catalog values
- **AND** the JSON keys and Markdown CI baseline content stay English
- **AND** test data is unchanged between locales

#### Scenario: Slowest panel and final-attempt label

- **WHEN** `--slowest 5` is used on a report with exactly one executed non-skipped scenario and `--locale de`
- **THEN** the slowest note renders `Das 1 langsamste Szenario nach Szenariodauer.` (never `Die 1 langsamsten ...`)
- **WHEN** `--slowest 3` is used on a retried scenario report with two executed non-skipped scenarios and `--locale de`
- **THEN** the slowest heading, note and accessible label are German with the shown-row count interpolated (`Die 2 langsamsten nach Szenariodauer.`, not the requested 3)
- **WHEN** `--slowest 3` is used with one executed non-skipped scenario and English locale
- **THEN** the note renders `Top 1 by scenario duration.` (English copy unchanged)
- **AND** the retried scenario metadata shows `Letzter Versuch` and an English report uses `Final attempt`

#### Scenario: Email error snippet label

- **WHEN** `--email-errors` is used with `--locale de` and English
- **THEN** the snippet label is `Fehler` or `Error` respectively
- **AND** the failure text itself renders escaped verbatim

#### Scenario: Catalog validation and machine surfaces

- **WHEN** `npm run i18n:check` (24 tests) and catalog parity tests run after `npm run assets` regenerates `src/i18n/catalogs.ts`
- **THEN** every key exists in both catalogs with matching placeholders (`count`), active German plural categories (`one` and `other` only, with `other` present), sorted keys and no `=N`/`select`/HTML syntax
- **AND** the English `report.slowestNote` description is updated to document the count and singular/plural note, while the German value-only catalog stays value-only
- **AND** JSON summary, CI text, CLI and index bytes are identical across report locales
