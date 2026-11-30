# Spec Delta

## MODIFIED Requirements

### Requirement: Exclude explicit output paths from the directory scan

The CLI SHALL exclude a previous output at the current run's explicit `--out`
or `--ci-out` path from the input list. An explicitly named input SHALL never
be excluded. Matching SHALL compare the path the operating system resolves for
the write, including a `..` that follows a symlink or junction, not only the
lexical spelling. Relative, absolute, duplicate `.`/`..`, case variants on a
case-insensitive host and symlinked spellings SHALL match.

#### Scenario: Previous report beside real inputs

- **WHEN** the first run writes an HTML report to `results/report.ndjson` inside
  the scanned `results` directory
- **THEN** the next run with the same arguments exits 0
- **AND** the report is generated from the real inputs only
- **AND** the report and JSON summary bytes equal the first run's

#### Scenario: Previous CI Markdown beside real inputs

- **WHEN** the first run writes Markdown to `results/summary.jsonl` with
  `--ci markdown --ci-out`
- **THEN** the next run with the same arguments exits 0
- **AND** the CI file is not parsed as an input
- **AND** the CI bytes equal the first run's

#### Scenario: Relative, absolute and duplicate spellings

- **WHEN** the previous output is spelled relatively, absolutely, with a
  duplicate `.` or `..` segment that resolves to the same file, with a case
  variant on a case-insensitive host, or through a symlinked or junctioned
  parent
- **THEN** every spelling of an `--out` or `--ci-out` path is excluded from the
  input list
- **AND** for a `..` that follows a symlink or junction, the exclusion uses the
  path the operating system resolves for the write
- **AND** the next run exits 0

#### Scenario: No new surface

- **WHEN** the change is complete
- **THEN** `--help` and `--capabilities` bytes are unchanged
- **AND** no new CLI option, default, environment variable, dependency or
  package export exists
- **AND** the default scan without explicit output paths is unchanged

#### Scenario: Defensive executor filter

- **WHEN** the plan also has `--pdf`, `--email`, `--history` or `--manifest`
- **THEN** the executor also filters those paths defensively
- **AND** only `<!doctype html>` or `## ` mark a previous output
- **AND** those four paths are rejected before the scan at ordinary spellings
  and at a spelling the operating system resolves into an input directory
- **AND** the executor filter remains defence in depth

### Requirement: Recognize a previous output at an output path

A file at an `--out` or `--ci-out` path inside a scanned directory SHALL be a
previous output only when it starts with `<!doctype html>` (report) or `## `
(CI Markdown). A file at that path that is a supported input (JSON, JSONL,
NDJSON or XML) SHALL still be rejected with the existing collision message and
exit 2 when the planner resolves the spelling to the output path, including a
spelling the operating system resolves through a `..` after a symlink or
junction.

#### Scenario: Real input at the output path

- **WHEN** `--out` or `--ci-out` names a file inside a scanned directory that is
  a supported input and the planner resolves the spelling to that file
- **THEN** the CLI exits 2 with the existing collision message
- **AND** the input file is not replaced

#### Scenario: Previous output prefix

- **WHEN** the file at the output path starts with `<!doctype html>` or `## `
- **THEN** the planner treats it as a previous output for an ordinary spelling
  and for a spelling the operating system resolves to that file
- **AND** the output file is replaced atomically

### Requirement: Keep a real input at an excluded path

The executor SHALL keep a real input at an executor-excluded path in the input
list and SHALL NOT silently drop it, so a planner miss or a post-check swap
cannot become a silent omission. The planner SHALL reject a real input at a
writable output path before execution with the existing collision message. The
POSIX alias/`..` overwrite is closed by the planner, not kept.

#### Scenario: Alias/`..` real input on POSIX

- **WHEN** the POSIX alias/`..` output spelling resolves to a real NDJSON input
- **THEN** the CLI exits 2 with the existing collision message before any write
- **AND** the input is not replaced

#### Scenario: Alias/`..` real input on Windows

