# Spec Delta

## ADDED Requirements

### Requirement: Keep diagnostic excerpts code-point-safe

Validation errors for unexpected values SHALL quote the value through the
shared single-line JSON-quoted excerpt, capped at 40 Unicode code points with
`…` only when longer. Exactly 40 code points SHALL render unchanged. Truncation
SHALL NOT split a surrogate pair or emit a lone surrogate or its `\uXXXX`
escape; the cap counts code points, not UTF-16 code units or grapheme clusters.
Short and ASCII error bytes SHALL stay unchanged.

#### Scenario: Short and exact-40 values

- **WHEN** an invalid history limit or unsupported schema version is a short
  value such as `10`, `NaN` or `3`, or a JSON-quoted string of exactly 40
  Unicode code points (ASCII, accented BMP or astral emoji)
- **THEN** the error quotes the value unchanged with no ellipsis
- **AND** the existing ASCII error bytes (for example
  `Invalid history limit "10". Use an integer from 1 to 365.` and
  `unsupported schema version "3"`) stay unchanged

#### Scenario: Over-40 and surrogate boundary

- **WHEN** a quoted value has more than 40 code points, including 39 `a`
  characters followed by an emoji and trailing text, or 200 emoji
- **THEN** the excerpt contains the first 40 code points followed by `…` inside
  the JSON quotes
- **AND** the surrogate pair at the boundary is kept whole and no lone
  surrogate, `\uXXXX` surrogate escape or replacement character (U+FFFD)
  appears
- **AND** 41 ASCII characters render their first 40 characters plus `…`

#### Scenario: Multi-code-point grapheme at the boundary

- **WHEN** the 40th code point falls inside a multi-code-point grapheme such as
  a base letter plus combining mark
- **THEN** the excerpt cuts between code points without splitting a surrogate
  pair, and the result remains valid UTF-16 text
