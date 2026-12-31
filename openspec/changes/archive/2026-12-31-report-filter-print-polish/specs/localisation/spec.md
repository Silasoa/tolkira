# Spec Delta

## ADDED Requirements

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
