# Email summary

`--email <file>` writes one self-contained HTML email summary from the same
result files and the same locale as the report. It is opt-in: without the flag
no email file is created and the one-file report default is unchanged.

The email is a small at-a-glance body for a status mail, a chat message or a CI
mail step. The full report stays the detailed artifact and, when one is written,
is attached or shared separately. Tolkira never sends mail, opens a connection or
talks to a mail server; it writes one HTML file.

Every rendered email includes one shared `h2{overflow-wrap:anywhere}` base
style rule (27 B); the failed-section heading wraps anywhere where rendered in
all locales, metadata on/off and failed or all-passed runs (an all-passed run
keeps its no-failure heading). Only an empty run (no scenario rows) has no
failed-section heading. A metadata-free empty run has no `<h2>` and carries the
rule alone, while a rendered non-empty metadata heading uses the same rule.
Emails rendering a non-empty metadata block stay byte-identical to the pre-B-099
output for the same summary, options and clock; metadata-free, metadata-off and
empty/omitted-metadata default emails gain only that 27 B rule and equal each
other.

```shell
# Email next to the report; the email names report.html
tolkira test-results/ --out report.html --email email.html

# Email as the only output; it states that no full report is attached
tolkira test-results/ --email email.html

# List up to ten failed scenarios instead of the default five
tolkira test-results/ --email email.html --email-limit 10

# Add one short failure snippet per listed failed row
tolkira test-results/ --email email.html --email-errors

# Redact home/absolute path tokens in those failure snippets (off by default)
tolkira test-results/ --email email.html --email-errors --redact-paths

# Include explicit --meta entries in the email (off by default; needs --email)
tolkira test-results/ --email email.html --email-meta --meta Branch=main --meta Build=42 --meta PR=17

# Email plus machine output; stdout stays JSON only
tolkira test-results/ --out report.html --email email.html --json > summary.json

# PDF first, then the email that names it; no report HTML
tolkira test-results/ --pdf report.pdf --email email.html

# German email without a report
tolkira test-results/ --email email.html --locale de
```

## CLI and API

`--email` is an output like `--out`, not a mode. It composes with `--out`,
`--json`, `--ci`, `--ci-out`, `--manifest`, `--index`, `--pdf` and `--history`,
alone or together; `--ci-out` still requires `--ci markdown`. At least one input
and a non-empty email path are
required. The
CLI confirms the file with `Email written to <path>` only when stdout is free
(the email alone or with `--out`); with `--json` or `--ci` on stdout, the machine
output is unchanged and no extra line is printed. With `--ci-out`, the CI text
goes to the file, so stdout is free for the normal report and email
confirmations unless `--json` also uses stdout.

`--title` sets the heading and the suggested subject; `--accent` sets the top
border colour even when no report is written. A title that carries a branch or
build name therefore carries it into the email.

`--locale` applies to the email as well as the report and is accepted with
`--email` even without `--out`; `--pdf` is the other report-like output that
accepts `--locale`. With only `--json` or `--ci`, it remains a usage
error, and the CLI, JSON and CI text stay English.

`--email-limit <n>` sets how many failed scenarios the email lists. It accepts
only a strict decimal integer from 1 to 50 (default 5), needs `--email`, and an
invalid, missing or non-positive value exits 2 before any input is read or
output written. Library callers use `EmailOptions.maxFailed` with the same
1–50 integer range and default 5; an invalid value throws an error naming
`maxFailed`. With the default 5 this option itself leaves email bytes
unchanged relative to the default email (the shared 27 B
`h2{overflow-wrap:anywhere}` heading rule is in every email); the S8/S9
caveats still apply: S8 fallback feature names for featureless pickles or
missing, empty or whitespace-only real feature names change
`counts.features` and `scenario.feature` text, and S9 canonicalized
`displayUri` changes email text where that fallback name derives from
`displayUri`; 50 rows with typical long names stay under the 100 KB budget,
while escape-heavy names or messages can exceed it.

`--email-errors` adds one short failure snippet under each listed failed
scenario. It is a boolean flag, off by default (opt-in), and needs `--email`;
using it without `--email` or with a value such as `--email-errors=false` exits
2 before any input is read or output is written. Library callers use
`EmailOptions.includeErrors` (boolean, default false); any non-boolean value
throws an error naming `includeErrors` before rendering. With snippets enabled,
each listed failed row selects the shared failure message (first error-status
step message, then the first non-passed/non-skipped step message; no message
omits the snippet), strips ANSI/OSC and C0/C1 control characters and bidi
marks, collapses newlines and whitespace to single spaces, caps the snippet at
200 content code points and appends an ellipsis when truncated without
splitting surrogate pairs, and
HTML-escapes it under the localized `email.errorLabel` label. By default the
snippets are unredacted producer failure text (not redacted; see
[`../SECURITY.md`](../SECURITY.md)): they can contain paths, tokens or other
sensitive failure output, so enable them only when the recipient may see that
text or add `--redact-paths` / `redactPaths: true` for path-only redaction.

