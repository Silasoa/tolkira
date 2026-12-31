import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { displayUri } from '../../src/display-path.js';
import {
  REDACTED_PATH_TOKEN,
  redactTextPaths,
} from '../../src/report/redact-text.js';
import {
  HOOK_MESSAGE,
  LOG_ATTACHMENT,
  REDACTED_HOOK_MESSAGE,
  REDACTED_STEP_MESSAGE,
  STEP_MESSAGE,
  SYSTEM_OUT_ATTACHMENT,
} from '../helpers/redact-fixtures.js';

function redact(text: string): string {
  return redactTextPaths(text);
}

describe('redactTextPaths token rule', () => {
  it('exposes the internal leaf and the fixed sentinel', () => {
    expect(REDACTED_PATH_TOKEN).toBe('[redacted-path]');
    expect(typeof redactTextPaths).toBe('function');
    expect(redactTextPaths('plain text')).toBe('plain text');
  });

  it.each([
    [
      'POSIX home',
      '/home/alice/proj/steps/login.js:18:9',
      'proj/steps/login.js:18:9',
    ],
    ['POSIX Users', '/Users/alice/proj/file.js', 'proj/file.js'],
    [
      'WSL mount',
      '/mnt/c/Users/alice/proj/login.feature',
      'proj/login.feature',
    ],
    ['generic absolute', '/a/b', 'a/b'],
    ['generic tmp', '/tmp/x', 'tmp/x'],
    [
      'Windows backslash drive',
      'C:\\Users\\alice\\proj\\steps\\login.js:18:9',
      'proj/steps/login.js:18:9',
    ],
    [
      'Windows slash drive',
      'C:/Users/alice/proj/steps/login.js:18:9',
      'proj/steps/login.js:18:9',
    ],
    [
      'file triple slash',
      'file:///home/alice/proj/login.feature',
      'proj/login.feature',
    ],
    [
      'file single slash',
      'file:/home/alice/proj/login.feature',
      'proj/login.feature',
    ],
    [
      'file backslash',
      'file:\\home\\alice\\proj\\login.feature',
      'proj/login.feature',
    ],
    [
      'file Windows URL',
      'file:///C:/Users/alice/proj/login.feature',
      'proj/login.feature',
    ],
    [
      'file uppercase scheme',
      'FILE:///home/alice/proj/login.feature',
      'proj/login.feature',
    ],
    ['UNC backslash', '\\\\server\\share\\proj\\file', 'share/proj/file'],
    [
      'UNC forward slash',
      '//server/share/Users/alice/proj/login.feature',
      'share/proj/login.feature',
    ],
    ['three-slash absolute', '///home/alice/proj', 'proj'],
    [
      'line and column suffix',
      '/home/alice/proj/file.js:1:2',
      'proj/file.js:1:2',
    ],
    ['lowercase drive', 'd:/Users/alice/proj/file.js', 'proj/file.js'],
  ])('redacts %s', async (_name, input, expected) => {
    const redacted = redact(input);

    expect(redacted).toBe(expected);
    expect(redacted).toBe(displayUri(input) || '[redacted-path]');
  });

  it.each([
    ['parens', '(/home/alice/proj/file.js:1:2)', '(proj/file.js:1:2)'],
    ['brackets', '[/home/alice/proj/file.js]', '[proj/file.js]'],
    ['braces', '{C:\\Users\\alice\\proj\\file.js}', '{proj/file.js}'],
    ['angle brackets', '<C:\\Users\\alice\\proj\\file.txt>', '<proj/file.txt>'],
    [
      'quote around path',
      '"C:\\Users\\alice\\proj\\file.txt"',
      '"proj/file.txt"',
    ],
    ['pipe', '/home/alice/proj/file.js|next', 'proj/file.js|next'],
    [
      'comma',
      'path=/home/alice/proj/file.js, next=ok',
      'path=proj/file.js, next=ok',
    ],
    [
      'semicolon',
      'path=/home/alice/proj/file.js; next=ok',
      'path=proj/file.js; next=ok',
    ],
    ['equals start', 'seen=/home/alice/proj/file.js', 'seen=proj/file.js'],
    ['plus start', '+/home/alice/proj/file.js', '+proj/file.js'],
    [
      'period stays attached',
      'See /home/alice/proj/file.js.',
      'See proj/file.js.',
    ],
    [
      'bang stays attached',
      'Done /home/alice/proj/file.js!',
      'Done proj/file.js!',
    ],
    [
      'question stays attached',
      'Path? /home/alice/proj/file.js?',
      'Path? proj/file.js?',
    ],
    [
      'line/column punctuation stays attached',
      'at /home/alice/proj/file.js:18:9.',
      'at proj/file.js:18:9.',
    ],
  ])(
    'keeps prose wrapper or delimiter intact for %s',
    async (_name, input, expected) => {
      expect(redact(input)).toBe(expected);
    },
  );

  it.each([
    [
      'quoted POSIX path with spaces',
      '"/Users/Alice Smith/proj/file.txt"',
      '"proj/file.txt"',
    ],
    [
      'single quoted path with spaces',
      "'/Users/alice/My Projects/file.js'",
      "'My Projects/file.js'",
    ],
    ['backtick quoted path', '`/Users/alice/proj/file.txt`', '`proj/file.txt`'],
    [
      'unquoted space continuation',
      '/home/alice/My Projects/sub dir/file.js',
      'My Projects/sub dir/file.js',
    ],
    [
      'unquoted Users path with spaces',
      '/Users/Alice Smith/proj/file.js',
      'proj/file.js',
    ],
    [
      'unquoted Windows path with spaces',
      'C:\\Users\\Alice Smith\\proj\\file.txt',
      'proj/file.txt',
    ],
    [
      'unquoted Program Files path',
      'C:\\Program Files\\nodejs\\node.exe',
      'Program Files/nodejs/node.exe',
    ],
    [
      'repeated space continuation',
      '/home/alice/My Projects/and sub/file.js',
      'My Projects/and sub/file.js',
    ],
    [
      'unquoted Documents and Settings path',
      'C:\\Documents and Settings\\alice\\proj\\file.js',
      'proj/file.js',
    ],
    [
      'unquoted three-word user path',
      '/Users/Alice Marie Smith/proj/file.js',
      'proj/file.js',
    ],
    [
      'unquoted UNC Documents and Settings path',
      '\\\\server\\Documents and Settings\\alice\\proj\\file.js',
      'server/proj/file.js',
    ],
    [
      'single quoted apostrophe path',
      "'/Users/O'Brien/proj/file'",
      "'proj/file'",
    ],
    ['unquoted apostrophe path', "/Users/O'Brien/proj/file", 'proj/file'],
    [
      'apostrophe continuation Windows path',
      "C:\\Users\\Mary O'Brien\\proj\\file.js",
      'proj/file.js',
    ],
    [
      'apostrophe continuation multi-word user path',
      "/Users/Mary O'Brien Smith/proj/file.js",
      'proj/file.js',
    ],
    [
      'apostrophe continuation quoted multi-word path',
      "'/Users/Mary O'Brien Smith/proj/file'",
      "'proj/file'",
    ],
    [
      'space stops before ordinary prose',
      '/home/alice/proj/file.js our test failed',
      'proj/file.js our test failed',
    ],
    [
      'sentence punctuation stops prose before a later path',
      '/home/alice/proj/file.js our test failed. Next /tmp/other.js',
      'proj/file.js our test failed. Next tmp/other.js',
    ],
    [
      'tab does not continue a token',
      '/home/alice/proj/file.js\tnext',
      'proj/file.js\tnext',
    ],
    [
      'percent escape stays in candidate',
      '/home/alice/proj/file%20name.js',
      'proj/file name.js',
    ],
  ])('handles token extent for %s', async (_name, input, expected) => {
    expect(redact(input)).toBe(expected);
    expect(redact(redact(input))).toBe(redact(input));
  });

  it.each([
    ['home only', '/home/alice'],
    ['Users only', '/Users/alice'],
    ['Windows home only', 'C:\\Users\\alice'],
    ['Windows drive root', 'C:\\'],
    ['trailing slash home only', '/home/alice/'],
  ])(
    'uses [redacted-path] for empty display result: %s',
    async (_name, input) => {
      expect(redact(input)).toBe('[redacted-path]');
      expect(displayUri(input)).toBe('');
    },
  );

  it.each([
    ['relative feature path', 'features/login.feature'],
    ['dot relative path', './features/login.feature'],
    ['parent relative path', '../features/login.feature'],
    ['home-like relative path', 'home/alice/proj/login.feature'],
    ['bare relative path', 'login.feature'],
    ['http URL', 'http://host/path'],
    ['https URL with home segment', 'https://example.com/home/alice'],
    ['ftp URL', 'ftp://host/home/alice'],
    ['ordinary and/or', 'and/or'],
    ['fraction', '1/2'],
    ['date', '2026/12/28'],
    ['lone slash', '/'],
    ['comment-like double slash', '//comment'],
    ['file prose with space', 'file: not a path'],
    ['file relative prose', 'file:relative'],
    ['tilde home path', '~/proj/file'],
    ['single backslash root', '\\Windows\\System32'],
    ['percent-encoded home', '%2Fhome%2Falice%2Fproj'],
    ['blocked after letter', 'foo/home/alice/proj/file.js'],
    ['blocked after digit', '1/home/alice/proj/file.js'],
    ['blocked after dot', '../home/alice/proj/file.js'],
    ['blocked after tilde', 'x~/home/alice/proj/file.js'],
    ['blocked after colon in URL', 'https://host/home/alice/proj/file.js'],
    ['blocked after percent', '%/home/alice/proj/file.js'],
    ['blocked drive after letter', 'aC:\\Users\\alice\\proj\\file.js'],
    ['blocked single-segment slash', '/api'],
    ['sentence without paths', 'Expected 1 to equal 2'],
  ])('leaves %s unchanged', async (_name, input) => {
    expect(redact(input)).toBe(input);
  });

  it('documents the accepted slash-led and space-continuation trade-offs', async () => {
    expect(redact('Get /api/orders')).toBe('Get api/orders');
    expect(redact('Get /api/users')).toBe('Get api');
    expect(redact('pattern /foo/i')).toBe('pattern foo/i');
    expect(redact('/home/alice/proj and/or')).toBe('proj and/or');
    expect(redact('/home/alice/proj/file(1).js')).toBe('proj/file(1).js');
  });

  it('keeps raw controls in place and scans tokens between them', async () => {
    const input = '\u001b[31mred\u001b[0m\n/home/alice/proj/file.js\u0001tail';
    const result = redact(input);

    expect(result).toBe('\u001b[31mred\u001b[0m\nproj/file.js\u0001tail');
    expect(result).toContain('\u001b[31m');
    expect(result).toContain('\u0001');
  });

  it('scans paths inside ANSI color spans while keeping the escape codes', () => {
    const input = '\u001b[31m/home/alice/proj/err.log\u001b[0m';

    expect(redact(input)).toBe('\u001b[31mproj/err.log\u001b[0m');
    expect(redact(redact(input))).toBe('\u001b[31mproj/err.log\u001b[0m');
  });

  it('is deterministic and idempotent on the pinned rule cases', async () => {
    const cases = [
      'Error at /home/alice/proj/file.js:1:2 and C:\\Users\\alice\\proj\\file.js',
      '"/Users/Alice Smith/proj/file.txt" and /home/alice',
      'plain features/login.feature http://host/path //comment at /home/alice/proj/file.js.',
    ];
    for (const input of cases) {
      const once = redact(input);
      const again = redact(input);
      expect(again).toBe(once);
      expect(redact(once)).toBe(once);
    }
  });

  it('stops a space continuation before a separate path token', async () => {
    expect(redact('/home/alice/proj/file.js /tmp/other.js')).toBe(
      'proj/file.js tmp/other.js',
    );
  });

  it('keeps + and = inside path segments and before paths intact and idempotent', () => {
    const cases: Array<[string, string]> = [
      ['/home/alice/c++/src/main.cpp', 'c++/src/main.cpp'],
      ['C:\\Users\\alice\\c++\\src\\main.cpp', 'c++/src/main.cpp'],
      ['/home/alice/proj/a=b/file.js', 'proj/a=b/file.js'],
      ['/home/alice/proj/file.js?env=prod', 'proj/file.js?env=prod'],
      ['seen=/home/alice/proj/file.js', 'seen=proj/file.js'],
      ['+/home/alice/proj/file.js', '+proj/file.js'],
      ['=/home/alice/proj/file.js', '=proj/file.js'],
      ['/home/alice/proj/a = /home/alice/proj/b', 'proj/a = proj/b'],
    ];
    for (const [input, expected] of cases) {
      const once = redact(input);
      expect(once, input).toBe(expected);
      expect(redact(once), input).toBe(once);
    }
  });

  it('keeps replacements that would re-match the rule as a fixed point', () => {
    const cases: Array<[string, string]> = [
      ['/home/alice/a!/b/c', 'a!/b/c'],
      ['/Users/bob/?C:\\Users\\carl\\foo', '[redacted-path]'],
      ['"/home/alice/a=/b/c"', '"[redacted-path]"'],
      ['/home/alice/proj/a=/home/alice/proj/b', '[redacted-path]'],
      ['/home/alice/proj/file.js?x=1&y=/a/b', '[redacted-path]'],
    ];
    for (const [input, expected] of cases) {
      const once = redact(input);
      expect(once, input).toBe(expected);
      expect(redact(once), input).toBe(once);
      expect(once, input).not.toContain('/home/alice');
      expect(once, input).not.toContain('C:\\Users\\carl');
    }
  });

  it('keeps bracket, quote, apostrophe and CSI junctions stable and idempotent', () => {
    const cases: Array<[string, string]> = [
      ['/home/alice/!]/a/a', '!]/[redacted-path]'],
      ["/a'/a/a", "/a'/[redacted-path]"],
      ['\u001b[/a/a/a', '\u001b[/[redacted-path]'],
      ["'/Users/Alice'/project/file.js", "'[redacted-path]'/[redacted-path]"],
      ["/home/alice/dir'/a/b", "dir'/[redacted-path]"],
      ["C:\\Users\\Mary O'Brien\\proj\\file.js", 'proj/file.js'],
      ["/Users/Mary O'Brien Smith/proj/file.js", 'proj/file.js'],
    ];
    for (const [input, expected] of cases) {
      const once = redact(input);
      expect(once, input).toBe(expected);
      expect(redact(once), input).toBe(once);
      expect(redact(redact(input)), input).toBe(once);
      expect(once, input).not.toContain('/home/alice');
      expect(once, input).not.toContain("/Users/Alice'");
      expect(once, input).not.toContain('C:\\Users');
      expect(once, input).not.toContain('alice');
    }
  });
});

