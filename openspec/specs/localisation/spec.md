# localisation Specification

## Purpose

The localisation capability defines how the report UI is translated: the ICU
JSON catalog format and its validation, deterministic per-build locale
selection with fallback, locale-sensitive number/date formatting, the
server/client message split, and the single-file and offline budgets.

## Requirements

### Requirement: Render report text from a locale catalog

The report UI SHALL render visible and accessibility strings from the active
locale catalog. Test data, Gherkin keywords, tags, doc strings, tables, error
text, attachment names, metadata and URIs SHALL render verbatim. CLI usage,
errors, the JSON summary and CI text SHALL stay English.

#### Scenario: German shell

- **WHEN** a report is generated with `--locale de`
- **THEN** the tabs, toolbar, filters, buttons, empty states, footer and
  accessibility labels are German
- **AND** the feature, scenario, step, tag, doc-string and attachment text is
  unchanged from the input

#### Scenario: Machine surfaces stay English

- **WHEN** `--locale de` is used with `--json` or `--ci`
- **THEN** the summary keys and values, the CI text and the exit codes are
  byte-identical to the English run
- **AND** the report is the only localized artifact

### Requirement: Store messages in ICU JSON catalogs

Catalogs SHALL be ICU MessageFormat JSON, one flat file per locale under
`src/i18n/locales/`, with sorted dotted keys. The English catalog SHALL carry a
description per message; other locales SHALL be value-only. Messages SHALL be
full sentences with placeholders, not concatenated fragments.

#### Scenario: Catalog shape

- **WHEN** a locale is added
- **THEN** it has one JSON file with the same keys as English
- **AND** every English entry has a description
- **AND** a plural message contains an `other` branch

#### Scenario: Full sentence

- **WHEN** a count or name is inserted
- **THEN** the catalog value is one complete sentence with `{placeholders}`
- **AND** no code concatenates a translated fragment with another

### Requirement: Keep the formatter and client subset small

The server formatter SHALL support placeholder interpolation and plural with
`#` and `other`. It SHALL NOT support select, nested plural/select or HTML. The
client SHALL support interpolation and `one`/`other` only and SHALL NOT import
the server formatter or any catalog.

#### Scenario: Unsupported syntax

- **WHEN** a message contains select, nested branches or HTML
- **THEN** the catalog check fails with the file and key
- **AND** the message is not shipped

#### Scenario: Client stays catalog-free

- **WHEN** the client bundle is built
- **THEN** it contains no German catalog and no server formatter
- **AND** it stays under 17,500 bytes

### Requirement: Keep machine identifiers untranslated

Status identifiers, `data-*` values, CSS classes, URL state, summary keys and
values, CLI commands and the default brand title SHALL stay English. Only
visible labels and accessibility text SHALL be translated.

#### Scenario: German URL state

- **WHEN** a German report is filtered by `?hide=passed` and reloaded
- **THEN** the same scenarios are hidden
- **AND** the visible filter label is German

#### Scenario: Default title and history

- **WHEN** a German report is generated without `--title`
- **THEN** the title stays `Tolkira report`
- **AND** the history id and summary are unchanged
- **AND** `--title` still overrides the title

### Requirement: Resolve the locale deterministically

The CLI SHALL accept `--locale <tag>`; the render API SHALL accept a `locale`
option. The default SHALL be `en`. Matching SHALL be exact, then by primary
subtag (`de-AT` -> `de`). An unknown or empty tag SHALL exit 2 with the supported
list. There SHALL be no host auto-detection and no in-report switcher.

#### Scenario: Default and German

- **WHEN** no locale is given
- **THEN** the report is English
- **WHEN** `--locale de` is given
- **THEN** the report is German
- **AND** `<html lang="de" dir="ltr">` is set

#### Scenario: Regional fallback

- **WHEN** `--locale de-AT` is given
- **THEN** the German catalog is used
- **AND** the report records `lang="de-AT"`

#### Scenario: Unsupported locale

