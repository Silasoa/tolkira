# TDD-Red record — S21 CSP inline-script end-tag parser

Date: 2026-12-22
Scope: task 20.1 of `ci-gate-agent-model` (meta-issue #38).
No production code, docs, config, generated artifact or existing test was
changed. `src/render/chunks.ts` (`inlineScriptHashes`, line 32 regex) and
`test/baseline-s4-helpers.ts` (alert #6, S23) were not touched.

Test-side files added:

- `test/csp-inline-script-s21.test.ts` — 25 focused tests for the
  HTML-compliant linear scanner replacing the `inlineScriptHashes` regex:
  start-tag recognition and quoted `>` attributes, case-insensitive and
  unquoted `type` skip rules, all required end-tag forms, near-miss end tags,
  end-tag `>` resumption, `<script>`/`</scriptx>` content boundaries, empty
  scripts, first-seen order/dedupe, linear bounded scanning and unchanged
  existing report CSP/static output.

## Command and result

Targeted Red run on Windows host after formatting:

```text
npx vitest run test/csp-inline-script-s21.test.ts --reporter=json --outputFile=.tmp/s21-red.json
```

Result: 1 file, 25 tests: **16 failed**, 9 passed (guards), 0 skipped.
All failures are assertion failures against the current regex; there are no
syntax, type, lint or import errors.

Existing regression guard run:

```text
npx vitest run test/render-chunks.test.ts test/render-golden.test.ts \
  test/render-static.test.ts test/render-baseline-filter.test.ts --reporter=dot
# 4 files, 36 passed
```

Other checks on this Red tree: `npx tsc --noEmit`,
`npx oxlint --type-aware --max-warnings=0 test/csp-inline-script-s21.test.ts`
and `npx oxfmt --check test/csp-inline-script-s21.test.ts` are clean.

## Failing tests (expected vs actual)

Current regex: `/<script\b([^>]*)>([\s\S]*?)<\/script>/gi`.

| Failing test | Expected | Actual with current regex |
| --- | --- | --- |
| `ends the start tag at the unquoted > outside double-quoted attributes` | hashes `const a = 1;` and `const b = 2;` | hashes corrupted contents (`a > b` splits the start tag; 2 wrong hashes) |
| `ends the start tag at the unquoted > outside single-quoted attributes` | hashes `const a = 1;` and `const b = 2;` | hashes corrupted contents (2 wrong hashes) |
| `reads a type attribute that follows a quoted > attribute value` | only `const m = 1;` (JSON type skipped) | hashes both markups; the JSON script is not skipped because `type` is after the first `>` |
| `requires whitespace, / or > after the script name in a start tag` | hashes only `<script >` and `<script/>` contents | also hashes `<script-foo>` and `<script:foo>` contents (4 hashes instead of 2) |
| `skips unquoted non-JS type attributes and hashes unquoted JS types` | hashes only `module` and `text/javascript` contents | hashes the unquoted `application/json` content too (3 hashes instead of 2) |
| `closes at space before >` | hashes `const a = 1;` | `[]` (`</script >` is not matched) |
| `closes at attribute before >` | hashes `const a = 1;` | `[]` (`</script foo>` is not matched) |
| `closes at self-closing slash` | hashes `const a = 1;` | `[]` (`</script/>` is not matched) |
| `closes at tab whitespace` | hashes `const a = 1;` | `[]` (`</script\t>` is not matched) |
| `closes at newline whitespace` | hashes `const a = 1;` | `[]` (`</script\n>` is not matched) |
| `ends at the first HTML-compliant end tag and resumes after its >` | hashes `const a = "</scriptx>";` and `const b = 2;` | one over-captured hash spanning `</script ><script>...` into the later script |
| `scans through the end tag closing > before resuming` | hashes `const a = 1;` and `const b = 2;` | one over-captured hash through the later script |
| `keeps <script> and </scriptx> text inside content before a valid end tag` | hashes exact content `const a = "<script>";</scriptx>` | `[]` because the valid `</script >` end tag is not recognized |
| `hashes empty script content closed by HTML-compliant end tags` | hashes `const a = 1;` and `''` (deduped) | only `const a = 1;`; both empty scripts with new end-tag forms are missed |
| `preserves first-seen order and dedupes across chunks with new end-tag forms` | `[a, b, c]` hashes in first-seen order | `[b, c]`; the quoted-`>`/new-end-tag scripts are missed |
| `scans many unclosed script starts within a linear budget` | `[]` within 1,000 ms for 40,000 `<script>` starts | `[]` but 3,416.7 ms (quadratic regex rescan; test fails budget) |

## Passing guards (existing behavior pinned)

- `recognizes start and end tags case-insensitively`
- `keeps the existing quoted-type skip rule and attribute syntax`
- `preserves the exact existing type match for whitespace and parameters`
- `closes at uppercase`
- `does not close on near-miss end tags` (`</scriptx>`, `</script-foo>`,
  `</script_x>`)
- `hashes script content containing <script> without re-opening`
- `scans large content with many near-miss tags within budget`
- `keeps generated report CSP hashes, meta bytes and script order unchanged`
- `keeps static reports script-free with script-src none`

## Scope notes

- Existing generated reports end scripts with literal `</script>`, so their
  CSP hashes/meta bytes and static `script-src 'none'` stay unchanged; the
  existing golden report byte tests passed.
- The spec/design do not define unclosed-script-at-EOF behavior, so no test
  pins that case.
- CodeQL alert #3 (`src/render/chunks.ts:32`) remains open until S21 task
  20.2. Alert #6 (`test/baseline-s4-helpers.ts:52`) remains untouched for S23.
