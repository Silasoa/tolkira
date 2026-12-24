# Spec Delta

## ADDED Requirements

### Requirement: Strip Playwright root separators in linear time

Playwright root pattern trailing `/` or `\` separator removal SHALL use linear character iteration without a quantified regex over trailing separators, preserving exact stripped root semantics and zero report byte changes for existing inputs.

#### Scenario: Trailing slash forms equivalent

- **WHEN** a Playwright root ends in `/`, `\`, mixed separator runs or multiple trailing separators
- **THEN** error path scrubbing strips the same root prefixes as the bare root
- **AND** separator-only roots such as `/` or `\` yield no root pattern

#### Scenario: No trailing-separator regex in rootPattern

- **WHEN** the `rootPattern` source in `src/input/playwright.ts` is inspected
- **THEN** it contains no quantified trailing-separator regex
- **AND** long separator runs are handled in linear time

### Requirement: Preserve source locations, rules and backgrounds for the extended model

With `--details`, the normalized model SHALL expose positive scenario source line (plus column where producers give it), real Rule name and real feature/rule background labels in feature-then-rule order; missing/zero/fractional locations and legacy synthetic backgrounds SHALL be omitted. JUnit SHALL NOT invent locations. Source URI SHALL be the display URI; legacy screenshots/attachments SHALL keep existing conversion/rendering/counts; no filesystem reads.

#### Scenario: Messages structure and location

- **WHEN** a Messages scenario inside a Rule with a real Background has a pickle
  location with positive line and column and is summarized with `--details`
- **THEN** the scenario has the positive `line` and `column`, the Rule `name`
  as `rule` and the real background label in `backgrounds`
- **AND** a synthetic or absent background is not listed
- **AND** the `uri` is the display URI with no raw home/drive path

#### Scenario: Playwright and legacy locations

- **WHEN** a Playwright spec has a positive line and column or a legacy JSON
  scenario has a positive `line`
- **THEN** Playwright exposes both positive integers; legacy exposes `line`
  only
- **AND** a Playwright run-level error pseudo-scenario, a missing/zero line, a
  fractional line or a JUnit testcase exposes no invented line/column
- **AND** inherited Playwright suite files and legacy status/duration behavior
  are unchanged

#### Scenario: Legacy screenshots and attachments unchanged

- **WHEN** a legacy JSON fixture with a screenshot embedding, text embedding and
  hook output is rendered and summarized with `--details`
- **THEN** every screenshot/attachment renders and counts exactly as without
  `--details`
- **AND** embedding media type/data handling and hook output behavior are
  unchanged
- **AND** the attachment bytes are not treated as source text or scrubbed

#### Scenario: No adapter behavior change without the model option

- **WHEN** the same adapters run without `--details`
- **THEN** existing parse errors, default report, summary, CI, email and
  attachment outputs remain byte-identical
- **AND** no file is read beyond the existing input loads

### Requirement: Build features for Messages without a feature document

Messages pickles without a Gherkin feature document SHALL get a deterministic synthetic feature grouped by source, named by `displayUri(uri)` or `Feature` when the display URI is empty, and appended after known features; HTML and summary `counts.features`/`feature` SHALL agree. Real features take precedence; ordinary named real-feature inputs stay byte-identical.

#### Scenario: Featureless failed scenario is visible

- **WHEN** a Messages fixture without any `gherkinDocument` contains a passed
  and a failed scenario with the same URI
- **THEN** the HTML report shows one feature row containing both scenarios and
  the failed scenario is visible without opening a missing feature
- **AND** JSON `counts.features` is 1 and the scenarios carry the same display
  URI fallback in `feature`
- **AND** tags, matrix counts, triage/incident links and row ordering agree

#### Scenario: Distinct and empty featureless sources

- **WHEN** two featureless scenarios have different URIs, or one has an empty
  URI
- **THEN** different URIs form separate synthetic features in first-appearance
  order
- **AND** the empty URI uses the stable `Feature` name without inventing a
  user name or path
- **AND** a real Gherkin feature for a URI is not duplicated by a synthetic one

#### Scenario: Nameless real feature and duplicate precedence

- **WHEN** a real feature has a missing, empty or whitespace-only name and its
  pickles share the feature through a duplicate URI or scenario AST id with
  different pickle URIs
- **THEN** every row uses the feature document's display URI or `Feature` when
  that display URI is empty across the HTML heading, detail meta, summary
  `feature` and baseline identity
- **AND** the first feature document wins for a duplicate URI and the last
  definition wins for a duplicate scenario AST id

#### Scenario: Old blank-name baselines

- **WHEN** a 0.8-style baseline contains `feature: ""` for a featureless row or
  `feature: ""` or whitespace for a blank-named real feature
- **THEN** 0.9 treats it as a different feature identity
- **AND** re-baselining with 0.9.0 is required

#### Scenario: Normal fixtures unchanged

- **WHEN** existing Messages, legacy, JUnit and Playwright fixtures are rendered
  and summarized without featureless or nameless real-feature inputs
- **THEN** their HTML, summary, baseline and email/history bytes are unchanged
- **AND** no synthetic feature row appears

### Requirement: Harden display-URI de-homing edges

Display-URI analysis SHALL canonicalize then redact once through fixed-point strict-UTF-8 decoding with gap transparency (`%HH` and leading-GAP retention), a terminal/control state machine, and one scheme/authority/path and `file:`/drive/UNC/dot/home pass. It SHALL be linear, idempotent, stateless and shared by `displayUri`/`analyzePath`; relative paths are never home/drive/file/dot-redacted, absolute forms emit canonical decoded visible text, and raw log/model/compat URIs stay unchanged.

#### Scenario: Multi-layer encoded names, separators and authority

- **WHEN** a URI contains encoded home names/separators or authority forms across more than four layers (for example `file:///%2525252568ome/<user>/proj/login.feature`, `file:///%2525252F...`, `file://<user>%2525252540localhost/home/<user>/proj/login.feature` or encoded `%6cocalhost`/`%40` userinfo)
- **THEN** the display URI drops the home marker and following user segment and exposes no local user name (`proj/login.feature` for the examples)
- **AND** the report, summary, manifest failure row, CI locations, copied failure URI, step-definition `source` labels and `--index` body agree
- **AND** `displayUri(displayUri(uri)) === displayUri(uri)`