- **WHEN** `--locale fr` or `--locale ''` is given
- **THEN** the CLI exits 2 and names the supported locales
- **AND** nothing is written

#### Scenario: No implicit detection

- **WHEN** the process or browser locale is German and no option is given
- **THEN** the report stays English
- **AND** identical input produces identical bytes

### Requirement: Validate catalogs and fall back safely

Validation SHALL enforce key parity, placeholder equality, the active locale's
plural categories, non-empty values and `other` for every plural. A missing key
SHALL fall back to English, then to the key. A missing plural category SHALL use
`other`. The shipped German catalog SHALL be complete.

#### Scenario: Missing key

- **WHEN** a key exists in English but not in the active locale
- **THEN** the English value renders
- **AND** a validation test reports the missing key

#### Scenario: Missing plural category

- **WHEN** a count resolves to a category the locale does not define
- **THEN** the `other` branch renders

#### Scenario: Broken catalog

- **WHEN** a placeholder differs, a value is empty, a plural lacks `other`, or
  the keys differ
- **THEN** the catalog check fails with the file and key
- **AND** the report build does not ship the broken catalog

### Requirement: Format locale-sensitive values

Non-English locales SHALL format numbers, percentages, durations and dates with
native `Intl` and UTC. English SHALL keep the existing helpers and output.
Counts used for sorting, data attributes or the summary SHALL stay numeric.
German percentages and durations SHALL use the `Intl` output, including its
no-break space.

#### Scenario: German numbers and dates

- **WHEN** a German report shows a count, percentage, duration and recorded
  time
- **THEN** it uses German separators, a German date order and the locale's
  percent spacing
- **AND** the Trends table still sorts by the numeric value

#### Scenario: English unchanged

- **WHEN** an English report is generated
- **THEN** its visible numbers, percentages, durations and dates match the
  previous output
- **AND** only `dir="ltr"`, the client-message block, the client script and its
  CSP hash differ

### Requirement: Keep the report single-file and offline

Only the active locale's client messages SHALL be embedded. No catalog SHALL
enter the client bundle, and no request SHALL leave the page. The smallest
localized report SHALL add at most 10 KB over its English counterpart.

#### Scenario: No network

- **WHEN** the German report is opened with the network disabled
- **THEN** every label, filter and empty state works
- **AND** no request is made

#### Scenario: Size and client budget

- **WHEN** the smallest German report is compared with the English report
- **THEN** the difference is at most 10 KB
- **AND** the generated client bundle stays under 17,500 bytes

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

### Requirement: Localize the PDF through the report

The PDF SHALL use the report's resolved locale for text, numbers, percentages,
durations and dates; it SHALL NOT add a PDF-specific catalog key. The default
title and test data SHALL render verbatim; the CLI, JSON and CI text SHALL stay
English.

#### Scenario: German PDF

- **WHEN** `--pdf run.pdf --locale de` is used
- **THEN** the PDF labels, counts, pass rate, duration and dates are German
- **AND** the report title and test data are unchanged

#### Scenario: English PDF

- **WHEN** no locale is given
- **THEN** the PDF is English
- **AND** no catalog key is added for the PDF

### Requirement: Format byte counts from numeric parameters

The render paths that render a byte count through `format.bytes` SHALL pass the
numeric count, not a pre-formatted string, so a target catalog can add a plural
branch to that key and the formatter can select its category. The byte-count
text SHALL stay the same for the default English and German catalogs; the German
narrow layout change is separate.

#### Scenario: Plural byte branch

- **WHEN** a target catalog defines `format.bytes` with a plural branch and a
  report renders an English or German byte count
- **THEN** the formatter selects the branch from the numeric count
- **AND** the `one` and `other` categories are selected by the count
- **AND** a grouped German string is never parsed as a number

#### Scenario: Unchanged byte-count text

- **WHEN** the default English or German catalog renders a byte-count message
- **THEN** its text is the same as before this change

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

### Requirement: Format report sizes in binary MiB