`--redact-paths` is a boolean CLI flag, off by default, that works with every
valid output surface and needs no specific output. `EmailOptions.redactPaths`
(boolean, default false) is the API equivalent; any non-boolean value throws an
error naming `redactPaths` before rendering, even when snippets are disabled.
When enabled with `--email-errors` / `includeErrors: true`, each selected
snippet applies the shared home/absolute path-token rule after controls/bidi
stripping and whitespace collapse and before the 200-code-point cap: matched
tokens become the canonical relative display path (`proj/file.js:1:2`) or the
fixed marker `[redacted-path]` when the display result is empty or unstable,
and HTML escaping runs after the cap. A replacement is either relative or the
marker, so a redacted summary followed by `redactPaths: true` stays idempotent.
This is a path-shape filter with the same limits as
[`../SECURITY.md`](../SECURITY.md): secrets/tokens/passwords/credentials are not
redacted, OCR and media are not scrubbed, relative paths, network URLs (http,
https, ftp and other non-`file:` schemes), `~/` paths and single-backslash
roots stay unchanged, while `file:` URL paths are in scope. With `--redact-paths` absent, false or with `includeErrors: false`,
snippet bytes stay unchanged.

Step bodies, tags, attachment content and definitions stay out. With `--email-errors` absent or
`includeErrors` false, this option itself leaves email bytes unchanged
relative to the default email (the shared 27 B
`h2{overflow-wrap:anywhere}` heading rule is in every email); the S8/S9
caveats still apply: S8 fallback feature names for featureless or
missing/empty/whitespace-only real feature names and S9 canonicalized
`displayUri` where used for that fallback feature name can still change
`counts.features` and `scenario.feature` email text; 50 long rows with typical
200-code-point snippets stay under the 100 KB budget, while escape-heavy names
or failure messages can exceed it.

`--email-meta` adds one optional metadata block to the email from the existing
`--meta key=value` map. It is a boolean flag, off by default (opt-in), and needs
`--email`; using it without `--email` or with a value such as
`--email-meta=false` is a usage error: the CLI exits 2 before any input is read
or output written. It composes with every output like `--email-errors`, does not
satisfy the at-least-one-output rule and never probes git, environment variables
or CI metadata: only explicit `--meta` / API `metadata` entries reach the block.
The `--meta` parser is unchanged (split at the first `=`, keys and values not
trimmed, duplicate keys last-wins in the parsed map, empty values allowed and
omitted from the email, `=` in a value preserved), and without `--email-meta`
`--meta` still renders in the HTML report while the email bytes stay identical
to a run without `--meta`.

Library callers use `EmailOptions.includeMetadata` (boolean, default false) and
`EmailOptions.metadata` (`Record<string, string>`, ignored unless
`includeMetadata` is true). Both are validated before rendering: a non-boolean
`includeMetadata` throws an error naming `includeMetadata`, and `metadata` that
is null, an array, a non-object or a record with any non-string own enumerable
value throws an error naming `metadata`, even when metadata is disabled. Only
own enumerable string entries are iterated; empty/whitespace-only or
control-only keys and values are omitted. With `includeMetadata` absent or
false, or with no remaining entries (no `--meta`, `{}` or all entries omitted),
no heading or block is emitted and the email bytes equal the metadata-free
default output (including the shared 27 B heading rule); emails rendering a
non-empty metadata block stay byte-identical to the pre-change baseline with one
shared rule.

When enabled with at least one entry, the block sits between the metrics and the
failed-scenarios list: each row is plain `key: value` text in map order under
the localized `email.metadataLabel` heading (`Metadata` in English,
`Metadaten` in German). Keys and values are sanitized with the shared
single-line rule (ANSI/OSC sequences and bidi marks stripped; C0/C1 controls
including CR are deleted without a space, so CRLF becomes LF; tabs, LF,
repeated spaces, U+2028 and U+2029 collapse to single spaces; edges trimmed),
capped at 200 code points per key and per value including the ellipsis when
truncated without splitting
surrogate pairs, and HTML-escaped. Values are
plain escaped text with no links even for absolute http(s) URLs: there is no
`href`, `<a>`, script, image or attribute. Metadata values are unredacted
producer text (not redacted), so they can contain branches, build numbers, PR
links, paths or tokens; enable `--email-meta` only when the recipient may see
that text. Typical 50-row emails with typical metadata stay under the 100 KB
budget; escape-heavy keys/values or many entries can exceed it.