#### Scenario: Encoded separators before authority userinfo and ordinary path `@`

- **WHEN** a `file:` URI has an encoded separator before `@` so the canonical stream splits userinfo across segments, for example `file://alice%5C%40localhost%5Chome%5Calice%5Cproj`, `file://alice%5C%40localhost%5Chome%5Calice%5Cproj%5Clogin.feature`, `file://alice%2F%40localhost%2Fhome%2Falice%2Fproj%2Flogin.feature`, `file://alice%2525252F%25252540localhost/home/alice/proj/login.feature`, `file://alice%2525255C%25252540localhost%5Chome%5Calice%5Cproj%5Clogin.feature`, `file://alice%2Fbob%40localhost/login.feature`, `file://alice%2Fbob%40localhost/home/alice/proj/login.feature` or `file://alice%5Cbob%5C%40localhost`, or an ordinary path contains `@` such as `file:///home/alice/proj/login%40x.feature`, `file:///home/alice/proj/@scope/pkg/login.feature` or `file://localhost%5Chome%5C<user>%5Cproj/login%40x.feature`
- **THEN** when authority segment `0` is non-empty and the first later segment `k >= 1` containing a visible `@` exists, segments `0..k` fold through the last visible `@` in segment `k`: pre-`@` userinfo is dropped, the host is the trimmed tokens after the last `@` (empty/`localhost` removed; a remote host becomes the first path segment), and path tokens start after segment `k`'s terminating `/`; a literal `userinfo@host` inside segment `0` is stripped as before, and any `GAP` in the authority region (segment `0`, or segments `0..k` in the fold case) drops the whole region without emitting its tokens; if the joined authority-region tokens (segments `0..k` ignoring separators, edge visible whitespace trimmed) or the host tokens contain a home/homePrefix marker (`home`, `Users`, `Documents and Settings`, trailing visible dots/spaces ignored, gap-tolerant including the homePrefix form), with a visible `@` treated as a marker boundary (split the joined authority-region tokens and host tokens on every visible `@` and test each resulting part gap-tolerantly as a standalone candidate: part edge ends the marker, trailing dots/spaces and `GAP` tokens allowed, empty parts ignored, so marker matching ignores surrounding userinfo), the hidden authority still counts as a home root: a synthetic home segment is prepended after the dropped authority, before the path tokens, so empty/GAP-only/whitespace/dot segment skipping, `..` resolution with home-root protection and drive/file + `mnt`+letter removal run first, and the home-pair rule then drops the synthetic home, any immediately following home/homePrefix segments and the next surviving path segment as the user (continuing over immediately following gap-containing segments when that user segment contains a gap; surviving = after segment skipping, dot/`..` resolution and removal passes), so the user segment is never emitted (for example, fold `file://Use/rs\u0007@localhost/alice/proj/login.feature` -> `proj/login.feature` with `absolute: true`, parts `['proj','login.feature']`; pipeline-order `file://Use\u0007rs/../alice/proj/login.feature`, `file://Use\u0007rs/./alice/proj/login.feature`, `file://Use\u0007rs/C:/alice/proj/login.feature`, `file://Use\u0007rs/\u0007/alice/proj/login.feature` -> `proj/login.feature` with `absolute: true`, parts `['proj','login.feature']`; `file://Use\u0007rs` and `file://Use\u0007rs/alice` -> `""` with `absolute: true`, parts `[]`; privacy-first over-drop `file://Use\u0007rs/share/proj/login.feature` -> `proj/login.feature`)
- **AND** the fold is skipped when a home/Users/Documents marker appears among segments `0..k-1` (or segment `0` is empty), so those three ordinary path `@` examples are preserved: they display `proj/login@x.feature`, `@scope/pkg/login.feature` and `proj/login@x.feature` (not `x.feature` or `scope/...`)
- **AND** the first example returns `proj` with parts `['proj']`; the login fold examples return `proj/login.feature` with `absolute: true` and parts `['proj','login.feature']`; the three split pre-`@` repros return `login.feature` (`parts: ['login.feature']`), `proj/login.feature` (`parts: ['proj','login.feature']`) and `""` (`parts: []`) with `absolute: true`
- **AND** no surface contains `alice`, `bob` or `@localhost`