describe('synthetic before/after table', () => {
  const table = [
    {
      name: 'failed step stack (POSIX and Windows)',
      raw: STEP_MESSAGE,
      redacted: REDACTED_STEP_MESSAGE,
    },
    {
      name: 'hook message',
      raw: HOOK_MESSAGE,
      redacted: REDACTED_HOOK_MESSAGE,
    },
    {
      name: 'text/plain system-out attachment',
      raw: SYSTEM_OUT_ATTACHMENT.rawText,
      redacted: SYSTEM_OUT_ATTACHMENT.redactedText,
    },
    {
      name: 'text/x.cucumber.log+plain attachment',
      raw: LOG_ATTACHMENT.rawText,
      redacted: LOG_ATTACHMENT.redactedText,
    },
  ] as const;

  it.each(table)('redacts $name', async ({ raw, redacted }) => {
    const result = redact(raw);

    expect(result).toBe(redacted);
    expect(result).not.toBe(raw);
    expect(result).not.toContain('/home/alice');
    expect(result).not.toContain('C:\\Users\\alice');
    expect(result).not.toContain('alice');
  });

  it('pins the table content with a stable digest for evidence', () => {
    const digest = createHash('sha256')
      .update(JSON.stringify(table), 'utf8')
      .digest('hex');
    expect(digest).toBe(
      '77148990256508017acd316148813c90214ecbc9d5ef8bdfec49c655a8491a39',
    );
  });
});

