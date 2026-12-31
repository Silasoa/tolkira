# Spec Delta

## MODIFIED Requirements

### Requirement: Localize the email summary

The email SHALL use the active locale catalog for its subject, heading, status labels, counts, pass-rate percentage and note, duration, failed-scenario labels, report note and metadata label. It SHALL set `lang`/`dir` and format numbers, percentages, durations and dates. English digits SHALL be grouped and durations SHALL use a short human form. The default title, test data and metadata SHALL render verbatim after sanitization/escaping; the CLI, JSON and CI text SHALL stay English.

#### Scenario: German email

- **WHEN** `--email summary.html --locale de` is used
- **THEN** the email labels, counts, pass rate, duration and report note are
  German
- **AND** `lang="de"` and the German number/date formats are used
- **AND** the report note uses `Vollständiger Bericht` and no English fallback
- **WHEN** `--email summary.html --locale de --email-meta --meta Branch=main`
  is used
- **THEN** the metadata block heading is `Metadaten`
- **AND** the key `Branch` and value `main` render verbatim

#### Scenario: English email

- **WHEN** the email is generated without `--locale`
- **THEN** the email is English
- **AND** its digits are grouped and its durations use a short human form
- **WHEN** `--email summary.html --email-meta --meta Branch=main` is used
- **THEN** the metadata block heading is `Metadata`

#### Scenario: Test data and title

- **WHEN** a German email contains an English feature name or the default
  `Tolkira report` title
- **THEN** both render verbatim
- **AND** only the chrome text is translated
- **AND** metadata keys and values render verbatim after sanitization and
  escaping, never translated

#### Scenario: Hostile translation and data

- **WHEN** a catalog value or test name contains markup
- **THEN** the email shows the literal text
- **AND** no markup or attribute is created
- **WHEN** metadata keys or values contain markup
- **THEN** they render as escaped literal text with no markup or attribute

#### Scenario: Metadata label catalog key

- **WHEN** the English and German catalogs are validated
- **THEN** `email.metadataLabel` is `Metadata` in English with a non-empty
  description and `Metadaten` in German
- **AND** the key is sorted and present in both catalogs with no placeholders
- **AND** `npm run i18n:check` and the email catalog parity test pass
- **AND** JSON summary, CI text, CLI output and non-email outputs stay English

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
  | `email.metadataLabel` | `Metadata` | `Metadaten` |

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

#### Scenario: Email metadata label

- **WHEN** `--email-meta --meta Branch=main` is used with `--locale de` and
  with the default English locale
- **THEN** the metadata block heading is `Metadaten` or `Metadata` respectively
- **AND** the metadata keys and values render verbatim after sanitization and
  escaping, not translated
- **AND** the label comes from `email.metadataLabel` in the active catalog

#### Scenario: Catalog validation and machine surfaces

- **WHEN** `npm run i18n:check` (24 tests) and catalog parity tests run after `npm run assets` regenerates `src/i18n/catalogs.ts`
- **THEN** every key exists in both catalogs with matching placeholders (`count`), active German plural categories (`one` and `other` only, with `other` present), sorted keys and no `=N`/`select`/HTML syntax
- **AND** the English `report.slowestNote` description is updated to document the count and singular/plural note, while the German value-only catalog stays value-only
- **AND** JSON summary, CI text, CLI and index bytes are identical across report locales
- **AND** `email.metadataLabel` is placeholder-free, sorted, described in
  English and present in German