#### Scenario: CSI drive-colon guard and gap-aware drive matching

- **WHEN** a URI contains a CSI sequence before a decoded drive colon and `Users`/`home`, for example `a\u001b[%3A/Users/alice/proj/login.feature`, `a\u001b[%3A/home/alice/proj/login.feature`, `a\u001b[0%3A/Users/alice/proj/login.feature`, `a%1B[%3A/Users/alice/proj/login.feature`, `a%1B[%3A%5CUsers/alice/proj/login.feature`, `a\u001b[0C%3A/Users/alice/proj/login.feature`, `\u001b[0C%3A/Users/alice/proj/login.feature`, `a\u001b[%3A%5CUsers%5Calice%5Cproj%5Clogin.feature`, `a\u001b[%3A\u0007/Users/alice/proj/login.feature`, `a\u001b[%3A\u001b[0m/Users/alice/proj/login.feature` or `\u001b[0f%69le:/home/<user>/proj/login.feature`
- **THEN** a visible `:` inside CSI followed gap-transparently by `/` or `\` (skipping removable controls/escape spans between `:` and the separator) aborts the CSI before `:` (one `GAP` for the CSI prefix, `:` reprocessed in `GROUND`); when the CSI already completed at a letter, the remaining `a`/`GAP` plus `:` still matches a drive token gap-tolerantly, and a leading `GAP` is retained so it can supply the swallowed drive letter or `file:` letter
- **AND** `GAP` substitution for `[A-Za-z]:`/`file:` is restricted to swallowed letters with a visible colon; relative `a\u0007/b` stays relative and displays `a/b` (`absolute: false`, `parts: []`), and `a\u0007/Users/alice/proj/login.feature` displays `a/Users/alice/proj/login.feature` (`absolute: false`, `parts: []`)
- **AND** every CSI/`file:` example displays `proj/login.feature` with `absolute: true`, parts `['proj','login.feature']` and no `alice`

#### Scenario: Clean relative byte identity and canonical relative emission

- **WHEN** a relative URI is analyzed whose canonical visible text equals the input, such as `features/login.feature`, `./features/login.feature`, `home/<user>/proj/login.feature`, `features/%FF.feature`, `src/features/login.feature`, `http://host/path` or `""`
- **THEN** `displayUri` returns the input byte-for-byte (including scheme-like `http://host/path`, which is classified relative and not guard-stripped)
- **AND** `analyzePath` returns `{ absolute: false, path: input, parts: [] }`
- **AND** no user-name removal applies to relative paths

#### Scenario: Relative canonicalization and never-redaction