- **WHEN** the same spelling runs on Windows
- **THEN** the output is the lexical parent path
- **AND** the real input is loaded and not replaced

#### Scenario: Defensive executor keep

- **WHEN** the executor's exclusion set matches a scanned file that is a real
  input, after a planner miss or a post-check swap
- **THEN** the file is kept in the input list and loaded
- **AND** it is not silently dropped

## ADDED Requirements

### Requirement: Resolve an output path the way the OS writes it

The CLI SHALL compare every writable output path (`--out`, `--pdf`, `--email`,
`--history`, `--ci-out`, `--manifest`) with the inputs and the other outputs by
the path the operating system resolves for the write, including a `..` after a
symlink or junction. An output that resolves to an input SHALL exit 2 with the
existing collision message and SHALL NOT replace it. For `--out` and `--ci-out`,
a previous output recognised by the prefix rule SHALL proceed.

#### Scenario: POSIX alias/`..` over a scanned input

- **WHEN** the scanned `real/` directory holds a real NDJSON input at
  `real/report.ndjson`, `alias` links to `real/sub`, and the run uses
  `--out alias/../report.ndjson`
- **THEN** the CLI exits 2 with `--out must not overwrite an input file`
- **AND** the input file is byte-identical afterwards
- **AND** no report is written at the lexical or the resolved target

#### Scenario: POSIX alias/`..` over an explicit input

- **WHEN** `real/report.ndjson` is named explicitly and the run uses
  `--out alias/../report.ndjson`
- **THEN** the CLI exits 2 with the same message
- **AND** the input file is byte-identical afterwards

#### Scenario: POSIX alias/`..` for `--ci-out`

- **WHEN** `--out` names a file outside the scanned `real/`, `--ci markdown`
  and `--ci-out alias/../run.ndjson` name the real scanned input as the
  resolved target
- **THEN** the CLI exits 2 with
  `--ci-out must not overwrite an input file or the logo`
- **AND** the scanned input is not replaced
- **AND** a new or previous CI file inside the scanned directory is still an
  output, not an input (the exclusion rule above)

#### Scenario: POSIX alias/`..` for the containment flags

- **WHEN** `--pdf`, `--email`, `--history` or `--manifest` uses the alias/`..`
  spelling and the resolved target is inside a scanned input directory
- **THEN** the CLI exits 2 with the existing message for that flag
- **AND** the scanned input is not replaced

#### Scenario: Alias leaf resolves inside an input directory

- **WHEN** `alias` links to `real/sub`, the scanned `real/` holds a real input,
  and `--pdf alias/leaf.pdf` names a new leaf
- **THEN** the CLI exits 2 with
  `--pdf must not overwrite an input file or directory`
- **AND** the scanned input is not replaced

#### Scenario: Link out of the input directory

- **WHEN** `real/outlink` links to `<root>/outside`, the scanned `real/` holds a
  real input, and `--email real/outlink/mail.html` names a new target
- **THEN** the CLI exits 0 and writes the email under `<root>/outside/`
- **AND** the scanned input is not replaced

#### Scenario: POSIX alias/`..` peer outputs

- **WHEN** `--out` spells `real/report.html` and `--ci-out` spells
  `alias/../report.html` with the same resolved target
- **THEN** the CLI exits 2 with `--ci-out must not overwrite --out`
- **AND** neither file is written

#### Scenario: Windows junction counterpart

- **WHEN** `alias` is a junction to `real/sub` and the same
  `--out alias/../report.ndjson` spelling runs on Windows
- **THEN** the output is the lexical parent `<root>/report.ndjson`
- **AND** a real input at `real/report.ndjson` is loaded and not replaced
- **AND** two runs exit 0 with byte-identical report and JSON summary

#### Scenario: Ordinary spelling stays unchanged

- **WHEN** a real input sits at an ordinary output path, or a plain
  `nested/../report.ndjson` spelling is used twice without a link
- **THEN** the ordinary real input still exits 2 with the existing collision
  message
- **AND** the two plain `..` runs exit 0 with byte-identical report and JSON
  summary
