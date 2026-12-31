# TDD-Red record — task 1.1 core redaction rule

Date: 2026-12-31. Baseline HEAD `a5f5e43`, branch `main`, protected tree clean
(`git diff --exit-code -- src scripts test .github package.json package-lock.json`
exit 0 before test edits). Host: Windows `win32`/x64, Node `v26.15.1`, vitest
`5.1.2`. No production code, docs, workflows or package files changed; no new
files under `test/fixtures/**`; no root-level test files.

## Files added

- `test/helpers/redact-text-module.ts` (13 lines): dynamic loader for the
  not-yet-existing internal leaf `src/report/redact-text.ts` (`redactTextPaths`,
  `REDACTED_PATH_TOKEN`), typed via a property-function interface so the Red
  tree typechecks without a static missing-module import.
- `test/helpers/redact-fixtures.ts` (399 lines): synthetic inline Messages
  builder (`redactionNdjson`, `redactionEnvelopes`, `writeRedactionFixture`) and
  pinned raw/redacted constants for the failed step stack (POSIX
  `/home/<user>/proj/...` and Windows `C:\Users\<user>\proj\...`), hook message
  (`/home/<user>` sentinel + path), run-hook message, earlier-attempt message,
  text/plain system-out, text/html, text/x.cucumber.log+plain, application/json,
  text/uri-list, text/csv and base64 text attachments plus one PNG. No fixture
  files are written into the repository; callers pass a temporary directory.
- `test/report/redact-text.test.ts` (452 lines, 88 tests):
  - path forms: POSIX `/home`, `/Users`, `/mnt/c/Users`, generic `/a/b`,
    `/tmp/x`; Windows `C:\` and `C:/`, lowercase drive; `file://`, `file:/`,
    `file:\`, `file:///C:/`, uppercase `FILE:///`; UNC `\\server\share`,
    `//server/share`, three-slash `///home/<user>/proj`; line/column suffixes;
  - prose wrappers and delimiters `()`, `[]`, `{}`, `<>`, quotes, `|`, `,`,
    `;`, `=`, `+`, and attached `.`/`!`/`?`/`:18:9.` punctuation;
  - quoted paths (double, single, backtick) with spaces; unquoted paths with
    spaces (`/Users/Alice Smith/...`, `C:\Users\Alice Smith\...`,
    `C:\Program Files\...`, repeated continuation); tab does not continue;
    percent escape stays in candidate and replacement equals `displayUri`;
    space stops before ordinary prose;
  - empty-display `[redacted-path]` for `/home/<user>`, `/Users/<user>`,
    `C:\Users\<user>`, `C:\`, `/home/<user>/`;
  - unchanged negative matrix: relative paths (`features/...`, `./...`,
    `../...`, `home/alice/...`), URLs (`http:`, `https:`, `ftp:`), `and/or`,
    `1/2`, `2026/12/28`, lone `/`, `//comment`, `file:` prose/relative,
    `~/proj/file`, single-backslash `\Windows\System32`, percent-encoded home,
    blocked starts after letters/digits/dot/tilde/colon/percent and blocked
    drive after letter, single-segment `/api`, ordinary sentence;
  - documented trade-offs: slash-led `Get /api/orders` -> `Get api/orders`,
    pattern `/foo/i`, space continuation `... and/or`, unquoted `(` delimiter;
  - raw controls preserved, tokens between controls scanned; replacement equals
    `displayUri(token)` or `[redacted-path]`;
  - determinism and idempotence on pinned cases;
  - inline before/after table for the failed step stack (POSIX + Windows), hook
    message, text/plain system-out attachment and text/x.cucumber.log+plain
    attachment, asserting no `/home/<user>`, `C:\Users\<user>` or `alice` remains;
  - bounded `fast-check` property tests (fixed seeds `20261228`, 150 mixed-text
    runs, 100 relative/URL runs) for idempotence/determinism and unchanged
    relative paths/URLs; `fc.assert` awaited;
  - linear/ReDoS bounds: 460k-char non-path prose, 5,000 path tokens, malformed
    markers/unmatched quotes (`//comment`, `file:relative`, unclosed quote with
    paths) with a 4,000 ms bounded time and deterministic idempotent output.

## Focused Red run

```text
npx vitest run test/report/redact-text.test.ts \
  --reporter=json --outputFile=<temp>/red-text.json
```

Result: exit 1, **1 file, 88 tests: 1 passed, 87 failed, 0 skipped**.

- Every redaction test failed with
  `Cannot find module '.../src/report/redact-text.js'` from the dynamic loader
  (`src/report/redact-text.ts` does not exist yet — expected missing module, not
  a setup error).
- The single passing test is the inline-table digest guard
  (`pins the table content with a stable digest for evidence`), which does not
  load the missing leaf.

No production code was written for this task; task 1.1 stays red until task 2.1
adds `src/report/redact-text.ts`.