- **WHEN** a relative URI contains valid percent escapes, backslashes, controls or edge whitespace, for example `features/caf%C3%A9.feature`, `features/login%20x.feature`, `features\login.feature`, `.\features\login.feature`, `features/a%00b.feature`, `home/alice/\u0007proj/login.feature`, `home/\u0007alice/./proj/../login.feature`, `C:Users/\u0007alice/proj/login.feature`, `features/file:\u0007home/alice/proj/login.feature`, `a\u0007/b` or `a\u0007/Users/alice/proj/login.feature`
- **THEN** `displayUri` emits canonical visible text trimmed at both ends (`features/café.feature`, `features/login x.feature`, `features/login.feature`, `./features/login.feature`, `features/ab.feature`, `home/alice/proj/login.feature`, `home/alice/./proj/../login.feature`, `C:Users/alice/proj/login.feature`, `features/file:home/alice/proj/login.feature`, `a/b`, `a/Users/alice/proj/login.feature`)
- **AND** relative paths are never home/drive/file/dot-redacted: home, `..`, drive-relative and `file:`-looking segments stay in the relative text, `a\u0007/b` is not a drive token because the colon must be visible, and `analyzePath` returns `{ absolute: false, path: emitted, parts: [] }` (for example `features\login.feature` -> `{ absolute: false, path: 'features/login.feature', parts: [] }`, `a\u0007/b` -> `{ absolute: false, path: 'a/b', parts: [] }`)
- **AND** a `file:` scheme form without a slash is an absolute/file form, not relative (`file:home/<user>` de-homes to `""`; `file:home/<user>/proj/login.feature` de-homes to `proj/login.feature`)

#### Scenario: Absolute canonical decoded display

- **WHEN** an absolute/file/drive/UNC/authority URI has valid percent escapes or controls (for example `file:///home/<user>/proj/caf%C3%A9.feature`, `file:///home/<user>/proj/login%20x.feature`, `file:///home/<user>/proj/%68ello.feature`, `file:///home/<user>/proj/a%2Fb.feature`, `file:///home/<user>/proj/%4\u00071.feature`, `file:///home/<user>/proj/%C3%\u0007A9.feature` or a segment with an ANSI escape)
- **THEN** the display URI is canonical decoded visible text (`proj/café.feature`, `proj/login x.feature`, `proj/hello.feature`, `proj/a/b.feature`, `proj/A.feature`, `proj/é.feature`, controls removed)
- **AND** `analyzePath` returns `{ absolute: true, path, parts }` with redacted parts and canonical analysis path (`file:///home/<user>/proj/login.feature` -> `{ absolute: true, path: '///home/<user>/proj/login.feature', parts: ['proj','login.feature'] }`)
- **AND** decoded separators/backslashes become `/`, no re-encoding is applied, and invalid literal percent/UTF-8 bytes remain literal (for example `%FF`, `%E0%80%80`, `%C3%28` -> `%C3(`; `%C3%07%28` -> `%C3(`; `%C3%07%A9` -> `é`; `%4\u00071` -> `A`; `%C3%\u0007A9` -> `é`)
- **AND** the emitted absolute display result contains no Cc/Cf/Cs/bidi/ANSI/line control, does not start with a scheme, drive or absolute marker, and is empty instead of falling back to a raw path (relative emissions are not guard-stripped and may start with scheme-like text such as `http://host/path`)

#### Scenario: Adjacent home segments and Windows canonicalization

- **WHEN** an absolute URI contains `home/home/<user>/proj`, trailing dot/space home segments such as `Users.`/`Users /<user>/proj` or encoded equivalents, or a `..` segment that would cancel a home root
- **THEN** the home pair and user segment are removed and no user name remains (`proj/login.feature`)
- **AND** a `..` segment cannot cancel a home root or restore a removed user segment
- **AND** dot and `..` resolution happens before the home rule, all-dot+space segments are skipped when the first visible non-gap token after trimming is `.`, and a home-only path displays empty

#### Scenario: Drive, mount and WSL removal order

- **WHEN** an absolute URI combines a drive token and a WSL mount, for example `file:///C:/mnt/c/Users/<user>/proj/login.feature`, `/C:/mnt/c/Users/<user>/proj/login.feature`, `//mnt/c/Users/<user>/proj/login.feature` or `file:/mnt/c/Users/<user>/proj/login.feature`
- **THEN** leading drive/file segments are removed before the `mnt`+letter check, then the home pair is removed
- **AND** every example displays `proj/login.feature` with parts `['proj','login.feature']` and no user name (never `c/proj/login.feature` or `mnt/c/proj`)

#### Scenario: Encoded authority, userinfo and hidden markers