The email path is validated like the other outputs. It must not be empty, must
not collide with an input, the logo, `--out`, `--ci-out`, `--history`, `--pdf`,
`--manifest` or `--index` (resolved and case-aware on Windows and macOS), and
must not be written inside an input directory, even when the target does not
exist yet or is reached through a junction or symlink. It is written atomically
after the report and the PDF. The order is
report, PDF, email, history, `--ci-out`, index, manifest, stdout. On an email
write failure the CLI exits 1, names the email path, keeps an already written
report, skips the history, `--ci-out`, index and `--manifest`, prints no
JSON/CI stdout and leaves no temporary file behind. The
`Email written to` confirmation strips control characters from the path.

With `--pdf` the email note names the full artifact that exists: the `--out`
report when one is written, otherwise the PDF. The PDF is always written before
the email, so a PDF failure skips the email instead of naming a missing file.

Library use returns exactly the same HTML for the same summary, options and
clock:

```ts
import { renderEmail, summarizeReport } from 'tolkira';

const summary = await summarizeReport(['test-results/']);
const html = renderEmail(summary, {
  title: 'Nightly run',
  locale: 'de',
  reportName: 'report.html',
  accent: '#1b5e20',
  now: new Date('2026-11-20T09:30:00.000Z'),
});
```

| Option | Meaning |
| --- | --- |
| `title` | Suggested subject and visible heading text after escaping; default `Tolkira report` |
| `locale` | Catalog and formatting language; default `en`; unsupported tags throw |
| `reportName` | Full report name; only the basename reaches the note |
| `accent` | Hex colour validated with the report rule; invalid values are ignored |
| `now` | Generation time, labelled `Generated`; default current time |
| `maxFailed` | Failed scenarios listed; integer 1 to 50, default 5 |
| `includeErrors` | Include one short failure snippet per listed failed row (unredacted by default); boolean, default false (non-boolean throws) |
| `redactPaths` | Redact home/absolute path tokens in failure snippets before the 200-code-point cap (`[redacted-path]` when empty or unstable; path-only, not secrets/OCR); boolean, default false (non-boolean throws) |
| `includeMetadata` | Include one escaped metadata block between the metrics and failed list; boolean, default false (non-boolean throws) |
| `metadata` | Key/value entries for that block (`Record<string, string>`); ignored unless `includeMetadata` is true; invalid records or non-string values throw |

`renderEmail` writes nothing, sends nothing and makes no request. An unrecognised
summary status falls back to the localized `Unknown` label and colour, an invalid
`now` omits the generated date instead of throwing, and `reportName` is always
reduced to its basename. There is no logo option: a report logo can be megabytes
and mail clients clip or strip it.

## What the email contains

- The title and overall status as the visible heading and suggested subject, for
  example `Nightly run — Failed`.
- The generation time (UTC, locale-formatted), labelled `Generated`. It is the
  time the email was rendered, not the run start.
- The attempted pass rate as a percentage, with a full-sentence note
  (`The pass rate counts only executed (non-skipped) scenarios.`). An
  all-unexecuted run shows
  `No scenarios attempted`, its unexecuted count and `0 scenarios with results`;
  an empty run (no scenario rows) shows `0 / 0 passed`, displays the empty state
  and omits the failed-scenarios section. The attempted-only note is hidden only
  for the empty run.
- Every non-zero scenario status with its localized label, the unexecuted count,
  and the total labelled as scenarios with results.
- Feature, step, duration and inline-attachment totals, including the raw
  attachment byte count; the attachment count is labelled `Attachments in the
  run`. English digits are grouped (`8,509 bytes`) and durations are human
  (`12 ms`, `12.3 s`, `1 min 5 s`, `1 h 2 min`); the report helpers and the JSON
  summary keep their existing numbers.
- With `--email-meta` / `includeMetadata: true` and at least one non-empty
  entry, one metadata block between the metrics and failed-scenarios list with
  the localized `Metadata` / `Metadaten` heading and escaped plain `key: value`
  rows (no links, 200-code-point cap, controls/bidi stripped and whitespace
  collapsed). With no remaining entries the heading and block are omitted. See
  above for validation, duplicate-key and privacy rules.
