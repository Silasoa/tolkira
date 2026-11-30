# Spec Delta

## MODIFIED Requirements

### Requirement: Generate a report from the CLI

The CLI SHALL accept one or more input files or directories and at least one
output surface, and SHALL produce the requested outputs. It SHALL also accept
`--help`, `--version` and `--capabilities` without an input or output. With
`--static`, the CLI SHALL require `--out` or `--pdf`; `--json` alone SHALL NOT
be a report surface. A directory input SHALL include every supported report file
except a previous output at an explicit `--out` or `--ci-out` path of the
current run.

#### Scenario: Single input

- **WHEN** the user runs the CLI with one supported input and an output path
- **THEN** the CLI writes the HTML report to that path

#### Scenario: Multiple inputs

- **WHEN** the user runs the CLI with multiple supported inputs
- **THEN** the CLI writes one report containing all results

#### Scenario: Directory input

- **WHEN** the user runs the CLI with a directory
- **THEN** the CLI includes every supported report file in that directory
  except a previous output at an explicit `--out` or `--ci-out` path of the
  current run
- **AND** a previous output at an explicit `--out` or `--ci-out` path is not
  read as an input

#### Scenario: Static report surface

- **WHEN** `--static` is used with `--json` and without `--out` or `--pdf`
- **THEN** the CLI exits 2 and names `--out` or `--pdf`
- **AND** nothing is written

### Requirement: Add a CI CLI mode

The CLI SHALL accept `--ci github|azure|markdown` and optional
`--ci-out <file>`. `--ci-out` SHALL be valid only with `--ci markdown`.
`--ci` SHALL not require `--out`; without `--ci-out`, CI text goes to stdout.
Exit codes SHALL remain unchanged by annotation content. `--ci-out` SHALL NOT
overwrite an explicit input, the logo or the `--out` file.

#### Scenario: CI without HTML

- **WHEN** the user passes `--ci github` or `--ci azure` without `--out`
- **THEN** the CLI summarises the inputs and writes annotations to stdout
- **AND** no HTML file is written

#### Scenario: CI with HTML

- **WHEN** the user passes `--out report.html --ci markdown`
- **THEN** the HTML report is written
- **AND** the Markdown summary is written to stdout or `--ci-out`

#### Scenario: Output-file safety

- **WHEN** `--ci-out` is used
- **THEN** the CI text is written atomically to a standalone file
- **AND** the path must not overwrite an explicit input, the logo or the `--out`
  file
- **AND** the collision is rejected even when neither file exists yet
- **AND** a file at the same path that starts with `## ` is a previous CI output
  and is not read as an input

#### Scenario: CI text is not mixed with human output

- **WHEN** `--ci` is used without `--json` and without `--ci-out`
- **THEN** stdout contains only the CI text
- **AND** the human “Report written to …” line is not printed

#### Scenario: Ambiguous stdout is rejected

- **WHEN** `--json` and `--ci` are combined without `--ci-out`
- **THEN** the CLI exits with a usage error
- **AND** for `azure` or `github` the error does not suggest `--ci-out`
- **AND** no partial output or report is written

#### Scenario: Invalid combination

- **WHEN** `--ci` has an unknown value, the value is case-mismatched,
  `--ci-out` is used without `--ci markdown`, or `--ci github`/`--ci azure` is
  combined with `--ci-out`
- **THEN** the CLI exits with a usage error
- **AND** the error names the invalid option
- **AND** validation happens before any HTML or CI file is written

## ADDED Requirements

### Requirement: Exclude explicit output paths from the directory scan

The CLI SHALL exclude a previous output at the current run's explicit `--out`
or `--ci-out` path from the input list. An explicitly named input SHALL never
be excluded. Matching SHALL cover relative, absolute, duplicate `.`/`..` that
resolve to the same file, case variants on a case-insensitive host (Windows and
macOS), and symlinked spellings. No new CLI option, default, dependency or
package export SHALL be added.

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
- **AND** the next run exits 0

#### Scenario: No new surface

- **WHEN** the change is complete
- **THEN** `--help` and `--capabilities` bytes are unchanged
- **AND** no new CLI option, default, environment variable or dependency exists
- **AND** the default scan without explicit output paths is unchanged

#### Scenario: Defensive executor filter

- **WHEN** the plan also has `--pdf`, `--email`, `--history` or `--manifest`
- **THEN** the executor also filters those paths defensively
- **AND** only `<!doctype html>` or `## ` mark a previous output
- **AND** those four paths are rejected before the scan at ordinary spellings
- **AND** a previous PDF, history or manifest output at the POSIX alias/`..`
  spelling is not recognized (B-089 residual)

### Requirement: Recognize a previous output at an output path

A file at an `--out` or `--ci-out` path inside a scanned directory SHALL be a
previous output only when it starts with `<!doctype html>` (report) or `## `
(CI Markdown). A file at that path that is a supported input (JSON, JSONL,
NDJSON or XML) SHALL still be rejected with the existing collision message and
exit 2 when the planner resolves the spelling to the output path.

#### Scenario: Real input at the output path

- **WHEN** `--out` or `--ci-out` names a file inside a scanned directory that is
  a supported input and the planner resolves the spelling to that file
- **THEN** the CLI exits 2 with the existing collision message
- **AND** the input file is not replaced

#### Scenario: Previous output prefix

- **WHEN** the file at the output path starts with `<!doctype html>` or `## `
- **THEN** for an ordinary spelling the planner treats it as a previous output
- **AND** for the POSIX alias/`..` spelling the executor excludes it (B-089)
- **AND** the output file is replaced atomically

### Requirement: Keep a real input at an excluded path

When the executor filters an excluded path, the CLI SHALL keep a real input at
an executor-excluded path (the POSIX alias/`..` spelling) in the input list and
SHALL NOT silently drop it. The ordinary spelling remains the "Recognize a
previous output" rejection. The POSIX alias/`..` spelling is B-089: the planner
does not resolve it, the executor keeps a real input, and the existing overwrite
behaviour is unchanged.

#### Scenario: Alias/`..` real input on POSIX

- **WHEN** the POSIX alias/`..` output spelling resolves to a real NDJSON input
- **THEN** the run proceeds and the report includes that input
- **AND** the write replaces the input afterwards, as B-089 records

#### Scenario: Alias/`..` real input on Windows

- **WHEN** the same spelling runs on Windows
- **THEN** the output is the lexical parent path
- **AND** the real input is not replaced
