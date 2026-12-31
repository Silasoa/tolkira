# Design — Opt-in path redaction of producer text (B-068)

## 1. Context

Tolkira 0.9.2 is released on `main` (next release 0.10.0); 0.9.2 values in this
design are historical/indicative only. This change runs after `email-metadata`
and before report-byte changes in the agreed 0.10.0 implementation order:
`ci-browser-matrix` (#46) -> `container-install-smoke` (#45) ->
`seam-template-doc-wording` (docs-only, independent, any time) ->
`email-metadata` -> `opt-in-path-redaction` (this change) ->
`strip-ansi-cr-fast-path` -> `incident-panel-density` (#43) ->
`report-filter-print-polish` (#42, last). Never run parity/report-pin-changing
changes concurrently. The pre-change baseline for report/CSS/client/
declaration/parity surfaces is the tree measured at implementation start
(after `email-metadata`); 0.9.2 literals are not a normative baseline.

The current system has one presentation pipeline:

```
input files
  -> detect/load adapters (legacy JSON, Messages, JUnit XML, Playwright JSON)
  -> sanitizeEnvelopes -> indexRun -> buildLoadedRun
       |-> summarizeIndex -> ReportSummary (schema 2)
       |-> buildReportModel -> HTML (server-rendered chunks) -> report/PDF
  -> CI formatters from ReportSummary (github, azure, generic, markdown)
  -> email renderer from ReportSummary (opt-in --email-errors snippets)
  -> manifest/history/index from ReportSummary + output paths
  -> CLI plan/execute writes files in fixed order
```

`displayUri`/`analyzePath` in `src/display-path.ts` already canonicalize and
de-home structured URIs (home markers, drive, `file:`, UNC, authority, dot/`..`,
GAP-aware percent decoding). Producer-written text is deliberately left raw
today; `SECURITY.md`, `docs/LIMITATIONS.md` and backup item B-068 record that
limit and its evidence. This change adds an opt-in presentation redaction mode
without changing defaults or mutating raw input data.

Relevant ADRs (all unchanged): ADR 0001 hybrid report engine, ADR 0002 single
package/ESM/Node 22, ADR 0004 normalize to Messages and one renderer, ADR 0005
server-rendered shell, ADR 0006 inline attachments, ADR 0007 optional PDF
engine. No reporter template fork or custom Gherkin renderer is involved.

## 2. Goals and non-goals

**Goals**

- Add `--redact-paths` (CLI) and `redactPaths?: boolean` (report/summary/stream
  and `EmailOptions`) defaulting to off; every default output stays
  byte-identical and raw producer text remains evidence when off.
- Apply one deterministic, linear, idempotent free-text path-token redaction
  built on the existing `displayUri` canonical rules to:
  - HTML report visible failure/hook/run-hook/earlier-attempt messages and
    text/HTML/log/JSON/uri-list attachment bodies;
  - HTML `data-search` and copied failure/log text (through the redacted DOM);
  - static reports, print and PDF (from the redacted HTML);
  - `--json`/`summarizeReport` `steps[].message` (step and hook pseudo-steps);
  - CI output (GitHub, Azure, generic, Markdown), `--ci-out` and the `--index`
    Markdown body (through the redacted summary);
  - opt-in `--email-errors` snippets (through the summary and/or the email
    option).
- Keep structured display URIs, names, tags, test data, screenshots/media,
  secrets, manifests, history, capabilities and schema versions unchanged.
- Record synthetic before/after evidence inline or in temporary directories at
  test time (no new files under `test/fixtures/` and no edits to fixture
  inputs; `test/fixtures/build/parity.json` is the only intentional edit under
  `test/fixtures/`, re-pinned in task 4.1), re-pin build parity deliberately
  and keep the default report/hash/CSS/client pins equal to the measured
  pre-change baseline at implementation time (after `email-metadata`).

**Non-goals / out of scope**

- No secret/token/password/credential regex or entropy scan; no claim to remove
  secrets.
- No OCR or scrubbing of images, screenshots, video, audio or binary bodies;
  no attachment-name/byte/media-type changes.
- No redaction of feature/scenario/step names, tags, Gherkin descriptions, doc
  strings, data tables, metadata, titles, environment/CI strings, definition
  patterns/source, suggestion code or test data.
- No redaction of relative paths, `~/...`, single-backslash `\Windows\...`,
  URLs (`http:`, `https:` and other schemes), or percent-encoded leading
  separators in prose (`%2Fhome%2F...`).
- No compat-shim option (`CucumberHtmlReporterOptions` unchanged; an unknown
  `redactPaths` warns and is ignored like `playwrightGrouping`/`slowest`).
- No new runtime/dev dependency, no new runtime export, no schema bump, no
  client script/CSS/catalog change, no PDF option, no version bump, tag, stage,
  publish or archive in this change.

## 3. Decisions

### D1 — Option surface, names and validation

- CLI: `--redact-paths` boolean, default off. Add to `src/cli/args.ts`
  (`parseArgs` boolean option), `CliOptions` (`src/cli/options.ts`, optional
  `redactPaths?: boolean` set only when true), `CliPlan` (`src/cli/plan.ts`,
  optional `redactPaths?: boolean` copied only when true), `executePlan`
  (`src/cli/execute.ts`) and the help usage text in `src/cli.ts`.
  - `--redact-paths` works with every valid output surface (`--out`, `--pdf`,
    `--json`, `--ci`/`--ci-out`, `--email`, `--manifest`, `--index`). It does
    not require a specific surface and does not satisfy the at-least-one-output
    rule itself.
  - Value forms (`--redact-paths=false`, `=true`, `=1`, `=`) are rejected by
    `parseArgs` with exit 2 and a message naming `--redact-paths`, like
    `--email-errors`. Empty/absent value is the normal boolean flag.
  - `--capabilities` combined with `--redact-paths` exits 2 using the existing
    `--capabilities takes no input and no other option; run tolkira
    --capabilities alone` message. `--help`/`--version` keep precedence.
  - `--capabilities` stays schema-1 byte-identical: the flag is an opt-in
    modifier, not an input, output, limit, default or exit code (consistent
    with `--static`, `--attachment-root`, `--details`, `--slowest`,
    `--email-errors`, `--email-meta` and the other modifiers).
    `docs/AGENT-INTERFACE.md` names modifiers as not enumerated;
    `--redact-paths` follows that rule; `--email-meta` from `email-metadata` is
    likewise not enumerated, so the baseline capability document is unchanged.
- API: add `redactPaths?: boolean` to `RenderReportOptions` in
  `src/options.ts`. It is inherited by `BaselineRenderOptions`,
  `SummaryOptions` (`summarizeReport`), `ReportFileOptions` (`renderReport`)
  and `GenerateReportOptions` (`generateReport`), and is accepted by
  `CucumberHtmlStream` (which takes `RenderReportOptions`). Add
  `redactPaths?: boolean` to `EmailOptions` in `src/email.ts` (it acts only on
  opted-in failure snippets).
- Validation: `true` enables; `false`/`undefined` keep default behavior. A
  defined non-boolean value rejects/throws an error naming `redactPaths` before
  input content is read or email is rendered: shared file-API validation in
  `prepare` (`src/index.ts`), `CucumberHtmlStream` constructor validation in
  `src/stream.ts`, and `renderEmail` validation beside `includeErrors`.
- No new package export; `src/index.ts` runtime export list stays unchanged.
  `src/report/redact-text.ts` is internal and is not re-exported.

### D2 — Seam placement

Use one internal leaf `src/report/redact-text.ts` exporting
`redactTextPaths(text: string): string` (and the internal
`REDACTED_PATH_TOKEN = '[redacted-path]'` constant for tests). It imports
`displayUri` from `src/display-path.ts`; `display-path.ts` itself is not
modified (stays at its pinned 1,118-line cap).

The seam is the presentation boundary, not the raw input:

1. **Summary** (`src/summary.ts` `summarizeIndex`): add
   `redactPaths?: boolean` to `SummarizeIndexOptions`; when true, run
   `redactTextPaths` on each emitted `steps[].message` (both clicked steps and
   Hook pseudo-steps) after the existing `stripAnsi`, before the key is set.
   Schema-2 summaries have no scenario-level message field, so
   `steps[].message` is the only producer text field in the summary.
   `buildLoadedRun` (`src/loaded-run.ts`) passes `redactPaths` from
   `LoadedRunFacts` into `summarizeIndex`; `loadRun`/`run.ts` accept the option
   from `GenerateReportOptions`/`ReportFileOptions`, and
   `summarizeRunFromResolved`/`summarizeReportFromResolved` pass it from
   `SummaryOptions`. These two functions currently take positional parameters
   `(resolved, baseline?, attachmentRoots?, details)` in `src/run.ts:148-168`;
   add an optional trailing `redactPaths = false` parameter while preserving
   all existing callers. Default `summarizeIndex`/`summarizeEnvelopes` behavior
   is unchanged.
2. **Report model** (`src/report/model.ts` `buildReportModel`): add an optional
   fourth parameter `redactPaths = false` (existing test callers with 1–3 args
   stay unchanged). When true, apply `redactTextPaths` to:
   - `ReportStep.message` and `ReportHook.message` (after the existing
     `stripAnsi`),
   - `ReportRunHook.message` (after `stripAnsi`),
   - `ReportEarlierAttempt.message` (after `stripBidiControls(stripAnsi(...)).trim()`),
   - `ReportAttachment.text` for text attachments (plain, HTML, log, CSV,
     JSON, uri-list; base64 text bodies are decoded first).
   `ReportAttachment.bytes`, counts, names, media types and media data URIs are
   not changed. `toAttachment` accepts the flag so the attachment cache stores
   the redacted presentation once; raw envelopes/attachments in the input are
   never mutated.
3. **HTML rendering**: `src/render/chunks.ts` `renderRunChunks` builds the
   model with `viewOptions.redactPaths === true`. Add `redactPaths?: boolean`
   to the internal `RenderOptions` (`src/render/types.ts`) and pass it through
   `renderOptions`/`runRenderOptions` in `src/options.ts`. No markup, CSS,
   client script or catalog change is needed:
   - visible error blocks (`steps.ts`), incident/triage excerpts
     (`incident.ts`, `triage.ts`) and earlier attempts (`scenarios.ts`) read the
     redacted model fields;
   - `data-search` (`scenarios.ts` `scenarioText`) is built from the same
     model messages, so it contains the redacted text without a separate
     transform; step names/descriptions/tags and definition patterns/source
     stay as-is;
   - copy-failure reads `.error` from the rendered DOM and copy-log reads the
     `<pre>` body, so both clipboard paths inherit redaction with
     `CLIENT_SCRIPT` byte-identical;
   - static reports and PDFs render the same redacted model/HTML.
4. **CI, index, manifest, history**: all CI formatters (`src/ci.ts`) read
   `ReportSummary`; with the summary redacted, failure messages in GitHub,
   Azure, generic, Markdown, `--ci-out` and `--index` are redacted with no
   formatter option or duplicate transform. Caps/truncation/escaping run on the
   already redacted string. Manifest and history contain no producer
   messages/logs (display URIs are already display URIs), so their bytes stay
   unchanged. No `CiFormatOptions` flag is added.
5. **Email**: `EmailOptions.redactPaths` (default false) makes
   `failureSnippet` apply `redactTextPaths` to the selected message after the
   existing control/bidi strip and whitespace collapse and before the
   200-code-point truncation/escape. When the CLI summary is already redacted,
   the second application is idempotent. When the option is false/absent,
   snippets stay unredacted and bytes unchanged.
6. **CLI execution**: `executePlan` passes `plan.redactPaths === true` into
   `generateOptions`, into summary-only `summarizeRunFromResolved`, and into
   `emailOptions`. `renderPdf` receives the rendered HTML (no PDF option).
   `renderEmail` CLI options mirror `plan.redactPaths`.

Why not redact envelopes in place: the envelopes/index are the raw evidence and
feeds both summary and model; mutating them would lose evidence in-process,
couple redaction to the input adapters, and make per-surface ordering (strip
ANSI, snippet sanitize, JSON pretty print) inconsistent. Calling the shared
leaf at the two presentation boundaries yields identical message text in HTML
and JSON/CI/email and keeps default paths untouched.

### D3 — Free-text path-token rule (exact)

`redactTextPaths(text)` applies a deterministic left-to-right `scanOnce` pass
(logical steps bounded; no backtracking regular expressions) and then a bounded
fixed-point closure until the whole output is stable; all non-token characters
are copied verbatim. It is stateless and linear (constant bounded passes; the
path-form state advances O(1) per appended word and rejected candidates are
skipped as a whole).

**Token start boundary.** A candidate can start at index 0 or when the previous
Unicode code point is not one of the ASCII blocking characters: `A–Z`, `a–z`,
`0–9`, `_`, `.`, `-`, `~`, `/`, `\`, `:`, `%`. This keeps URLs, relative paths,
percent-encoded text and words/path fragments from starting mid-token while
allowing starts after whitespace, quotes, `(`, `[`, `{`, `=`, `,`, `;`, `+`
and similar prose delimiters. A punctuation delimiter directly attached to a
path/word character (`c++/src`, `a!/b/c`, `a(b)/c`, `a)/b`) is part of a
relative path segment, not a new token boundary; `=` stays a delimiter after
ident-like text (`seen=/path`). A completed SGR sequence (`ESC [ params m`)
immediately before a token is a transparent boundary so raw colored log text
scans paths inside SGR spans while escape codes stay outside the candidate and
are preserved; other or malformed CSI fragments do not create a boundary.

**Recognised literal forms** (the token itself must begin with one of these):

1. `file:` ASCII-case-insensitive followed immediately by `/` or `\`.
2. ASCII letter + `:` + `/` or `\` (Windows drive absolute).
3. UNC: `\\` or `//` at the boundary, followed by a non-empty server segment,
   a separator (`/` or `\`), and a non-empty share segment. For `//` the
   boundary rule already blocks a preceding `:`; malformed `//comment` (no
   second separator) and `///...` without the `///` form below are not tokens.
   `///...` followed by a non-separator is accepted as an absolute POSIX/authority
   form through `displayUri`.
4. POSIX absolute: `/` at the boundary not starting `//` (except the `///...`
   case), with at least two non-empty `/`/`\`-separated segments (`/a/b`,
   `/home/<user>`, `/tmp/x`). A lone `/` or single-segment `/a` is not a token.

**Token extent.**

- Quoted candidate: if the character immediately before the start is `"`, `'`
  or a backtick and a matching same quote occurs before the next line
  break/control or end of text, the candidate runs to that quote (spaces and
  delimiters inside the quote are part of the candidate, quote characters are
  not). A single quote between two path/word characters is an apostrophe, not
  the closing quote (`'/Users/O'Brien/proj/file'`), so the rest of the path is
  not leaked; unquoted apostrophes inside a word stay in the candidate too,
  including continuation words (`C:\Users\Mary O'Brien\proj\file.js`).
- Otherwise the candidate stops before: any Unicode whitespace, C0/C1 control
  or line break, `"`, `'`, backtick, `<`, `>`, `|`, `(`, `)`, `[`, `]`, `{`,
  `}`, `,` or `;`.
- Space continuation for unquoted paths: an ASCII space U+0020 is included in
  the candidate only when the candidate prefix is already a path form and a
  later space-separated word contains `/` or `\`; continuation spans the
  consecutive words up to and including the first word with a separator; the
  prefix path-form state is evaluated incrementally (O(1) per appended word),
  never by slice+rescanning the growing prefix. This allows
  `/Users/Alice Marie Smith/proj/file.js`,
  `C:\Documents and Settings\alice\proj\file.js`,
  `\\server\Documents and Settings\alice\proj\file.js` and
  `C:\Program Files\nodejs\node.exe` while stopping before ordinary trailing
  prose (no separator before end, sentence punctuation at the end of a
  prose word, a URL word or a separate literal path token). Other whitespace
  and all terminators never continue a token.
- Colons stay inside the token for drive prefixes, `file:` and `path:line:col`
  suffixes; percent escapes stay; `.`/`!`/`?` stay attached when not delimited
  (punctuation after a delimiter is preserved outside the token).
- Controls/ANSI: message paths are stripped with `stripAnsi` before
  `redactTextPaths`; raw attachment text is scanned as stored (ESC/C0 controls
  terminate the candidate, a completed SGR `m` sequence before a token is a
  transparent boundary, and another/malformed CSI fragment is not). ANSI
  sequences wrapping a path stay outside and are preserved while paths inside
  colored log spans are still redacted. No Unicode normalization is performed.

**Replacement.** For a structurally matched candidate, replace it with
`displayUri(candidate)` using the shared canonical display-path pipeline. If
`displayUri` returns `""` (home-only/root-only/drive-root forms), or the
non-empty display output would itself match the rule again under a further pass
(for example a segment ending in `=` before `/`, or a drive marker exposed
after punctuation), emit `[redacted-path]` instead so canonical de-homing is
preserved. When a candidate's leading separator follows a closing quote,
closing bracket or malformed `ESC [` fragment it is a path continuation
separator and stays in the output (with the sentinel), never deleted. Host
retention is canonical shortening: `//example.com/home/<user>/proj/file.js`
becomes `example.com/proj/file.js` and bare `\\server\share` becomes
`server/share`. Replacement text is a plain relative display path or the
sentinel; no raw drive/home/file/authority marker is retained.

**Idempotence.** `redactTextPaths` applies `scanOnce` and repeats it up to the
bounded `MAX_STABILISATION_PASSES = 8` until `scanOnce(output) === output`.
Every non-empty display replacement is checked against `scanOnce` before
emission (unstable display output becomes `[redacted-path]`), context-attached
delimiters and leading continuation separators are stable in the emitted text,
and an input that fails to converge within the bound falls back to a
sentinel-only pass (and finally the bare sentinel), which is itself a fixed
point. Therefore `T(T(x)) === T(x)` holds structurally for all inputs, leading
separators are not deleted by replacement, and summary-then-email double
application stays equal. The closure may reclassify a boundary on a pass, but
it only returns a string that is already a fixed point of `scanOnce`.

**Examples (pinned in tests):**

| Input token/text | Output |
| --- | --- |
| `/home/<user>/proj/steps/login.js:18:9` | `proj/steps/login.js:18:9` |
| `/Users/<user>/proj/file.js` | `proj/file.js` |
| `C:\Users\<user>\proj\steps\login.js:18:9` | `proj/steps/login.js:18:9` |
| `/mnt/c/Users/<user>/proj/login.feature` | `proj/login.feature` |
| `file:///home/<user>/proj/login.feature` | `proj/login.feature` |
| `file:///C:/Users/<user>/proj/login.feature` | `proj/login.feature` |
| `\\server\share\proj\file` | `share/proj/file` |
| `//server/share/Users/<user>/proj/login.feature` | `share/proj/login.feature` |
| `(/home/<user>/proj/file.js:1:2)` | `(proj/file.js:1:2)` |
| `"/Users/Alice Smith/proj/file.txt"` | `"proj/file.txt"` |
| `C:\Users\Alice Smith\proj\file.txt` | `proj/file.txt` |
| `C:\Documents and Settings\<user>\proj\file.js` | `proj/file.js` |
| `/Users/Alice Marie Smith/proj/file.js` | `proj/file.js` |
| `\\server\Documents and Settings\<user>\proj\file.js` | `server/proj/file.js` |
| `'/Users/O'Brien/proj/file'` | `'proj/file'` |
| `/home/<user>/c++/src/main.cpp` | `c++/src/main.cpp` |
| `/home/<user>/proj/a=b/file.js` | `proj/a=b/file.js` |
| `seen=/home/<user>/proj/file.js` | `seen=proj/file.js` |
| `+/home/<user>/proj/file.js`, `=/home/<user>/proj/file.js` | `+proj/file.js`, `=proj/file.js` |
| `/home/<user>` | `[redacted-path]` |
| `C:\Users\<user>` | `[redacted-path]` |
| `/home/<user>/a!/b/c` | `a!/b/c` (fixed point) |
| `/home/<user>/proj/a=/b/c` | `[redacted-path]` (display output would re-match) |
| `features/login.feature`, `./features/login.feature`, `home/alice/proj/login.feature` | unchanged |
| `http://host/path`, `https://example.com/home/<user>` | unchanged |
| `and/or`, `1/2`, `2026/12/28`, `//comment` | unchanged |
| `///home/<user>/proj` | `proj` (three-slash absolute form) |
| `file: not a path`, `file:relative` | unchanged (no immediate `/` or `\`) |
| `Get /api/users` | `Get api` (slash-led token is an absolute path shape; `users` is a home marker in the shared display rule) |
| `Get /api/orders`, `pattern /foo/i` | `Get api/orders`, `pattern foo/i` (documented trade-off) |
| `//example.com/home/<user>/proj/file.js` | `example.com/proj/file.js` (host retained, shortened) |
| `\\server\share` | `server/share` (canonical host retained, shortened) |
| `/home/<user>/!]/a/a` | `!]/[redacted-path]` (fixed point, separator kept) |
| `'/Users/<user>'/project/file.js` | `'[redacted-path]'/[redacted-path]` (separator kept) |
| `/home/<user>/dir'/a/b` | `dir'/[redacted-path]` (separator kept) |
| `http://host/path`, `https://example.com/home/<user>`, `ftp://host/x` | unchanged (network URLs) |
| `~/proj/file`, `\Windows\System32` | unchanged (out of scope) |

**Accepted trade-offs** (documented in `SECURITY.md`/`LIMITATIONS.md`):

- Any slash-led token meeting the POSIX/UNC forms is treated as a path shape,
  so a bare HTTP request path (`GET /api/users` -> `GET api`) or a
  slash-delimited regex with at least two slash-separated segments (`/foo/i`
  -> `foo/i`) can be shortened. This is rare in failure/log text and follows
  the "absolute-path shape" rule.
- A space followed by a path-like word containing a separator can extend a
  token across consecutive words until the separator appears
  (`/home/<user>/proj and/or` -> `proj and/or`,
  `/Users/Alice Marie Smith/proj/file.js` -> `proj/file.js`); the display
  output keeps the words, so this does not hide unrelated prose. Continuation
  stops at sentence punctuation, URL words and separate literal path tokens.
- Paths containing unquoted path terminators (`(`, `)`, `,`, `;`, `<`, `>`,
  quotes except apostrophes inside a word) are only redacted up to that
  delimiter, and unquoted spaces only continue under the path-like lookahead
  rule.
- Network URLs (`http:`, `https:`, `ftp:` and other non-`file:` schemes) stay
  unchanged; `file:` URL paths are in scope. Host-retention forms are shortened
  with the canonical host kept (`//example.com/home/<user>/proj/file.js` ->
  `example.com/proj/file.js`, bare `\\server\share` -> `server/share`).
  Residual out-of-scope forms stay unchanged and are documented in
  `SECURITY.md`: percent-encoded leading separators, `~/` paths,
  single-backslash root paths, JSON-escaped UNC strings, four-slash `////`
  forms, attachment `fileName` and names, and Playwright annotation/scenario
  descriptions. Structured URI fields use the existing display-URI pipeline
  unchanged.
- Matched paths inside quoted JSON/HTML source are literal substrings; redaction
  happens before JSON pretty-printing/HTML escaping, keeps quotes intact (the
  scanner stops at quotes), and does not parse entities.

### D4 — Exact surface matrix

| Surface | Location | Behaviour with `redactPaths: true` |
| --- | --- | --- |
| HTML failure/hook/run-hook messages | `ReportStep.message`, `ReportHook.message`, `ReportRunHook.message` | redacted; incident/triage first lines inherit |
| HTML earlier-attempt messages | `ReportEarlierAttempt.message` | redacted (report-only; still excluded from JSON/CI) |
| HTML text attachment bodies | `ReportAttachment.text` for text formats (plain, HTML, log, CSV, JSON, uri-list) | redacted before pretty-print/ANSI/HTML escaping; copy-log reads redacted `<pre>` |
| HTML `data-search` | `scenarioText` in `src/render/scenarios.ts` | inherits redacted model messages; names/tags/step text/diagnostics unchanged |
| Copy failure / copy log | client reads DOM `.error` / `<pre>` | redacted via DOM; no client change |
| Static/print/PDF | same report HTML | inherit redaction |
| JSON summary | `steps[].message` (including Hook pseudo-steps) | redacted; schema 2/key order unchanged |
| CI GitHub/Azure/generic/Markdown + `--ci-out` | `selectFailureMessage` from summary | redacted; caps/escapes after redaction |
| `--index` | Markdown CI body + artifact links | body redacted; links/labels unchanged |
| `--email-errors` snippets | `EmailOptions.redactPaths` and/or redacted summary | redacted before 200-code-point cap |
| Manifest | failures (feature/name/uri/example/line/column), counts, paths | unchanged; carries no producer failure/log text |
| History | aggregate fields only | unchanged |
| Capabilities / version | schema-1 doc / version | capabilities unchanged; version unchanged; help gains line |
| Structured display URIs, names, tags, metadata, titles, environment, descriptions, doc strings, data tables, suggestions, definition patterns | model/summary fields | unchanged |
| Screenshots/images/video/audio/binary attachments | data URIs/bytes | unchanged, not OCR-scrubbed |
| Compatibility shim | `CucumberHtmlReporterOptions` | no new option; unknown `redactPaths` warns and ignores; default output unchanged |
| Playwright adapter | `src/input/playwright/paths.ts` | existing default scrub unchanged; opt-in redaction runs later on model/summary/attachments and is idempotent |

### D5 — Email details

`EmailOptions` gains `redactPaths?: boolean`; `renderEmail` validates a defined
non-boolean with `Invalid redactPaths: use true or false.` before rendering,
matching `includeErrors`. `failureSnippet(message, redactPaths)` computes:
sanitize controls/bidi + whitespace collapse -> (if `redactPaths`)
`redactTextPaths` -> 200-code-point cap with ellipsis -> HTML escape. In CLI
runs the summary is already redacted when `--redact-paths` is set, and
`executePlan` also passes `redactPaths: true` to `renderEmail`; double
application is idempotent. `includeErrors` false/absent or `redactPaths`
false/absent leaves the email bytes unchanged. Email names, title, report
basename and all other fields are out of scope.

### D6 — CLI/help/capabilities/compat

- `src/cli.ts` usage gets one option line:
  `      --redact-paths   Opt-in home/absolute path redaction in producer failure, log and attachment text; off by default`
  (wording aligned with the test style; exact measured `--help` bytes/hash
  re-pinned).
- Capabilities stays schema 1 and byte-identical; the `--capabilities` docs
  sentence and rejection test list include `--redact-paths`. No capability
  hash in `test/cli/cli-equivalence.test.ts`,
  `test/cli/cli-attachment-roots.test.ts`,
  `test/docs/pdf-format-docs-s17.test.ts`,
  `test/docs/pdf-header-docs-s18.test.ts`, or
  `test/docs/agent-interface-docs.test.ts` changes; all five are verified
  unchanged rather than re-pinned. `--help` and bare usage rows in
  `test/cli/cli-equivalence.test.ts` do change and are re-pinned with measured
  UTF-8 byte length/SHA-256.
- Compat shim: do not add a handled option; `warnIgnoredOptions` already warns
  for any non-handled truthy key. Add a regression test that `redactPaths: true`
  produces default report bytes and a warning naming `redactPaths`, and that
  the shim's default output is unchanged.

### D7 — Byte, declaration and parity impact

Pre-change baseline: measure the tree at implementation start (after
`email-metadata`); 0.9.2 values below are indicative/historical only. Default
pins that MUST equal that measured pre-change baseline (not be re-pinned):

- `test/fixtures/build/parity.json` `report.sha256` and
  `test/tooling/build-parity.test.ts` `EXPECTED_REPORT_SHA256`; report
  characterization/golden/chunk hashes; summary default pins in
  `test/summary/summary-details.test.ts`; `render-incident-html.test.ts`
  summary/CI/email/manifest/history/client pins; `test/helpers/asset-pins.ts`
  `CLIENT_SCRIPT_SHA256`/`REPORT_CSS_SHA256`; image/CSS/locale assets; default
  report/JSON/CI/email/PDF/history/manifest/index bytes.
- Capability/version pins listed in D6 stay byte-identical relative to the
  measured baseline; only help/bare usage pins change.
- `test/report/display-uri-hardening-s9.test.ts` `dist/display-path.d.ts`
  declaration hash and public declaration pin equal the measured pre-change
  baseline and only move if the build actually changes them (no
  `display-path.ts` edit planned).

Deliberate re-pins after implementation (measure, never guess):

- New internal module `src/report/redact-text.ts` adds
  `dist/report/redact-text.d.ts` (one new declaration). Changed declarations
  include at least `dist/options.d.ts`, `dist/email.d.ts`,
  `dist/ci.d.ts` only if CI declarations change (no CI option planned),
  `dist/summary.d.ts` (`SummarizeIndexOptions`), `dist/loaded-run.d.ts`
  (`LoadedRunFacts`), `dist/report/model.d.ts` (optional 4th parameter),
  `dist/render/types.d.ts` (`RenderOptions`),
  `dist/cli/options.d.ts`, `dist/cli/plan.d.ts`; `dist/index.d.ts` re-exports
  types and may remain byte-identical but is measured. `dist/compat/*`
  declarations stay unchanged.
- `test/fixtures/build/parity.json` and `test/tooling/build-parity.test.ts`:
  record the measured pre-change declaration/dist/tarball counts and manifest
  hash at implementation start; add the new declaration and its changed hashes
  (one more declaration, dist entry and tarball entry than that measured
  baseline), re-measure `declarationManifest.sha256` and
  `EXPECTED_MANIFEST_SHA256`; `publicDeclarationHashes`/
  `EXPECTED_PUBLIC_HASHES` and `test/tooling/report-surfaces.test.ts` index hash
  re-pinned only if the built file changes. `test/report/display-uri-hardening-
  s9.test.ts` parity counts/manifest prefix/ceilings updated in the same commit
  (explicit intentional pin, like prior slices); the report prefix equals the
  measured pre-change baseline.
- `bundles` `preChangeBytes` set to measured new `dist/cli.js` / `dist/index.js`
  sizes against the measured pre-change baseline with standard
  `floor(preChangeBytes * 1.02)` ceilings; measure compat bundle sizes and
  ceilings from the same pre-change baseline and record any delta (expected
  unchanged; 0.9.2 baseline indicative 18,761 B/300 B with 19,136 B/306 B
  ceilings); `dist`/tarball file sets update only for the new declaration. Run
  `npm run parity:update -- "--baseline=opt-in path redaction over email metadata on 0.9.2 release on 0.9.0 baseline 2b57000"`
  through npm (never invoke the script directly on Windows; the baseline string
  keeps the `2b57000` and `0.9.0` tokens asserted by
  `test/tooling/build-parity.test.ts`); package version stays at the measured
  pre-change version (0.9.2 at the time of writing; no version bump).
- Size ratchet: new internal file stays under the `src` 600/900 physical-line
  thresholds; `src/display-path.ts` stays at 1,118 (pinned ceiling untouched);
  no new root filename (`src/report/` is a subfolder). New tests stay under
  their thresholds; do NOT add new files under `test/fixtures/` or edit
  fixture inputs; `test/fixtures/build/parity.json` is the only intentional
  edit under `test/fixtures/`, re-pinned in task 4.1 (the governance guard pins
  172 fixtures and AGENTS freezes the folder). Synthetic redaction inputs stay
  inline in test files or are generated in temporary directories at test time.

### D8 — Documentation and evidence

Docs to update (stale claims must not survive): `SECURITY.md`,
`docs/LIMITATIONS.md` (Producer payload row; Display URI row's B-068 note;
Email summary row), `docs/AGENT-INTERFACE.md` (API/options/CI/email/help and
modifier/capabilities note), `docs/EMAIL.md`, `docs/CI.md`,
`docs/PLAYWRIGHT-JSON.md`, `docs/ARCHITECTURE.md`, `docs/AGENT-SNIPPET.md`,
`llms.txt`, `README.md`, `docs/PRODUCT.md`, `DESIGN.md`, `docs/COMPATIBILITY.md`,
`docs/I18N.md` (redaction is locale-independent and adds no keys),
`docs/CHANGELOG.md` (0.10.0 Unreleased Added/Security entry),
`docs/BACKLOG.md` (resolve B-068 with link to this change and limit
statement), `docs/DROP-IN-VALIDATION.md` (host rows result).
`test/docs/email-errors-docs-s16.test.ts`, `test/docs/display-uri-docs-s9.test.ts`,
`test/docs/ci-history-s6-docs.test.ts` and other docs pins must stay green;
update pinned assertions only where the wording intentionally changes and add
a focused docs test for the new flag/limits/default.

Evidence to record in this change directory after implementation: Red run
results, measured bundle/declaration sizes and re-pinned hashes, default-byte
comparison evidence, host matrix rows (or approved exception), review results
and final gate output.

## 5. Hard parts and risks

1. **Free-text tokenisation is inherently approximate.** Boundary, form and
   delimiter rules are pinned by a table/boundary matrix and property tests;
   accepted trade-offs are documented (slash-led routes/regexes, space
   continuation, unquoted terminators, out-of-scope shapes). Negative tests
   cover relative paths, URLs, `and/or`, dates, `//comment`, `file:` prose and
   plain text so redaction does not become a blanket text rewrite.
2. **Leakage outside scope.** Secrets, non-path user names, screenshots/media,
   encoded/escaped forms and test-data fields remain untouched or out of scope;
   docs must not over-promise. Redaction is opt-in and remains a best-effort
   path-shape filter.
3. **Consistency across surfaces.** HTML/model and summary use the same leaf
   and the same pre-redaction ANSI/control handling; CI/index/email derive from
   the summary; DOM copy reads the redacted DOM. Tests compare HTML, JSON,
   `data-search`, clipboard, CI, index and email outputs on one synthetic input
   so surfaces cannot drift.
4. **Idempotence and double application.** Replacement output is relative or
   the sentinel; property tests cover `redactTextPaths(redactTextPaths(x)) ===
   redactTextPaths(x)` and summary-then-email double application. No rescanning
   of replacement avoids cascading changes.
5. **Performance on large logs/attachments.** Opt-in only; default path calls
   no scanner. Linear single pass with bounded lookahead/quote scan and whole
   candidate skipping; no regex backtracking; tests cover long non-path text,
   many tokens, malformed markers and 4 MB/large attachment text within linear
   bounds. `renderAnsiLog` still runs on redacted text.
6. **Byte and parity drift.** Extra module/options change declarations and
   bundle sizes; default output bytes must not change. Deliberate measured
   re-pins are isolated in one commit with proof that report/JSON/CI/email/
   manifest/history/index and asset pins did not move; `src/display-path.ts`
   and `src/render/report-client.ts` stay untouched to protect caps and pins.
7. **Compatibility and localization.** Compat ignores the unknown option with
   its existing warning; no catalog keys or translated strings are added;
   redaction is locale-independent and applies to test data in every locale.
8. **Test pins and docs drift.** Many docs tests pin wording; update docs and
   tests together, keep explicit capability pins unchanged, and do not add new
   files under `test/fixtures/**` or edit fixture inputs;
   `test/fixtures/build/parity.json` is the only intentional edit under
   `test/fixtures/`, re-pinned in task 4.1 (the governance guard pins 172
   fixtures and AGENTS freezes the folder). Keep synthetic redaction inputs
   inline in test files or generate them in temporary directories at test time.

## 6. Verification strategy

- Unit: token table (home POSIX/Windows/file/UNC/WSL, line/column, prose
  surround, quotes, spaces, delimiters, home-only sentinel, relative/URL/
  ordinary false positives), idempotence, linear/long input, default no-op;
  synthetic before/after inputs inline or in temporary directories (no
  `test/fixtures/` additions).
- Property (fast-check, existing devDependency, fixed seeds/bounded runs):
  idempotence, determinism, no raw synthetic user name/root for generated
  matched shapes, relative inputs unchanged.
- Model/summary/report: model fields and summary `steps[].message`; visible
  HTML, `data-search`, copy DOM content, attachment bodies/copy-log source,
  static/PDF source; default characterization/golden/chunk hashes unchanged.
- CLI/API/email/CI/compat: flag grammar/value forms/help/precedence/capabilities
  rejection, plan optional field, API/stream parity and non-boolean rejection,
  summary+CI+index redaction, email snippet redaction/validation/idempotence,
  compat warning/default bytes, default-report/JSON/CI/email/history/manifest/
  index hashes unchanged.
- Browser: Playwright e2e on Chromium/Firefox/WebKit with clipboard stub and
  search, static/no-JS, print/PDF source check, 320 px/200 % layout unaffected;
  full `npm run test:e2e` before merge.
- Gate: `openspec validate opt-in-path-redaction --strict` and
  `openspec validate --specs`, `npm run hygiene` (size ratchet), `npm run check`
  (typecheck, lint, knip, format, build, coverage), `npm run test:e2e`,
  `npm run package:check`; host rows 1–5 on the packed/built CLI (or approved
  written exception) recorded in `docs/DROP-IN-VALIDATION.md`.
- Reviews: PIR + DXR before code (spec gate); after implementation SCR, CR,
  DAR, STR, SEC and CMP (user-facing report feature), plus PSA if
  `AGENT-SNIPPET.md`/`llms.txt` change and PCA for the new scanner/bundle
  change; fix findings and re-run the gate.

## 7. Open questions

None blocking for implementation. The only judgment calls are the documented
free-text trade-offs (D3): treating slash-led tokens with at least two segments
as absolute paths, the space-continuation lookahead, and excluding secrets,
OCR, `~/`, single-backslash root paths and free-prose percent-encoded leading
markers. If maintainers prefer a narrow allow-list of POSIX roots instead of
any absolute path shape, that is a contract change before implementation; the
default proposal follows the canonical display-path rule.
