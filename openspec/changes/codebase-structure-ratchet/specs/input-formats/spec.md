# Spec Delta

## MODIFIED Requirements

### Requirement: Strip Playwright root separators in linear time

Playwright root pattern trailing `/` or `\` separator removal SHALL use linear character iteration without a quantified regex over trailing separators, preserving exact stripped root semantics and zero report byte changes for existing inputs.

#### Scenario: Trailing slash forms equivalent

- **WHEN** a Playwright root ends in `/`, `\`, mixed separator runs or multiple trailing separators
- **THEN** error path scrubbing strips the same root prefixes as the bare root
- **AND** separator-only roots such as `/` or `\` yield no root pattern

#### Scenario: No trailing-separator regex in rootPattern

- **WHEN** the `rootPattern` source in `src/input/playwright/paths.ts` is inspected
- **THEN** it contains no quantified trailing-separator regex
- **AND** long separator runs are handled in linear time

### Requirement: Validate legacy argument, doc-string and keyword shapes

In legacy JSON validation, `arguments` elements SHALL be a non-null, non-array object (`isRecord`), defined `arguments[].content` and camelCase record `docString.content`/`value` SHALL be strings, and when present and non-null, `keyword` (step and element) a string. Thrown error messages start `Invalid legacy JSON in <source>: ` and CLI stderr starts `tolkira: Invalid legacy JSON in <source>: ` (colon + space, no `TypeError:`), exit 1, no output files; embeddings and valid shapes stay unchanged.

#### Scenario: Non-object arguments entries are rejected cleanly

- **WHEN** a legacy step or hook has `arguments` containing a number, boolean, `null`, array or string as an element
- **THEN** validation fails with an error starting `Invalid legacy JSON in <source>: ` (exact colon + space prefix) naming the `arguments` field
- **AND** the error message contains neither `TypeError:` nor `is not a function`

#### Scenario: Non-string argument content and docString fields are rejected

- **WHEN** `arguments[0].content` is a number, boolean, `null`, array or object, or record `docString.content`/`docString.value` has any non-string defined value
- **THEN** validation rejects the file with an error starting `Invalid legacy JSON in <source>: ` (colon + space) naming `arguments` or `docString`
- **AND** CLI generation exits with code `1`, writes nothing to stdout and writes no HTML, JSON, manifest, CI, PDF, email or history output file

#### Scenario: Non-string keyword gets a clean validation message

- **WHEN** a legacy step has `keyword` equal to `5` or `{}`, an element `keyword` is a number/object, or an element `type` is a non-string
- **THEN** generation fails with stderr starting `tolkira: Invalid legacy JSON in <source>: ` (CLI `tolkira: ` prefix + exact `Invalid legacy JSON in <source>: ` colon + space) naming `keyword` or the failing field and exit code `1`
- **AND** non-string `element.keyword` gets a clean `keyword must be a string.` message, non-string `element.type` failures strip leading `TypeError:` via the clean catch, and stderr contains no `TypeError:` text with no target output file written (the existing `Invalid legacy JSON` pin in `test/input/legacy.test.ts` stays green)

#### Scenario: Valid legacy shapes and screenshot embeddings stay unchanged

- **WHEN** a valid legacy step has omitted `arguments`, `[]`, `[{}]`, string `arguments[].content`, `rows` data tables, string `docString` or record `docString` with string `content`/`value`, and a step carries a base64 PNG `embeddings` screenshot
- **THEN** all steps and the screenshot attachment parse and render exactly as before (attachment counts, media types and inline rendering unchanged)
- **AND** an omitted or `null` `keyword` stays valid

#### Scenario: Snake-case doc_string remains pre-existing unread adapter behavior

- **WHEN** legacy input carries snake_case `doc_string` with `value`/`content_type` (as in `test/fixtures/legacy/cucumber-jvm-hook-output.json`) instead of camelCase `docString`
- **THEN** S28 validation covers camelCase `docString` read by the adapter and does not reject `doc_string`; snake_case `doc_string` remains pre-existing unread adapter behavior untouched by S28
