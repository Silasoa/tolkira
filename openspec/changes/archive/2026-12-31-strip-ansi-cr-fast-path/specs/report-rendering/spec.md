# Spec Delta

## ADDED Requirements

### Requirement: Strip terminal controls consistently from message text

`stripAnsi` SHALL remove ANSI/OSC escape sequences and C0/C1 terminal controls, including carriage return (U+000D), consistently on its fast path and scan path while keeping tab (U+0009) and line feed (U+000A). Text without CR or terminal controls SHALL be returned byte-identical. Documentation SHALL state that CR is stripped without a space while tabs, LF and U+2028/U+2029 collapse to single spaces.

#### Scenario: Carriage return is stripped like other controls

- **WHEN** `stripAnsi` receives CR-only text (`"\r"`, `"a\rb"`), CRLF or mixed
  CR/LF/tab text, or CR together with another control
- **THEN** every CR is removed with the same output as the scan path
- **AND** tab and LF are preserved and CRLF becomes LF
- **AND** CR together with an ANSI escape sequence removes both and preserves
  the visible text

#### Scenario: Empty and plain text keep the fast path

- **WHEN** text is empty or contains no CR, escape sequence or C0/C1 control
- **THEN** `stripAnsi` returns it byte-identical
- **AND** `npm run bench:ansi` reports output equivalence and a production
  median within its 500 ms budget

#### Scenario: Consumers receive the same normalized text

- **WHEN** message or label text with CR reaches the report HTML, JSON summary,
  CI text or email through the shared text helpers
- **THEN** CR is removed there too, while inputs without CR or terminal
  controls keep their bytes unchanged

#### Scenario: Documentation matches CR handling

- **WHEN** `docs/AGENT-INTERFACE.md` and
  `test/docs/display-uri-docs-s9.test.ts` are inspected
- **THEN** the rule prose states that CR is deleted without a space like other
  C0 controls and that tabs, LF and U+2028/U+2029 collapse to single spaces
- **AND** lone CR is no longer listed among whitespace that collapses to a
  space