- The first five failed scenarios in summary order by default (or the first
  `--email-limit <n>` / `maxFailed` from 1 to 50), with feature, scenario name,
  status and duration. The shared base style rule `h2{overflow-wrap:anywhere}`
  (27 B) is in every email; it makes the failed-section heading wrap anywhere
  where rendered and also covers the metadata heading; the note and failed
  names wrap anywhere,
  and displayed feature, scenario and report-name strings are capped at 200
  characters with an ellipsis, so one hostile name cannot break the layout or the
  size budget. By default the email has no step bodies, failure text, tags or
  attachments; with `--email-errors` / `includeErrors: true` each listed failed
  row also shows one escaped failure snippet labelled with the localized
  `email.errorLabel` (`Error` / `Fehler`), as described above; with
  `--redact-paths` / `redactPaths: true` that snippet is path-redacted before the
  cap. More failures are a count such as `3 more failed scenarios`.
- A no-failure line keyed off the overall status: a passed run says
  `No failed scenarios.`, while a pending, undefined or unknown run names its
  status and is never called successful. An empty run shows
  `No scenarios in this run.`
- A report note and the footer.

The **top-five default** keeps the body small and stable: the report carries the
detail when it is attached, so five rows are enough to decide what to open first.
The rows are the first failed scenarios in summary order, not the slowest and
not a per-feature table. `--email-limit <n>` / `maxFailed` raises or lowers the
cap from 1 to 50; the default 5 is unchanged.

Allure 3's `mail` plugin takes a different trade-off: it links the hosted report,
lists up to 20 failed or broken scenarios and adds short errors. Tolkira has no
link (the email is offline and carries no URL), keeps the default list at five
to keep the mail small, and leaves failure text out by default; the opt-in
`--email-errors` flag adds one sanitized failure snippet per listed row instead,
unredacted by default and path-redacted only when `--redact-paths` /
`redactPaths: true` is enabled.

With `--out`, the report note names only the basename (`report.html`) and asks
the recipient to attach or share it separately. No directory, absolute path or
URL is included. Without `--out`, the note says `No full report is attached.`;
the usage examples show the report and email pair, which is the recommended
workflow.

## Opening, copying and attaching

Open the `.html` file in a browser to preview it. To send a short mail, copy the
rendered page from the browser into the mail body; the inline styles survive in
most clients. For a complete artifact, attach `email.html` as the message body
source or attach `report.html` beside a short text body.

The HTML file has no mail headers, so it cannot set a subject by itself. The
heading is `{title} — {status}`; copy it into the subject line as the suggested
subject, or let the CI mail step derive one from the summary. A pasted body does
not carry the `<title>` element, so the visible heading is the reliable subject
text.

## Privacy and test data

The default email contains feature and scenario names, statuses, counts and
durations, the title (which may carry a branch or build name) and, with `--out`,
the report basename. It adds no source-location fields, step bodies, tags or
attachment content, and by default it has no filesystem paths. With
`--email-errors` / `includeErrors: true`, it also contains one sanitized
producer failure snippet per listed failed row, which is unredacted by default
and may contain producer text with paths, user names or tokens: sanitization
strips controls and bidi marks, collapses whitespace and escapes HTML. Opt-in
`--redact-paths` / `EmailOptions.redactPaths` replaces home/absolute path
tokens in those snippets (`[redacted-path]` when the display result is empty or
unstable) before the 200-code-point cap; it is path-only and does not redact
secrets, tokens, relative paths, network URLs or media (`file:` URL paths are
in scope). With `--email-meta` /
`includeMetadata: true`, the email also contains the explicit `--meta` keys and
values as sanitized, escaped plain text with no links; those values are
unredacted too and may contain branch, build, PR, path or token text, so enable
metadata only when the recipient may see it. Names, the title, report names and
metadata values are not path-redacted; if those are sensitive, do not enable
those options or generate the email, or treat the file like the report. The
footer states
that the file makes no network requests and has no tracking. Tolkira adds no
tracking pixel, remote image, font or stylesheet.

The email is inline-only by design. It counts inline attachments from the
summary, but does not embed screenshots, videos or logs. Attach the full report
for the evidence.

## Localisation and formatting

The email uses the active `--locale` catalog and sets `<html lang>` and `dir`.
Labels, counts, percentages and dates use the active locale; durations use an
email-local human form with the locale's decimal separator (`12.3 s` in English,
`12,3 s` in German). German uses `20.11.2026, 09:30 UTC`, comma decimals and
German labels, including `Vollständiger Bericht: …` and `Es ist kein vollständiger
Bericht angehängt.`. A test guards that the German report note stays fully German.
The opt-in metadata heading is localized too: `Metadata` in English and
`Metadaten` in German (`email.metadataLabel`), while metadata keys and values
render verbatim after sanitization and escaping, never translated. Test data and
the default `Tolkira report` title render verbatim. The JSON
summary, CI text and CLI messages stay English. See [`I18N.md`](I18N.md) for the
catalog rules.

