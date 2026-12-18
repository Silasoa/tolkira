# Spec Delta

## MODIFIED Requirements

### Requirement: Preserve attachments safely

The adapter SHALL preserve inline Playwright attachments and SHALL embed path
attachments only when the resolved regular file stays inside an allowed root:
by default the input file's directory or the process working directory, or,
when explicit attachment roots are configured, only the configured roots.
Configured roots SHALL replace the default roots. It SHALL reject remote URLs
and SHALL apply the existing attachment size, media-type and total-byte limits.

#### Scenario: Inline body attachment

- **WHEN** a result has an attachment with a base64 `body`
- **THEN** the report contains a data attachment with its declared content type

#### Scenario: Safe path attachment

- **WHEN** an attachment path resolves to a regular file inside the input
  file's directory or the process working directory (default roots), or inside
  a configured attachment root when explicit roots are supplied
- **THEN** the file is embedded in the report

#### Scenario: Unsafe or missing path

- **WHEN** an attachment path is outside every allowed root, a symlink,
  missing or not a regular file
- **THEN** it is skipped
- **AND** the report still renders without reading that path

#### Scenario: Standard output

- **WHEN** a result has `stdout` or `stderr` entries
- **THEN** their text is preserved as text attachments
- **AND** buffer entries are decoded, not rendered as HTML

#### Scenario: Markdown error context

- **WHEN** an attachment has `text/markdown`
- **THEN** the report renders it as escaped readable text
- **AND** it is not offered only as a binary download

#### Scenario: Trace zips are skipped

- **WHEN** an attachment is a Playwright trace (`name: trace`,
  `contentType: application/zip`)
- **THEN** its body or path is not embedded
- **AND** it does not count towards the attachment budget
- **AND** an ordinary zip attachment is still handled normally

#### Scenario: Attachment limits

- **WHEN** an attachment exceeds the per-file or total limit
- **THEN** generation fails with a clear error
- **AND** no partial report is written

### Requirement: Count Playwright path attachments skipped outside the roots

The Playwright adapter SHALL count each path attachment it skips on the final
attempt (outside the allowed roots, missing, unreadable, not a regular file, or
non-local) once. It SHALL NOT count inline bodies, trace zips, earlier
attempts, or a relative path that resolves inside an allowed root through the
working-directory fallback. It SHALL expose the count; `generateReport` SHALL
sum the counts across inputs.

#### Scenario: Outside every root

- **WHEN** a final-attempt path attachment exists but its resolved target is
  outside every allowed root (the input file's folder and the working directory
  by default, or every configured attachment root when explicit roots are set)
- **THEN** the adapter counts it once with the reason `outside`
- **AND** it is not embedded

#### Scenario: Unavailable paths

- **WHEN** a final-attempt path is missing, a symlink, a non-regular file, a URL
  scheme, a UNC/device path or unreadable
- **THEN** it is skipped and counted once with its reason
- **AND** it is not embedded

#### Scenario: Working-directory fallback

- **WHEN** the default roots apply and a relative path misses the input file's
  folder but exists inside the working directory
- **THEN** it is embedded
- **AND** it is not counted

#### Scenario: Explicit roots with working-directory fallback

- **WHEN** explicit roots apply, a relative path misses the input file's folder
  but resolves through the working directory inside a configured root
- **THEN** it is embedded
- **AND** a candidate resolving only outside every configured root is counted
  with reason `outside`

#### Scenario: Inline body wins

- **WHEN** an attachment has a non-empty body and a path outside the roots
- **THEN** the body is embedded
- **AND** the path is not counted

#### Scenario: Trace and earlier attempts

- **WHEN** an attachment is a Playwright trace zip or belongs to an earlier
  attempt
- **THEN** it is not counted

#### Scenario: Multiple inputs

- **WHEN** two Playwright inputs each skip attachments
- **THEN** `generateReport` sums their counts into one notice
- **AND** an input included twice is counted once

## ADDED Requirements

### Requirement: Contain Playwright path attachments in configured roots

With explicit roots, the adapter SHALL accept a path attachment only when its
OS-resolved regular, non-symlink file target is contained in at least one
configured root using path-segment containment; a sibling sharing a path prefix
SHALL NOT count. Relative paths SHALL still resolve against the input folder
then cwd as lexically normalised `path.resolve` candidates, and absolute paths
as given, with containment checked after resolution on the candidate that is
read.