- **WHEN** a `file:` URI has encoded authority/userinfo/separators, a hidden authority gap (`file://<user>\u001b[0@localhost/home/<user>/proj/login.feature`, `file://alice\u001b[0@localhost/home/<user>/proj/login.feature`), a hidden home-root authority (`file://Use\u0007rs/alice/proj/login.feature`, `file://h\u0007ome/alice/proj/login.feature`, `//Use\u0007rs/alice/proj/login.feature`, fold `file://Use/rs\u0007@localhost/alice/proj/login.feature`, host-after-`@` `file://alice@h\u0007ome/alice/proj/login.feature`, `@`-boundary `file://Use\u0007rs@localhost/alice/proj/login.feature`, `file://h\u0007ome@localhost/alice/proj/login.feature`, `//Use\u0007rs@localhost/alice/proj/login.feature`, `file://alice@h\u0007ome@localhost/alice/proj/login.feature`, `file://Use\u0007rs@localhost/alice`, `file://h\u0007ome/proj/login.feature`, over-drop `file://Use\u0007rs/share/proj/login.feature`, pipeline-order `file://Use\u0007rs/../alice/proj/login.feature`, `file://Use\u0007rs/./alice/proj/login.feature`, `file://Use\u0007rs/C:/alice/proj/login.feature`, `file://Use\u0007rs/\u0007/alice/proj/login.feature`, `file://Use\u0007rs@localhost/../alice/proj/login.feature`, no-path `file://Use\u0007rs` and user-only `file://Use\u0007rs/alice`), controls inside a home marker (`file:///ho\u0007me/<user>/...`, `file:///ho\u001b[0me/<user>/...`, chained escape spans) or a malformed CSI aborted by a control (`file:///home/a\u001b[%1b%30m/\u0007lice/proj/login.feature`)
- **THEN** authority userinfo is stripped, empty/`localhost` hosts are removed, remote hosts become the first redacted segment, and any authority region containing a gap is dropped without emitting its host or userinfo; if the authority-region tokens (segments `0..k` joined, ignoring segment separators, edge visible whitespace trimmed) or the host tokens (trimmed tokens after the last visible `@`, or the whole segment when no visible `@`) contain a home/homePrefix marker (`home`, `Users`, `Documents and Settings`; ASCII-case-insensitive, trailing visible dots/spaces ignored, gap-tolerant including the homePrefix form), with a visible `@` treated as a marker boundary (split the joined authority-region tokens and host tokens on every visible `@` and test each resulting part gap-tolerantly as a standalone candidate: trim edge visible whitespace, the part edge ends a marker allowing trailing visible dots/spaces and trailing `GAP` tokens, empty parts are ignored, `@` never matches marker text, so marker matching ignores surrounding userinfo and any matching part counts), the hidden authority counts as a home root: a synthetic home segment is prepended after the dropped authority, before the path tokens, so empty/GAP-only/whitespace/dot segment skipping, `..` resolution with home-root protection and drive/file + `mnt`+letter removal run first, and the home-pair rule then drops the synthetic home, any immediately following home/homePrefix segments and the next surviving path segment as the user (continuing over immediately following gap-containing segments when that user segment contains a gap; surviving = after segment skipping, dot/`..` resolution and removal passes), so the user segment is never emitted; otherwise behavior is unchanged
- **AND** hidden home-root authority examples display `proj/login.feature` with `absolute: true` and parts `['proj','login.feature']` (`file://Use\u0007rs/alice/proj/login.feature`, `file://h\u0007ome/alice/proj/login.feature`, `//Use\u0007rs/alice/proj/login.feature`, fold `file://Use/rs\u0007@localhost/alice/proj/login.feature`, `file://alice@h\u0007ome/alice/proj/login.feature`, `@`-boundary `file://Use\u0007rs@localhost/alice/proj/login.feature`, `file://h\u0007ome@localhost/alice/proj/login.feature`, `//Use\u0007rs@localhost/alice/proj/login.feature`, `file://alice@h\u0007ome@localhost/alice/proj/login.feature`, pipeline-order `file://Use\u0007rs/../alice/proj/login.feature`, `file://Use\u0007rs/./alice/proj/login.feature`, `file://Use\u0007rs/C:/alice/proj/login.feature`, `file://Use\u0007rs/\u0007/alice/proj/login.feature`, `file://Use\u0007rs@localhost/../alice/proj/login.feature`), with `file://h\u0007ome/proj/login.feature` -> `login.feature` (`absolute: true`, parts `['login.feature']`), `file://Use\u0007rs`, `file://Use\u0007rs/alice` and `file://Use\u0007rs@localhost/alice` -> `""` (`absolute: true`, parts `[]`), and privacy-first over-drop `file://Use\u0007rs/share/proj/login.feature` -> `proj/login.feature`; the existing hidden-authority examples `file://alice\u001b[0@localhost/home/<user>/proj/login.feature` and `file://<user>\u001b[0@localhost/home/<user>/proj/login.feature` stay `proj/login.feature` because the CSI consumes `@`, no visible `@` boundary applies, and their authority tokens/host do not match a home marker
- **AND** the authority `@` fold applies when segment `0` is non-empty and the first later segment `k >= 1` containing a visible `@` exists, folding segments `0..k` through the last `@` and dropping userinfo so pre-`@` text is never emitted; it is skipped when a home/Users/Documents marker appears among segments `0..k-1` (or segment `0` is empty), and any `GAP` in the authority region drops the whole region (preserving the hidden home-root rule above); a literal `userinfo@host` inside segment `0` strips userinfo, while ordinary path `@` is preserved (`file:///home/alice/proj/login%40x.feature` -> `proj/login@x.feature`, `file:///home/alice/proj/@scope/pkg/login.feature` -> `@scope/pkg/login.feature`, `file://localhost%5Chome%5C<user>%5Cproj/login%40x.feature` -> `proj/login@x.feature`); split pre-`@` userinfo folds never emit `alice`/`bob`/`@localhost` (`file://alice%2Fbob%40localhost/login.feature` -> `login.feature`, `file://alice%2Fbob%40localhost/home/alice/proj/login.feature` -> `proj/login.feature`, `file://alice%5Cbob%5C%40localhost` -> `""`)
- **AND** gap-aware token matching recognizes hidden home markers and drops merged user fragments so no `lice`/user fragment remains (the malformed CSI example displays `proj/login.feature`; `file:///ho\u001b[0me/<user>/...` and `//server/Users/<user>%1B%5D/...` follow the examples in `design.md` §5.3.3)
- **AND** no user name appears in display or machine/CI surfaces

