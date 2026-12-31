import { strictEqual } from 'node:assert/strict';
import { describe, expect, it } from 'vitest';
import { test } from '@fast-check/vitest';
import * as fc from 'fast-check';
import { renderAnsiLog } from '../../src/render/ansi.js';
import {
  isBidiControl,
  oneLine,
  sanitizeSingleLineText,
  stripAnsi,
  stripBidiControls,
} from '../../src/text.js';

function spanCount(html: string): number {
  return (html.match(/<span /g) ?? []).length;
}

function hasRetainedControl(text: string): boolean {
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (
      code === 0x7f ||
      (code >= 0x80 && code <= 0x9f) ||
      (code < 0x20 && code !== 0x09 && code !== 0x0a)
    ) {
      return true;
    }
  }
  return false;
}

describe('renderAnsiLog', () => {
  it('resets SGR state after a reset code', () => {
    const html = renderAnsiLog('\u001b[31mred\u001b[0m plain');

    expect(html).toBe('<span class="ansi ansi-fg-1">red</span> plain');
  });

  it('maps bright colours to the 8-15 palette', () => {
    const html = renderAnsiLog('\u001b[91mbright\u001b[0m');

    expect(html).toContain('ansi-fg-9');
    expect(html).toContain('bright');
  });

  it('maps indexed colours 0-15 to palette classes', () => {
    const html = renderAnsiLog(
      '\u001b[38;5;1mred\u001b[48;5;12mbluebg\u001b[0m',
    );

    expect(html).toContain('ansi-fg-1');
    expect(html).toContain('ansi-bg-12');
    expect(html).not.toContain('--ansi-fg');
    expect(html).not.toContain('--ansi-bg');
  });

  it('renders 256-colour foreground and background as inline values', () => {
    const html = renderAnsiLog(
      '\u001b[38;5;196mred\u001b[48;5;21mbluebg\u001b[0m',
    );

    expect(html).toContain('ansi-inline-fg');
    expect(html).toContain('--ansi-fg:#ff0000');
    expect(html).toContain('ansi-inline-bg');
    expect(html).toContain('--ansi-bg:#0000ff');
  });

  it('clamps truecolour channels', () => {
    const html = renderAnsiLog('\u001b[38;2;300;0;999mclamped\u001b[0m');

    expect(html).toContain('--ansi-fg:#ff00ff');
  });

  it('clamps indexed colours above 255', () => {
    const html = renderAnsiLog('\u001b[38;5;999mwhite\u001b[0m');

    expect(html).toContain('--ansi-fg:#eeeeee');
  });

  it('ignores incomplete or non-numeric 38/48 sequences', () => {
    expect(renderAnsiLog('\u001b[38mtext')).toBe('text');
    expect(renderAnsiLog('\u001b[48mtext')).toBe('text');
    expect(renderAnsiLog('\u001b[38;5mtext')).toBe('text');
    expect(renderAnsiLog('\u001b[38;5;?mtext')).toBe('text');
    expect(renderAnsiLog('\u001b[48;2;1;2mtext')).not.toContain('--ansi-bg');
  });

  it('strips truncated SGR sequences', () => {
    expect(renderAnsiLog('\u001b[31')).toBe('');
    expect(renderAnsiLog('\u001b[31;')).toBe('');
    expect(renderAnsiLog('\u001b[31truncated')).toBe('runcated');
  });

  it('treats an empty SGR parameter as reset', () => {
    expect(renderAnsiLog('\u001b[mplain')).toBe('plain');
    expect(renderAnsiLog('\u001b[1;;31mtext\u001b[0m')).toContain('ansi-fg-1');
  });

  it('strips OSC sequences terminated by BEL or ST', () => {
    expect(renderAnsiLog('\u001b]0;title\u0007visible')).toBe('visible');
    expect(
      renderAnsiLog(
        '\u001b]8;;https://example.com\u001b\\link\u001b]8;;\u001b\\',
      ),
    ).toBe('link');
  });

  it('strips OSC-52, DCS, APC and two-byte escapes from logs', () => {
    const html = renderAnsiLog(
      '\u001b]52;c;cHduZWQ=\u0007clip\u001bPdcs payload\u001b\\\u001b_apc payload\u001b\\\u001b(Btwo-byte',
    );

    expect(html).toBe('cliptwo-byte');
    expect(html).not.toContain('payload');
  });

  it('strips C0 and C1 controls but keeps newlines and tabs', () => {
    const html = renderAnsiLog(
      '\u0000\u0001\u0007\u007f\u0085\u009ftext\nnext\ttab',
    );

    expect(html).toBe('text\nnext\ttab');
  });

  it('treats 8-bit C1 CSI as a control sequence', () => {
    const html = renderAnsiLog('\u009b31mred\u009b0m plain');

    expect(html).toBe('<span class="ansi ansi-fg-1">red</span> plain');
  });

  it('marks background-only spans for contrasting text', () => {
    const html = renderAnsiLog('\u001b[44mbackground\u001b[0m');

    expect(html).toContain('ansi-bg-4 ansi-bg-only');
  });

  it('strips bidi controls and escapes HTML', () => {
    const html = renderAnsiLog(
      '\u202eevil\u2066 <script>window.x=1</script>\u202c',
    );

    expect(html).not.toMatch(/[\u202A-\u202E\u2066-\u2069]/);
    expect(html).toContain('&lt;script&gt;window.x=1&lt;/script&gt;');
    expect(html).not.toContain('<script>');
  });

  it('enforces the 262,144-byte boundary', () => {
    const prefix = '\u001b[31m';
    const atLimit = renderAnsiLog(prefix + 'x'.repeat(262139));
    const overLimit = renderAnsiLog(prefix + 'x'.repeat(262140));

    expect(spanCount(atLimit)).toBe(1);
    expect(spanCount(overLimit)).toBe(0);
    expect(overLimit).toBe('x'.repeat(262140));
  });

  it('renders repeated terminated 8-bit C1 sequences in linear time', () => {
    const text = `${'\u009d0;t\u0007'.repeat(20_000)}visible`;
    const started = performance.now();
    const html = renderAnsiLog(text);

    expect(performance.now() - started).toBeLessThan(2000);
    expect(html).toBe('visible');
  });

  it('drops repeated unterminated 8-bit C1 introducers in rendered logs', () => {
    const text = `${'\u009d'.repeat(100_000)}visible`;
    const started = performance.now();
    const html = renderAnsiLog(text);

    expect(performance.now() - started).toBeLessThan(2000);
    expect(html).toBe('visible');
  });
});