#### Scenario: Configured roots replace defaults

- **WHEN** explicit root `/assets` is configured and a final attachment points
  to a readable file under the input folder but outside `/assets`
- **THEN** the file is not read or embedded
- **AND** the attachment is skipped with reason `outside`

#### Scenario: Absolute and relative containment

- **WHEN** an attachment names an absolute or relative path whose real target
  is a regular non-symlink file inside a configured root
- **THEN** the file is embedded
- **AND** the same path spelling resolving outside every configured root is
  skipped with reason `outside`

#### Scenario: Segment boundary and dot-dot

- **WHEN** an attachment targets `/assets-other/image.png`,
  `/assets/../secret.png` or another path escaping the root through `..`
- **THEN** it is skipped with reason `outside`
- **AND** a path such as `/assets/sub/../image.png` that stays inside the root
  is embedded

### Requirement: Resolve symlinks and dot-dot under configured roots

Containment SHALL use the OS target after `realpath`: parent symlinks SHALL be
followed and checked; a symlink leaf SHALL be `not-regular` even inside a root;
a symlinked root SHALL resolve to its target directory. Relative candidates
SHALL be lexically normalised by `path.resolve` before `lstat`/`realpath`;
absolute candidates SHALL keep OS order, including `..` after a symlink.
Containment SHALL check the real target of the candidate read.

#### Scenario: Symlink root, parent and leaf

- **WHEN** a configured root is given through a symlink to a directory
- **THEN** it resolves to that target directory and files inside it are
  eligible
- **AND** a parent symlink resolving inside a root is allowed while one
  resolving outside is skipped as `outside`
- **AND** a symlink leaf is skipped as `not-regular` even when its target is
  inside the root

#### Scenario: Relative dot-dot is lexically normalised

- **WHEN** a relative attachment path uses `..` after a symlink component so
  the lexically normalised spelling and the OS-order target differ
- **THEN** the lexically normalised `path.resolve` candidate is the path passed
  to `lstat`/`realpath`; when it is an existing regular readable file it is
  read and its real target is checked for containment (allowed only inside a
  configured root, otherwise skipped as `outside`; a missing, non-regular or
  unreadable candidate keeps its existing `missing`/`not-regular`/`unreadable`
  reason)

#### Scenario: Absolute dot-dot follows OS order

- **WHEN** an absolute attachment path uses `..` after a symlink component
- **THEN** `realpath` follows OS resolution order, including after the symlink
- **AND** containment is checked on that real target against the configured
  roots

### Requirement: Reject non-local paths before root checks

URL schemes, UNC paths and device paths SHALL be rejected as `non-local` before
any filesystem access even when they spell inside a configured root. They SHALL
never be read and SHALL count once as `non-local`.

#### Scenario: Non-local path under a root

- **WHEN** an attachment path uses a URL scheme, UNC path or device path and
  would spell inside a configured root
- **THEN** it is rejected as `non-local` before any filesystem access
- **AND** it is never read

### Requirement: Keep skip behavior and limits under configured roots

Out-of-root, unreadable, missing, non-regular and non-local final attachments
SHALL be skipped without being read and SHALL NOT fail generation. The existing
reason precedence, one-count rule and attachment caps SHALL be unchanged.
Earlier-attempt evidence SHALL use the same roots and add no skip diagnostics;
final attachments keep budget order and caps still abort.

#### Scenario: Skip precedence and one count

- **WHEN** one attachment has multiple candidate spellings with different
  outcomes
- **THEN** the existing reason precedence and one-count-per-attachment rule
  apply unchanged
- **AND** the run's skipped count and reasons sum across inputs

#### Scenario: Caps still abort

- **WHEN** a path attachment inside an allowed root exceeds the per-file or
  total attachment cap
- **THEN** generation fails with the existing error and no partial report

#### Scenario: Earlier-attempt evidence bounded by roots

- **WHEN** a single-input Playwright run has an earlier-attempt image outside
  the configured roots
- **THEN** the image is omitted from the earlier-attempt block
- **AND** the earlier probe does not increase `skippedAttachments` or add skip
  diagnostics
- **AND** final attachments keep the existing budget and ordering

#### Scenario: Default roots unchanged

- **WHEN** no explicit roots are configured
- **THEN** the adapter keeps the default allowed roots and existing behavior
- **AND** the existing Playwright suites pass unmodified