#### Scenario: Malformed input, lone surrogates and unterminated strings

- **WHEN** a URI has invalid percent escapes (`%ZZ`, `%2`, trailing `%`), invalid/overlong/truncated UTF-8 (`%FF`, `%E0%80%80`, `%C3%28`), a control joining UTF-8 bytes or a control inside `%HH` (`%C3%07%A9`, `%C3%07%28`, `%4\u00071`, `%C3%\u0007A9`), a lone UTF-16 surrogate (`Cs`), an unterminated 7-bit OSC (`%1B%5D`) or an unterminated 8-bit C1 string introducer
- **THEN** invalid escapes/UTF-8 stay literal and stable, later valid escapes still decode, and joined/control-split escapes decode (`features/%4\u00071.feature` -> `features/A.feature`; `é` for `%C3%07%A9`, `%C3%\u0007A9`; `%C3(` for `%C3%07%28`)
- **AND** lone surrogates are removed to a gap and never emitted (`features/a\uD800b.feature` -> `features/ab.feature`)
- **AND** unterminated string sequences consume the remainder, yielding an empty display for the home example and `server` for the UNC example, without exposing a user name
- **AND** every result is deterministic and idempotent

#### Scenario: Pathological `%`, linear cost and unchanged evidence

- **WHEN** a URI of many malformed `%` segments, deep nested encodings, repeated escapes/gaps or 4 MB long/mixed segments is analyzed
- **THEN** analysis completes within the linear-time/memory budget without backtracking, recursion or global mutable state (pending percent/UTF-8 buffers are bounded; the token stack is O(n) and may hold long `GAP` runs)
- **AND** attachment/log bodies, raw model URIs and compatibility raw URIs remain unchanged
- **AND** no new dependency or filesystem read is introduced

#### Scenario: Baseline migration

- **WHEN** an existing baseline contains old encoded, edge or relative-canonical display URIs
- **THEN** stored baseline URIs are re-normalised through `displayUri` when compared, so some old encoded URIs still match; mismatches arise only where the fallback feature changed or the old stored display text differs after re-normalisation
- **AND** old baseline fallbacks may still render stale user-name text until re-baselined with 0.9.0; there is no automatic baseline migration

### Requirement: Accept Playwright file-level grouping

The CLI SHALL accept `--playwright-group-by project|file` (default `project`, exact lowercase; invalid exits 2) and file APIs SHALL accept `playwrightGrouping?: 'project' | 'file'` (not stream/compat). `file` mode SHALL create one feature per project+file named `project ? file` (or file) with describe rules, inherited file and unchanged scenario URI/line/tags/order; summary, HTML and baseline agree. Default mode stays byte-identical; baselines need the same grouping mode.

#### Scenario: Multi-file project splits in file mode

- **WHEN** one Playwright project has tests in two files and
  `--playwright-group-by file` is used
