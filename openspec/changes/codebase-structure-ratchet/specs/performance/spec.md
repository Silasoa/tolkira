# Spec Delta

## MODIFIED Requirements

### Requirement: Keep existing report bytes and surfaces unchanged

Unless the user explicitly approves a report-byte change, the renderer/writer
change SHALL produce HTML byte-identical to pre-change output for every existing
input and option. All hashes in `test/render/render-characterization.test.ts`
(including the summary minus-example, two-run Trends and absorbed
option-variant rows) and both golden
HTML files SHALL stay unchanged; CSP script hashes and the
report-size marker value SHALL match current output.

#### Scenario: Characterization unchanged

- **WHEN** the change is complete without an approved report-byte change
- **THEN** all hashes in `test/render/render-characterization.test.ts` (including the
  summary minus-example, two-run Trends and absorbed option-variant rows) and both golden HTML files
  are unchanged and `git diff` shows no re-pin
- **AND** the default, static, German locale, baseline, history/Trends,
  attachment, empty-run and pairwise `static+locale`, `baseline+history`,
  `static+attachments` outputs are byte-identical to pre-change output

#### Scenario: Chunk producers and buffered chunk sequence equivalence

- **WHEN** the same run is rendered through the buffered chunk sequence,
  `renderReport`, `generateReport`, `CucumberHtmlStream` and the CLI report
  output
- **THEN** all outputs are byte-for-byte equal to each other, to the pre-change
  output and to the pre-change report SHA-256
- **AND** chunks are produced in document order by named producers covering the
  shell head/topbar/notice/main; report header/toolbar/live-search/incident/
  baseline/triage/source strip; each feature; run hooks; analysis
  wrapper/header/matrix/status+run panel/environment/tags/run attachments/agent
  summary; trends wrapper/header/table/notes/sparkline; and tail
  lightbox/messages/scripts/notice/close
- **AND** existing string views are `.join('')` wrappers over chunk producers,
  the chunk/CLI path does not call those join wrappers or build full view,
  `body` or `html` strings, and each chunk is a complete fragment that never
  splits a surrogate pair
- **AND** the chunk sequence is buffered in an in-memory array before writing
  with an explicit retained-buffer memory budget (final report bytes covered by
  the peak-RSS target), with no constant-memory/true-streaming claim

#### Scenario: CSP hashes and report-size marker

- **WHEN** CSP hashes are computed for a report
- **THEN** the shared helper hashes the exact final inline script content from
  the emitted `inlineScript()` chunks in document order, preserves non-JS type
  skipping, dedupe and first-seen order, and yields `script-src 'none'` in
  static mode
- **AND** escaped `</script`, script-like user content and non-JS JSON scripts
  cannot alter the CSP hashes, and CSP meta bytes stay unchanged
- **AND** the report-size label is computed from the summed UTF-8 byte lengths
  of all chunks plus the same five-round fixed-point rule and replacement as
  `applyReportSize`, replacing only the real marker once in the analysis chunk
- **AND** summed final chunk byte lengths equal the pre-change `applyReportSize`
  output byte length and the 10 MB warning uses that exact byte count

#### Scenario: Marker, scripts and UTF-8 boundaries

- **WHEN** user-controlled names, steps, descriptions or attachments contain
  the report-size marker text, `<script>`/`</script>` text, emoji or multi-byte
  UTF-8, CRLF line endings or lone surrogates, including across chunk
  boundaries and feature boundaries
- **THEN** dynamic text stays escaped/sanitised and only the real report-size
  marker is replaced once
- **AND** no chunk boundary splits a surrogate pair and the output bytes equal
  the single-string reference and `Buffer.byteLength(joined, 'utf8')` exactly
- **AND** report-size label fixed-point boundary cases (digit and MB boundaries)
  produce the identical value

#### Scenario: Surfaces and declarations unchanged

- **WHEN** the change is complete
- **THEN** summary JSON, CI, email, history, manifest, `--capabilities`,
  `--help`, `--version` and all error messages/exit codes are unchanged
- **AND** `dist/index.d.ts`, public export names/signatures and package runtime
  dependencies are unchanged
- **AND** no markup, CSS, catalog key, client bundle byte or report feature
  changes