describe('stripAnsi', () => {
  it('returns text without controls unchanged', () => {
    const text = 'visible text\nwith a tab\tand a newline';

    expect(stripAnsi(text)).toBe(text);
  });

  it('removes every escape family and keeps the visible text', () => {
    const text =
      '\u001b]8;;https://example.com/\u001b\\visible' +
      '\u001b]8;;\u001b\\' +
      '\u001b]52;c;cHduZWQ=\u0007clip' +
      '\u001bPdcs payload\u001b\\' +
      '\u001b_apc payload\u001b\\' +
      '\u001b(Btwo-byte' +
      '\u001b[31mred\u001b[0m';

    expect(stripAnsi(text)).toBe('visiblecliptwo-bytered');
  });

  it('removes 8-bit C1 escape families', () => {
    const text =
      '\u009d0;title\u0007osc' +
      '\u009d52;c;cHduZWQ=\u009cclip' +
      '\u0090dcs payload\u009c' +
      '\u009fapc payload\u009c' +
      '\u009b31mred\u009b0m';

    expect(stripAnsi(text)).toBe('oscclipred');
  });

  it('removes C0 and C1 controls but keeps newlines and tabs', () => {
    expect(
      stripAnsi('\u0000\u0001\u0007\u0008\u007f\u0085\u009ftext\nnext\ttab'),
    ).toBe('text\nnext\ttab');
  });

  it('drops unterminated OSC, DCS and APC payloads', () => {
    expect(stripAnsi('kept\u001b]52;c;payload')).toBe('kept');
    expect(stripAnsi('kept\u001bPpayload')).toBe('kept');
    expect(stripAnsi('kept\u001b_payload')).toBe('kept');
  });

  it('does not split a surrogate pair when a malformed CSI ends on an astral character', () => {
    const loneSurrogate =
      /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
    for (const introducer of ['\u001b[', '\u009b']) {
      const output = stripAnsi(`${introducer}\u{1F600}tail`);
      expect(output).toBe('tail');
      expect(output).not.toMatch(loneSurrogate);
    }
  });

  it('drops 100k repeated unterminated 8-bit string introducers in linear time', () => {
    const input = `${'\u009d'.repeat(100_000)}visible`;
    const started = performance.now();
    expect(stripAnsi(input)).toBe('visible');
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it('strips carriage return from CR-only text', () => {
    expect(stripAnsi('\r')).toBe('');
    expect(stripAnsi('a\rb')).toBe('ab');
    expect(stripAnsi('\rleading')).toBe('leading');
    expect(stripAnsi('trailing\r')).toBe('trailing');
    expect(stripAnsi('a\r\rb\r')).toBe('ab');
  });

  it('strips CR together with other C0 and C1 controls', () => {
    expect(stripAnsi('\r\u0001X')).toBe('X');
    expect(stripAnsi('\u0007\rX')).toBe('X');
    expect(stripAnsi('\r\u0085X')).toBe('X');
    expect(stripAnsi('A\r\u007fB\r\u009fC')).toBe('ABC');
  });

  it('normalizes CRLF and mixed line endings while keeping LF and tab', () => {
    expect(stripAnsi('a\r\nb')).toBe('a\nb');
    expect(stripAnsi('a\nb\rc')).toBe('a\nbc');
    expect(stripAnsi('a\r\tb\nc\r\nd\n')).toBe('a\tb\nc\nd\n');
  });

  it('strips CR with 7-bit and 8-bit ANSI escape sequences', () => {
    expect(stripAnsi('\u001b[31mred\r\nnext\u001b[0m')).toBe('red\nnext');
    expect(stripAnsi('\u001b]0;title\u0007a\r\nb')).toBe('a\nb');
    expect(stripAnsi('\u001b]8;;https://example.test\r\n\u001b\\link')).toBe(
      'link',
    );
    expect(stripAnsi('\u009b31mred\r\nnext\u009b0m')).toBe('red\nnext');
    expect(stripAnsi('\u009d0;title\u009ca\rb')).toBe('ab');
  });

  it('returns empty and clean text without CR or controls unchanged', () => {
    for (const text of [
      '',
      'plain text',
      'line one\nline two\ttabbed',
      'café 😀 [31m literal',
    ]) {
      expect(stripAnsi(text)).toBe(text);
    }
  });

  const mixedControlTokenArb = fc.constantFrom(
    '\r',
    '\n',
    '\t',
    'a',
    'b',
    ' ',
    '\u0000',
    '\u0001',
    '\u0007',
    '\u000b',
    '\u000c',
    '\u001f',
    '\u007f',
    '\u0085',
    '\u009b',
    '\u009c',
    '\u009d',
    '\u001b',
    '\u001b[',
    '[',
    ']',
    '\\',
    '31m',
    '0;title',
    ';',
  );
  const mixedTextArb = fc
    .array(mixedControlTokenArb, { maxLength: 24 })
    .map((parts) => parts.join(''));
  const cleanTextArb = fc
    .array(
      fc.constantFrom(
        'a',
        'B',
        '0',
        ' ',
        '\t',
        '\n',
        '.',
        '/',
        '-',
        '_',
        ':',
        '%',
        '[',
        ']',
        '\\',
        'é',
        '😀',
        '|',
        '#',
      ),
      { maxLength: 24 },
    )
    .map((parts) => parts.join(''));

  test.prop([mixedTextArb], { seed: 20261231, numRuns: 200 })(
    'never retains CR or a control other than LF and tab in mixed text',
    (text) => {
      const output = stripAnsi(text);

      strictEqual(output.includes('\r'), false);
      strictEqual(hasRetainedControl(output), false);
    },
  );

  test.prop([mixedTextArb], { seed: 20261231, numRuns: 200 })(
    'is idempotent on mixed text',
    (text) => {
      const once = stripAnsi(text);

      strictEqual(stripAnsi(text), once);
      strictEqual(stripAnsi(once), once);
    },
  );

  test.prop([cleanTextArb], { seed: 20261231, numRuns: 200 })(
    'returns clean text without CR or controls byte-identical',
    (text) => {
      strictEqual(stripAnsi(text), text);
    },
  );
});

describe('bidi controls', () => {
  const controls = '\u061c\u200e\u200f\u202a\u202e\u2066\u2069';

  it('includes ALM, LRM, RLM and the embedding and isolate controls', () => {
    for (const control of controls) {
      expect(isBidiControl(control.codePointAt(0) ?? 0)).toBe(true);
    }
    expect(isBidiControl(0x61)).toBe(false);
  });

  it('strips the complete set from report labels and single-line text', () => {
    expect(stripBidiControls(`a${controls}b`)).toBe('ab');
    expect(sanitizeSingleLineText(`a${controls}b`)).toBe('ab');
    expect(oneLine(`a${controls}b`)).toBe(`a${' '.repeat(7)}b`);
  });
});