- **THEN** the report has two features named with project and file
- **AND** rule names contain the describe path without duplicating or losing
  identity
- **AND** summary feature names and baseline matching use the same feature names
- **AND** the same run without the flag keeps the single project feature and
  byte-identical 0.8.0 output

#### Scenario: Projects, inheritance and errors

- **WHEN** the same file runs in two projects, a spec omits `file`, or a report
  has run-level errors
- **THEN** file mode keeps one feature per project+file
- **AND** an omitted spec file uses the enclosing suite file
- **AND** run-level errors keep the Playwright errors feature
- **AND** no project still uses the file feature name

#### Scenario: Invalid values and API boundary

- **WHEN** `--playwright-group-by` is missing a value, empty or an unknown/case
  variant value
- **THEN** the CLI exits 2 before reading inputs or writing output
- **WHEN** an API caller passes an invalid `playwrightGrouping`
- **THEN** it rejects with a clear error naming the option

### Requirement: Read inputs and compat scans through one bounded handle

The input loader and compat `ignoreBadJsonFile` scan SHALL each open a
resolved file once read-only/non-blocking, check the opened descriptor with
`fstat` for a regular file, enforce the 100 MB guard before reading, read at
most the descriptor size and close on every path. Existing bytes, duplicate/BOM
handling, warnings, cap order and error/cap behavior SHALL stay unchanged.

#### Scenario: Loader reads the checked file

- **WHEN** a resolved regular input is loaded
- **THEN** one open/fstat/read handle is used, the per-file cap is checked
  before reading, bytes/duplicate hashing/parse results equal the previous
  `readFile` path, and the handle closes on success, parse error, cap error or
  non-regular file

#### Scenario: Hostile shapes and caps

- **WHEN** a resolved path is a directory, FIFO or device (POSIX skip on
  unsupported hosts), unreadable or missing, exactly 100 MB or one byte over,
  or grows after open
- **THEN** the existing `Unsupported input: <file>`, cap error or normal
  success behavior applies with bounded memory/time and no path re-open between
  check and read
- **AND** raw Node syscall wording is not pinned: an open failure detail may
  say `open` instead of `stat` for a vanished resolved path

#### Scenario: Compat scan parity

- **WHEN** `ignoreBadJsonFile` scans `jsonDir` with valid, malformed,
  non-feature, oversized, non-regular and total-cap-exceeding files
- **THEN** the same warnings (`skipped invalid JSON file ...`,
  `skipped oversized JSON file ...: over 100 MB`), cap rejection, valid file
  list and generated report bytes match the current contract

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
- **AND** non-string `element.keyword` gets a clean `keyword must be a string.` message, non-string `element.type` failures strip leading `TypeError:` via the clean catch, and stderr contains no `TypeError:` text with no target output file written (existing `test/legacy.test.ts:741` `Invalid legacy JSON` pin stays green)

#### Scenario: Valid legacy shapes and screenshot embeddings stay unchanged

- **WHEN** a valid legacy step has omitted `arguments`, `[]`, `[{}]`, string `arguments[].content`, `rows` data tables, string `docString` or record `docString` with string `content`/`value`, and a step carries a base64 PNG `embeddings` screenshot
- **THEN** all steps and the screenshot attachment parse and render exactly as before (attachment counts, media types and inline rendering unchanged)
- **AND** an omitted or `null` `keyword` stays valid

#### Scenario: Snake-case doc_string remains pre-existing unread adapter behavior

- **WHEN** legacy input carries snake_case `doc_string` with `value`/`content_type` (as in `test/fixtures/legacy/cucumber-jvm-hook-output.json`) instead of camelCase `docString`
- **THEN** S28 validation covers camelCase `docString` read by the adapter and does not reject `doc_string`; snake_case `doc_string` remains pre-existing unread adapter behavior untouched by S28

## MODIFIED Requirements

### Requirement: Keep skipped attachments out of the summary

Skipped path-attachment names, reasons, roots, paths and entries SHALL remain out of the summary, CI text and email; attachment counts/bytes cover rendered final attachments only. Without `--details` the summary SHALL keep schema 2 with no skip field; with `--details` it MAY add only count-only `warnings.skippedAttachments` (0 allowed, no names/paths) matching the manifest count. The HTML report MAY name skips; the CLI warning stays count-only; the manifest agrees.

#### Scenario: Summary unchanged

- **WHEN** a Playwright attachment is skipped and the run uses summary/CI
  without `--details`
- **THEN** the summary attachment count and bytes only describe rendered
  attachments