## Mail-client limits

- The template is a 600 px table (`width: 100%`, `max-width: 600px`) with inline
  styles plus a small `<style>` block that applies below 480 px and carries the
  shared `h2{overflow-wrap:anywhere}` rule (27 B) in every email. A 600 px view
  keeps the 2 by 2 metric grid; narrower views stack it. Real clients
  differ in CSS support; the table carries the layout when `<style>` is stripped,
  though the shared failed-section heading wrap rule is then stripped too.
- Gmail clips large HTML bodies at about 102 KB. A standard summary with typical
  names stays under 100 KB because it lists at most 50 failures (default 5),
  not every scenario, and caps long names; escape-heavy names, opted-in
  failure snippets or many/escape-heavy metadata entries can still exceed it.
- Images are often blocked; the email has no image at all, so it renders
  completely without them.
- There is no hidden preheader. A pasted or attached body often
  drops one, so it is deferred to a sending or `.eml` follow-up rather than ruled
  out. The first visible line is the `Tolkira` eyebrow, then the heading and
  status.
- There is no automatic subject and no `.eml` draft.
- Very old clients may not support the media query, forced-colours fallback or
  system font stack; the content remains readable, the report note and failed
  names carry inline `overflow-wrap:anywhere` styles, the failed-section heading
  uses the shared base style rule, and names are capped at 200 characters.
- Browser preview is covered at 600 and 320 px, including the German
  metadata-free heading at 320 px/200 % text with wide DejaVu-like metrics, but
  it is not a guarantee of a specific mail client's rendering. Check the actual
  client once if the mail is business-critical.

## CI mail-step example

Generate the body and the report in one step, then send them with a mail action.
The subject comes from `summary.json`, not from `job.status`: without
`--fail-on`, Tolkira exits 0 when tests fail, so a red run can still be a
successful mail step. This GitHub
Actions sketch uses `dawidd6/action-send-mail`; the guard skips the send when the
body is missing or when a fork pull request has no mail secrets.

```yaml
- name: Generate report and email body
  if: always()
  run: >
    npx tolkira test-results/ --out report.html --email email.html
    --title "CI run" --json > summary.json

- name: Read test status
  id: status
  if: always() && hashFiles('summary.json') != ''
  run: echo "value=$(jq -r .status summary.json)" >> "$GITHUB_OUTPUT"

- name: Send status mail
  if: >-
    always() && hashFiles('email.html') != '' &&
    steps.status.outputs.value != '' &&
    (github.event_name != 'pull_request' || !github.event.pull_request.head.repo.fork)
  uses: dawidd6/action-send-mail@v3
  with:
    server_address: smtp.example.com
    server_port: 587
    username: ${{ secrets.MAIL_USERNAME }}
    password: ${{ secrets.MAIL_PASSWORD }}
    subject: "CI run: ${{ steps.status.outputs.value }}"
    html_body: file://email.html
    attachments: report.html,summary.json
    to: qa@example.com
```

The SMTP settings and the send step belong to your CI. Tolkira only writes the
files. Jenkins `emailext` needs the HTML body as a string, the MIME type and an
attachment pattern:

```groovy
emailext(
  subject: "CI run: ${status}",
  body: readFile('email.html'),
  mimeType: 'text/html',
  attachmentsPattern: 'report.html',
  to: 'qa@example.com'
)
```

Read `${status}` from `summary.json` (`jq -r '.status'`) for the same reason.
GitLab has no job-level report mail action; use its pipeline notifications or a
generic SMTP step and attach the same files.

## Out of scope and follow-ups

- **Sending and SMTP:** never part of Tolkira. Use a CI mail step or your mail
  client.
- **`.eml`:** a real subject and a directly openable draft are a local follow-up
  (B-023); the shipped format is an HTML body because that is what CI mail steps
  consume.
- **Logo or any image:** omitted; a small capped variant is B-024.
- **Automatic metadata:** the email never guesses git, environment or CI
  metadata; explicit build/branch/PR metadata is the opt-in `--email-meta` flag
  above (short failure snippets are the opt-in `--email-errors` flag above).
- **Hidden preheader:** deferred with `.eml` or a sending path, not impossible.
- **Error snippets:** opt-in via `--email-errors` / `EmailOptions.includeErrors`
  (unredacted producer failure text by default, path-redacted only with
  `--redact-paths` / `EmailOptions.redactPaths`; off by default; the report has
  the full detail). The failed-scenario cap is configurable with
  `--email-limit <n>` / `maxFailed` (1 to 50, default 5).
