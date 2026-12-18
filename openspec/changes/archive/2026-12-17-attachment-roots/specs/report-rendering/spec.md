# Spec Delta

## ADDED Requirements

### Requirement: Show configured-root skips through the existing notice

When explicit roots skip final-attempt path attachments, the HTML report SHALL
show them through the existing run-level and per-scenario skipped-attachment
notices with their existing reasons, including the localized
`outside the allowed roots` reason. It SHALL add no markup, CSS, catalog key or
client bytes.

#### Scenario: Out-of-root attachment notice

- **WHEN** a final-attempt attachment is skipped because its target is outside
  every configured root
- **THEN** the scenario detail shows the existing notice and an entry naming
  the sanitized attachment and the reason `outside the allowed roots`
- **AND** the run-level skipped-attachment notice shows the count
- **AND** the notice is present in print and static forms

#### Scenario: No report byte change when all read attachments lie in both root sets

- **WHEN** every path attachment resolves inside both the explicit roots and the
  default roots, so both the explicit-roots run and the default-roots run read
  the same attachment set
- **THEN** the report HTML bytes equal the same run using the default roots
- **AND** no new markup, style, catalog key or client script is present

#### Scenario: Different root sets change only attachments and skip notices

- **WHEN** an explicit-roots run reads a different attachment set than the
  default-roots run
- **THEN** only the embedded attachments and the existing skip notices differ

### Requirement: Never render configured root paths

The HTML report and its search data SHALL NOT render, embed or persist
configured root paths introduced by this option. This option SHALL introduce no
configured root paths into any output. Existing handling of producer-written
report text (B-068) is unchanged. Skip entries SHALL carry only sanitized
attachment names and existing reasons.

#### Scenario: Root path is not rendered

- **WHEN** an explicit configured root path is used and a skip occurs
- **THEN** the configured root path introduced by the option does not appear in
  the HTML or its search data
- **AND** only the sanitized attachment name and existing reason appear

### Requirement: Keep skipped-attachment accounting consistent under explicit roots

Outside-root skips under explicit roots SHALL keep existing accounting:
`skippedAttachments`, the HTML notice and manifest `warnings.skippedAttachments`
SHALL agree; summary attachment counts/bytes, CI text, email and history
aggregate totals SHALL include only embedded final attachments. Schemas SHALL
stay unchanged and SHALL contain no new skip or root field.

#### Scenario: Counts agree across surfaces

- **WHEN** a run with configured roots skips one final-attempt attachment
- **THEN** the HTML notice, the manifest `warnings.skippedAttachments` and the
  API's `skippedAttachments` report the same count
- **AND** the summary attachment counts/bytes exclude the skipped attachment
- **AND** the history aggregate excludes it and contains no root path

#### Scenario: No new machine fields

- **WHEN** a summary, manifest, email, CI text or history file is produced with
  configured roots
- **THEN** its schema version and keys are unchanged
- **AND** no configured root path, skipped-attachment name or new skip field is
  added to it