- **AND** no warning field, name or path appears in the JSON summary
- **AND** skip names appear only in the HTML report and the CLI warning carries
  the count

#### Scenario: Detail summary count only

- **WHEN** the same run uses `--json --details`
- **THEN** `summary.warnings.skippedAttachments` equals the run-level skipped
  count and manifest value
- **AND** no attachment name, reason, configured root or path appears in the
  summary
- **AND** summary attachment counts/bytes still exclude skipped attachments

#### Scenario: No details flag

- **WHEN** `--details` is absent
- **THEN** no `warnings` field appears and schemaVersion stays 2
- **AND** existing default JSON/CI/email bytes are unchanged

### Requirement: Keep retry evidence out of machine outputs

Earlier-attempt statuses, messages, images, attachment details and evidence SHALL remain out of the JSON summary, CI text, email and history; the summary scenario SHALL remain the final attempt with schema 2 and history schema 1/2. Without `--details` no retry/flaky field is added; with `--details` only aggregate optional positive `retries`, `flaky: true` and run-level `flaky` are permitted, with no earlier status/message/duration/attachment/step text.

#### Scenario: Summary unchanged

- **WHEN** a retried Playwright or Messages scenario is summarized without
  `--details`
- **THEN** its summary scenario is the final attempt
- **AND** no earlier-attempt or retry field appears in the JSON
- **AND** existing CI/email/history bytes are unchanged

#### Scenario: Detail aggregate only

- **WHEN** a retried scenario is summarized with `--details`
- **THEN** it may carry `retries` and `flaky: true` plus the run-level `flaky`
  count
- **AND** no earlier status, message, duration, attachment or earlier start
  appears
- **AND** final-attempt counts, attachment totals and history behavior stay
  final-attempt-only

### Requirement: Map Playwright hierarchy and projects

The adapter SHALL preserve Playwright project, file and describe context: by default a project becomes the feature grouping (file without project), file+describe becomes the rule, a spec becomes a scenario, inherited suite files apply, explicit spec file wins and run errors stay the errors feature. Opt-in `file` grouping splits per project+file per the added requirement and keeps scenario URI/line/tags/order; default mode stays byte-identical; baselines need the same grouping mode.

#### Scenario: Projects are distinct

- **WHEN** one spec ran in projects `chromium` and `firefox`
- **THEN** the report contains a scenario for each project
- **AND** under default grouping the project names are visible in the feature
  grouping
- **AND** under file grouping each project+file is its own feature

#### Scenario: One project with several files

- **WHEN** two files run in the same project
- **THEN** default grouping shares the project feature and keeps file paths in
  rules
- **AND** file grouping creates one feature per project+file

#### Scenario: Nested describes are preserved

- **WHEN** a spec is nested under several `test.describe` suites
- **THEN** the describe titles appear in the rule path
- **AND** trailing `@tag` tokens are removed from the scenario and rule names

#### Scenario: Scenario order is deterministic

- **WHEN** tests with and without path attachments share a suite
- **THEN** model and generated ids follow the source order
- **AND** attachment I/O cannot reorder scenarios
- **AND** rendering the same input twice yields identical HTML

#### Scenario: Tags and annotations survive

- **WHEN** a spec has Playwright tags or test annotations
- **THEN** the tags are normalised to `@tag` and available to search and filters
- **AND** annotation type and description are visible in the scenario description

#### Scenario: Spec without a file inherits the suite file

- **WHEN** a suite carries `file: "a.spec.ts"`, no project is present and one of
  its specs omits `file`
- **THEN** the scenario URI is `a.spec.ts`
- **AND** the rule name contains `a.spec.ts`
- **AND** the feature name is `a.spec.ts`
- **AND** `playwright.spec.ts` does not appear

#### Scenario: Project stays the feature grouping

- **WHEN** a spec without `file` runs in project `chromium` under a suite with
  `file: "a.spec.ts"`
- **THEN** the default feature name remains `chromium`
- **AND** the scenario URI and rule name use `a.spec.ts`

#### Scenario: File mode project grouping

- **WHEN** the same spec runs with file grouping
- **THEN** the feature is `chromium › a.spec.ts`
- **AND** the scenario URI/line and file inheritance stay unchanged

#### Scenario: Grouping mode and baseline identity

- **WHEN** a report is generated in one grouping mode and compared with a
  baseline generated in the other mode
- **THEN** feature identities do not match
- **AND** documentation/changelog instruct regenerating the baseline with the
  same `--playwright-group-by`/`playwrightGrouping` mode
