# Spec Delta

## MODIFIED Requirements

### Requirement: List the failed scenarios

The email SHALL list failed scenarios in summary order (first five by default) with feature, scenario, status, duration and a localized further-failures count; long text and the heading wrap anywhere. Feature and scenario names SHALL cap at 200 Unicode code points without splitting a surrogate pair, exactly 200 unchanged. `--email-limit <n>` (needs `--email`; 1-50, default 5) and `maxFailed` share that validated cap; it adds no default-email bytes. Typical summaries stay under 100 KB.

#### Scenario: Default five and configurable cap

- **WHEN** an email has 8 failed scenarios and no limit option is used
- **THEN** it lists the first 5 in summary order and states 3 more failed
  scenarios
- **WHEN** `--email-limit 3` or `maxFailed: 3` is used
- **THEN** it lists the first 3 and states 5 more
- **WHEN** `--email-limit 50` or `maxFailed: 50` is used on 50 failures with
  typical names
- **THEN** all 50 rows are listed, no "more" sentence appears, and the file
  stays under 100 KB
- **AND** typical names stay under 100 KB while escape-heavy names or messages
  can exceed it

#### Scenario: Validation

- **WHEN** `--email-limit 0`, `51`, `01`, `1.5`, non-numeric or
  `--email-limit 3` without `--email` is used
- **THEN** the CLI exits 2 naming the option and writes no file
- **WHEN** the API receives an invalid `maxFailed`
- **THEN** `renderEmail` throws a clear error naming `maxFailed`

#### Scenario: Further failures

- **WHEN** more scenarios failed than the configured cap
- **THEN** the email lists the first `maxFailed` in summary order and
  summarizes the rest as a count
- **AND** the rest count uses the localized plural for the active locale

#### Scenario: Non-passing without failures

- **WHEN** a run has no failed scenarios but the status is undefined, pending or
  unknown
- **THEN** the email shows that status
- **AND** it does not call the run successful

#### Scenario: Hostile names

- **WHEN** a feature or scenario name contains markup
- **THEN** the email shows the literal text
- **AND** no markup or attribute is created

#### Scenario: Displayed name code-point cap

- **WHEN** a listed failed scenario has a feature or scenario name with exactly
  200 Unicode code points (ASCII, accented BMP or astral emoji)
- **THEN** the email renders the name unchanged with no ellipsis
- **WHEN** a displayed feature or scenario name has more than 200 code points,
  including a surrogate pair at the 200-code-point boundary (for example 198
  ASCII characters, one emoji and `zz`, or 200 emoji plus a tail)
- **THEN** it renders at most 200 Unicode code points: the first 199 code
  points followed by `…`, without splitting a surrogate pair
- **AND** no replacement character (U+FFFD) or lone surrogate appears
- **AND** a multi-code-point grapheme (for example a ZWJ emoji sequence or
  combining mark at the boundary) may be split between code points because the
  cap counts Unicode code points, not grapheme clusters

#### Scenario: Failed heading wraps at narrow widths

- **WHEN** a German email with failed scenarios is opened at 320 px and 200 %
  text under DejaVu/Linux-like wide glyph metrics
- **THEN** the failed-scenario heading wraps inside the email card (the word
  `Fehlgeschlagene` breaks internally) without horizontal document overflow
- **AND** the listed failed rows, counts and report note remain visible
  unchanged

### Requirement: Name the full report without a server

With `--out`, the email SHALL name the report basename and state that it is attached or shared separately. Without `--out`, it SHALL say no full report is attached. It SHALL contain no remote URL, tracking pixel, external font, stylesheet, script or image, use an inline system font stack, wrap long text and cap displayed names at 200 Unicode code points (the first 199 code points plus `…` only when longer) without splitting a surrogate pair. A standard summary SHOULD stay under 100 KB.

#### Scenario: Report reference

- **WHEN** `--out reports/run.html` is used
- **THEN** the email names `run.html`
- **AND** no local directory path or remote URL is included

#### Scenario: Report name code-point cap

- **WHEN** the report basename has exactly 200 Unicode code points (ASCII,
  accented BMP or astral emoji)
- **THEN** the report note renders it unchanged with no ellipsis
- **WHEN** the report basename has more than 200 code points, including 198
  ASCII characters, one emoji and a tail
- **THEN** the note renders the first 199 code points followed by `…` without
  splitting a surrogate pair
- **AND** no replacement character (U+FFFD) or lone surrogate appears
- **AND** a multi-code-point grapheme at the boundary may be split between code
  points

#### Scenario: No remote assets

- **WHEN** the email is opened offline
- **THEN** it renders with inline styles only
- **AND** it makes no request
- **AND** a standard summary stays under 100 KB
