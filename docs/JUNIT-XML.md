# JUnit XML (basic mode)

Tolkira accepts JUnit XML from any framework or CI system that can write it.
This is a **basic** input mode: suites, test cases, statuses, durations,
failures and `system-out`/`system-err`. It does not claim Gherkin steps,
screenshots, videos or traces. Playwright results have a native JSON adapter;
see [`PLAYWRIGHT-JSON.md`](PLAYWRIGHT-JSON.md) and prefer that over Playwright's
JUnit output.

## Usage

```shell
tolkira reports/junit.xml --out reports/report.html
tolkira reports/ --out reports/report.html
```

You can mix JUnit XML with Cucumber legacy JSON and Messages in one report:

```shell
tolkira reports/junit.xml reports/cucumber.json --out report.html
```

## Mapping

| JUnit XML | Report |
| --- | --- |
| `<testsuite name="...">` | feature; `name` falls back to `classname` or `JUnit suite N` |
| `<testcase classname="...">` | splits the suite only for a nested-class shape (a `$` name or a dotted outer prefix); classname templates keep the suite feature |
| `<testsuite description="...">` | feature description, rendered as safe Markdown |
| `<testcase name="...">` | scenario with one synthetic step |
| `<testcase description="...">` | scenario description, rendered as safe Markdown |
| `<failure>` / `<error>` | failed; `message` and text become the step error |
| `<skipped>` | skipped |
| no status child | passed |
| `time="1.234"` | 1234 ms |
| `system-out` / `system-err` | `text/plain` attachments (testcase level only) |
| `file` attribute | not used yet; the input file is the URI |

Suites and test cases are recomputed; `<testsuite tests="...">` totals are not
trusted.

## Verified producer shapes

`test/input/junit-producers.test.ts` covers fixtures modelled on common producers.
They are synthetic but real-shaped, and each records its provenance in a
comment plus `test/fixtures/junit/PROVENANCE.md`:

| Fixture | Producer shape | Covered behaviour |
| --- | --- | --- |
| `jest-junit.xml` | jest-junit 16.x | `<testsuites>`, `<testsuite>`, passed/failed/skipped, `<failure>`, suite-level output tolerated and ignored |
| `pytest.xml` | pytest 8.x `--junitxml` | `<properties>`, passed/failed/skipped, `<failure>`, testcase-level output attached |
| `gradle.xml` | Gradle 8.x test task | root `<testsuite>`, `<properties>`, passed/failed/error/skipped, `<failure>`, `<error>`, suite-level output tolerated and ignored |

These are regression fixtures, not a claim that every dialect is supported.
Suite-level `system-out`/`system-err` is intentionally not attached.

## Example

```xml
<testsuites>
  <testsuite name="checkout">
    <testcase name="guest checkout" time="0.004"/>
    <testcase name="expired coupon" time="0.005">
      <failure message="Expected 200, got 500">AssertionError: Expected 200, got 500</failure>
      <system-out>request id: abc</system-out>
    </testcase>
  </testsuite>
</testsuites>
```

The report shows two scenarios, one failed, with the failure text and the
`system-out` attachment. There is no screenshot because JUnit XML does not carry
one.

## Entities

Only the five XML named entities (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`)
and numeric character references such as `&#160;` or `&#xA0;` are accepted, and
a numeric reference must denote an XML character. Every other `&` in text or an
attribute value fails with the existing `invalid entity reference` error naming
the file: an unknown name such as `&nbsp;`, a bare `&` even when a later
`&amp;` is valid, and a numeric code outside the XML character ranges. No partial
report is written, and the same text inside CDATA stays data.

## Limits

- No screenshots, videos, traces or arbitrary attachments.
- No Gherkin steps, doc strings or data tables.
- `description` is not a standard JUnit XML attribute. Tolkira reads it on
  `<testsuite>` and `<testcase>` as a best-effort feature/scenario description
  when a producer writes it; dialects without it keep plain names. The text is
  rendered as the same safe Markdown as Cucumber descriptions and never enters
  the JSON summary.
- `system-out`/`system-err` are text only; HTML is escaped and never executed.
  Only testcase-level output is mapped; suite-level output is ignored.
- `<!DOCTYPE>` and `<!ENTITY>` declarations are rejected as a parser-safety
  measure. The same text inside comments, CDATA sections or processing
  instructions is data and is accepted.
- A zero-test document (well-formed JUnit XML with no `<testcase>`, not a
  zero-byte file) is rejected with a clear error when it is named explicitly,
  instead of being rendered as an empty run. Inside a directory scan it is
  skipped only when the document is exactly one recognised `<testsuites>`,
  `<testsuite>` or `<testcase>` root and contains no `<testcase>` anywhere; the
  remaining documents render, and a mixed Cucumber + zero-test JUnit directory
  succeeds. A wrapper root, a multi-root document, a `<testcase>` under an
  unrecognised element and malformed XML still fail, and a directory whose
  JUnit documents are all zero-test fails with `No supported report files
  found.` The `empty JUnit documents in a directory` block in
  `test/input/junit.test.ts` pins these cases.
- Grouping follows `<testsuite>` except for a nested-class shape: at least two
  distinct non-empty testcase `classname` values and either a classname with `$`
  or one classname as a dotted outer prefix of another. Such a suite becomes one
  feature per classname, using the classname alone as the feature name; testcases
  without a classname stay in a suite-named feature. Other multi-classname
  suites keep the suite feature, so a jest-junit `"{classname} {title}"` template
  does not turn every test into a feature. All testcases, statuses, durations and
  the source file are preserved, so Maven Surefire's `Outer$Nested` class rows
  are no longer folded into the outer feature.
- Test time is the sum of `<testcase time>` values. Suite wall time (including
  Spring context setup) is not included, so do not compare it directly with a
  Surefire total (B-037).
- JUnit XML dialects differ; Tolkira handles the common Jenkins/Gradle/Maven/
  pytest/Playwright shape and fails clearly otherwise. Playwright JSON is the
  richer Playwright path; this JUnit mode cannot recover projects, retries,
  nested steps or attachments.
- The existing 100 MB total input limit applies.

## Why a parser dependency

JUnit XML is XML, not JSON. A correct XML parser is not worth hand-rolling.
Tolkira uses `fast-xml-parser@^5.12.0` (MIT) and loads it only when an XML input
is present; Cucumber-only runs do not pay the import cost. Version 4.x has a
moderate XMLBuilder advisory, so the fixed 5.x line is used. `npm audit` stays
at zero.

The mode is intentionally separate from the Cucumber path: it is breadth, not
depth. A JUnit XML report is a test list with failures and timings, not a
Gherkin report.