Report shell size labels SHALL use the binary unit `MiB` for 1024² arithmetic. `format.megabytes` SHALL render `{count} MiB` in English and German with the existing one-decimal locale-formatted count, non-breaking space before the unit, and 1 MiB threshold; exact-byte text and `format.bytes` SHALL stay unchanged. CLI options, caps, thresholds and warning text SHALL keep their existing `MB` wording, and the catalog SHALL keep key parity, sorted keys and an updated English description.

#### Scenario: Binary unit label

- **WHEN** a report size or attachment size of at least 1 MiB renders in English or German
- **THEN** the value uses the active locale's decimal separator with `MiB` as the unit
- **AND** the number and `MiB` stay on one line with a non-breaking space
- **AND** `1048576` bytes renders as `1048576 bytes (1.0 MiB)` in English and `1.048.576 Byte (1,0 MiB)` in German

#### Scenario: Exact bytes and threshold unchanged

- **WHEN** a report or attachment size is below 1 MiB
- **THEN** the size shows exact byte text with no `MiB` or `MB` suffix
- **AND** the 1 MiB threshold and one-decimal rounding are unchanged

#### Scenario: CLI wording stays MB

- **WHEN** `--max-size`, attachment caps, logo size errors, early input warnings or PDF warnings run
- **THEN** their existing `MB` wording and bytes are unchanged
- **AND** no CLI test pin changes for the unit rename

#### Scenario: Catalog validation

- **WHEN** `npm run assets` regenerates `src/i18n/catalogs.ts` and `npm run i18n:check` runs
- **THEN** `format.megabytes` is `{count} MiB` in both catalogs with an updated English description
- **AND** keys, placeholders, sort order and plural categories stay valid with no new catalog key

### Requirement: Use English plural grammar and reported-results wording

English messages SHALL use ICU plural branches: `triage.lead` SHALL agree the scenario noun with `{total}` and the verb with `{need}`; `format.passedOfAttempted` SHALL agree the attempted noun with `{attempted}`. German values stay unchanged. `details.matrixHint` SHALL read `Only scenarios with results. Scroll for all status columns.` in English and `Nur Szenarien mit Ergebnissen. Für alle Statusspalten scrollen.` in German. No key or placeholder SHALL be added or removed.

#### Scenario: Triage lead decision table

- **WHEN** the English triage lead renders for `(need, total)` of `(1, 1)`, `(1, 2)`, `(2, 2)` and `(2, 3)`
- **THEN** it reads `1 of 1 scenario needs attention.`, `1 of 2 scenarios needs attention.`, `2 of 2 scenarios need attention.` and `2 of 3 scenarios need attention.`
- **AND** the German catalog keeps its existing branches and strings, including `1 von 1 Szenario braucht Aufmerksamkeit.` and `1 von 2 Szenarien braucht Aufmerksamkeit.`

#### Scenario: Health ratio decision table

- **WHEN** the English screen-reader pass sentence renders for `(passed, attempted)` of `(0, 1)`, `(1, 1)`, `(1, 2)` and `(2, 2)`
- **THEN** it reads `0 of 1 attempted scenario passed`, `1 of 1 attempted scenario passed`, `1 of 2 attempted scenarios passed` and `2 of 2 attempted scenarios passed`
- **AND** the German catalog keeps its existing attempted-scenario plural value unchanged

#### Scenario: Matrix hint copy

- **WHEN** the Details matrix renders in English or German
- **THEN** the hint uses the exact reported-results copy for that locale
- **AND** `Executed scenarios only.` no longer appears
- **AND** the English descriptions for the changed keys are updated while German stays value-only

#### Scenario: Catalog validation and client keys

- **WHEN** `npm run assets` regenerates `src/i18n/catalogs.ts` and `npm run i18n:check` runs
- **THEN** key parity, placeholders, sorted keys, plural categories and English descriptions pass
- **AND** no key is added or removed, the `MessageKey` union is unchanged and the embedded `client.*` key count stays 21
- **AND** the non-breaking separator between counts and status labels is applied in render code, not in catalog copy
