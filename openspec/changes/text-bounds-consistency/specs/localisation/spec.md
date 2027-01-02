# Spec Delta

## MODIFIED Requirements

### Requirement: Resolve the locale deterministically

The CLI SHALL accept `--locale <tag>`; the render API SHALL accept `locale`. Default `en`; exact then primary-subtag matching (`de-AT` -> `de`). Unknown/empty tags SHALL exit 2 (API/email throw) naming supported locales. Rejected tags SHALL be echoed single-line sanitized (controls, bidi and line breaks removed or collapsed, trimmed), capped at 40 Unicode code points without splitting a surrogate pair, or `(empty)`. Ordinary ASCII unsupported tags keep error bytes. No host detection or switcher.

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
- **AND** `fr` reports `Unsupported locale "fr". Supported locales: en, de.`

#### Scenario: Rejected locale tag sanitization and cap

- **WHEN** `resolveLocale`, the CLI, `renderEmail` or the render API rejects a
  tag containing 7-bit or 8-bit CSI/OSC escapes, C0/C1 controls, DEL, CR/LF,
  bidi marks (for example U+202E), U+2028/U+2029 or leading/trailing whitespace
- **THEN** the error message contains no raw escape sequence, C0/C1/DEL
  control, bidi mark or line break, and the sanitized tag is trimmed and
  single-line
- **AND** `fr` + U+009B + `31m` + U+202E + `X` is reported as `frX`
- **AND** a tag that sanitizes to empty reports `(empty)`
- **WHEN** the rejected tag has exactly 40 Unicode code points (including
  astral emoji)
- **THEN** it is echoed unchanged with no ellipsis; more than 40 code points is
  cut to the first 40 code points without an ellipsis or a split surrogate pair
- **AND** no lone surrogate or U+FFFD appears
- **AND** an ordinary ASCII unsupported tag keeps its exact existing error
  bytes

#### Scenario: No implicit detection

- **WHEN** the process or browser locale is German and no option is given
- **THEN** the report stays English
- **AND** identical input produces identical bytes