describe('bounded property tests', () => {
  const pieceArb = fc.constantFrom(
    '/home/alice/proj/file.js',
    '/home/alice',
    'C:\\Users\\alice\\proj\\file.js',
    'file:///home/alice/proj/x.txt',
    '"/Users/Alice Smith/proj/file.txt"',
    'features/login.feature',
    'http://host/path',
    '//comment',
    'file: not a path',
    '~/proj/file',
    'and/or',
    ' ',
    '\n',
    '\t',
    '(',
    ')',
    '"',
    "'",
    ';',
    ',',
    '=',
    'plain',
  );
  const mixedArb = fc
    .array(pieceArb, { maxLength: 24 })
    .map((parts) => parts.join(''));

  const segmentCharArb = fc.constantFrom(
    'a',
    'b',
    'c',
    '1',
    '2',
    '-',
    '_',
    '!',
    '?',
    '@',
    ':',
    '(',
    ')',
    '=',
    '+',
    '%',
    '.',
    '~',
    '!',
    '\uD83D\uDE00',
    '\uD800',
    '\uDC00',
  );
  const segmentArb = fc
    .array(segmentCharArb, { minLength: 1, maxLength: 5 })
    .map((parts) => parts.join(''));
  const segmentsArb = fc
    .array(segmentArb, { minLength: 1, maxLength: 4 })
    .map((parts) => parts.join('/'));
  const generatedPathArb = fc
    .tuple(
      fc.constantFrom(
        '/home/alice/',
        '/Users/alice/',
        'C:\\Users\\alice\\',
        'file:///home/alice/',
        '\\\\server\\share\\',
        '///home/alice/',
        '/a/',
      ),
      segmentsArb,
    )
    .map(([prefix, rest]) => prefix + rest.replaceAll('/', '\\'));
  const generatedDelimiterArb = fc.constantFrom(
    ' ',
    '\n',
    '\t',
    '(',
    ')',
    '[',
    ']',
    '{',
    '}',
    '<',
    '"',
    "'",
    '`',
    ';',
    ',',
    '=',
    '+',
    '!',
    '?',
    '@',
    ':',
    ']/',
    "'/",
    '\u001b[31m',
    '\u001b[0m',
    '\u001b[',
    '\u001b[/',
    '\uD83D\uDE00',
    '\uD800',
    '\uDC00',
    'plain',
  );
  const generatedMixedArb = fc
    .array(
      fc.oneof(
        { weight: 2, arbitrary: generatedPathArb },
        { weight: 1, arbitrary: generatedDelimiterArb },
      ),
      { maxLength: 10 },
    )
    .map((parts) => parts.join(''));
  function expectIdempotent(text: string): void {
    const once = redactTextPaths(text);
    expect(redactTextPaths(text)).toBe(once);
    expect(redactTextPaths(once)).toBe(once);
  }

  it('is idempotent and deterministic on bounded mixed text', async () => {
    await fc.assert(fc.property(mixedArb, expectIdempotent), {
      seed: 20261228,
      numRuns: 150,
    });
  });

  it('is idempotent on segment-level punctuation, astral and surrogate combinations', async () => {
    await fc.assert(fc.property(generatedMixedArb, expectIdempotent), {
      seed: 20261228,
      numRuns: 1_500,
    });
  });

  const safeSegmentArb = fc
    .array(fc.constantFrom('a', 'b', 'c', '1', '2', '-', '_'), {
      minLength: 1,
      maxLength: 8,
    })
    .map((parts) => parts.join(''));
  const relativeArb = fc
    .tuple(
      fc.constantFrom('features/', './', 'home/', '../', '~/'),
      safeSegmentArb,
      safeSegmentArb,
    )
    .map(([prefix, first, second]) => `${prefix}${first}/${second}`);
  const urlArb = fc
    .tuple(
      fc.constantFrom('http://', 'https://'),
      safeSegmentArb,
      safeSegmentArb,
      safeSegmentArb,
    )
    .map(
      ([scheme, host, first, second]) =>
        `${scheme}${host}.example/${first}/${second}`,
    );

  it('leaves bounded relative paths and URLs unchanged', async () => {
    await fc.assert(
      fc.property(relativeArb, (text) => {
        expect(redactTextPaths(text)).toBe(text);
      }),
      { seed: 20261228, numRuns: 100 },
    );
    await fc.assert(
      fc.property(urlArb, (text) => {
        expect(redactTextPaths(text)).toBe(text);
      }),
      { seed: 20261228, numRuns: 100 },
    );
  });
});

describe('linear and ReDoS bounds', () => {
  function timed<T>(fn: () => T): { value: T; ms: number } {
    const start = performance.now();
    const value = fn();
    return { value, ms: performance.now() - start };
  }

  it('handles long non-path prose within a bounded time', () => {
    const input = 'plain prose without paths '.repeat(20_000);

    const result = timed(() => redactTextPaths(input));

    expect(result.ms).toBeLessThan(4000);
    expect(result.value).toBe(input);
    expect(result.value.length).toBe(input.length);
  });

  it('handles many path tokens within a bounded time', () => {
    const token = '/home/alice/proj/file.js ';
    const input = token.repeat(5_000);

    const result = timed(() => redactTextPaths(input));

    expect(result.ms).toBeLessThan(4000);
    expect(result.value).toBe('proj/file.js '.repeat(5_000));
    expect(result.value).not.toContain('/home/alice');
  });

  it('handles malformed markers and unmatched quotes within a bounded time', () => {
    const input =
      '"//comment '.repeat(20_000) +
      'file:relative '.repeat(20_000) +
      '"/home/alice/proj/file.js '.repeat(5_000);
    const start = performance.now();

    const first = redactTextPaths(input);
    const second = redactTextPaths(input);

    expect(performance.now() - start).toBeLessThan(4000);
    expect(second).toBe(first);
    expect(redactTextPaths(first)).toBe(first);
  });
});
