import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { renderReport } from '../../src/index.js';
import { CLIENT_SCRIPT } from '../../src/render/client-bundle.js';
import { inlineScriptHashes } from '../../src/render/html.js';
import { PRINT_SCRIPT } from '../../src/render/print-script.js';
import { messagesFixture } from '../helpers/fixtures.js';

function scriptHash(content: string): string {
  return `'sha256-${createHash('sha256').update(content, 'utf8').digest('base64')}'`;
}

function cspContent(html: string): string {
  return (
    /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(
      html,
    )?.[1] ?? ''
  );
}

describe('S21 inlineScriptHashes HTML-compliant scanner', () => {
  describe('start tags and attributes', () => {
    it('recognizes start and end tags case-insensitively', () => {
      const chunks = [
        '<script>const a = 1;</script>',
        '<SCRIPT>const b = 2;</SCRIPT>',
        '<ScRiPt>const c = 3;</sCrIpT>',
      ];

      expect(inlineScriptHashes(chunks)).toEqual([
        scriptHash('const a = 1;'),
        scriptHash('const b = 2;'),
        scriptHash('const c = 3;'),
      ]);
    });

    it('ends the start tag at the unquoted > outside double-quoted attributes', () => {
      const chunks = [
        '<script data-note="a > b">const a = 1;</script>',
        '<script title="x > y" type="module">const b = 2;</script>',
      ];

      expect(inlineScriptHashes(chunks)).toEqual([
        scriptHash('const a = 1;'),
        scriptHash('const b = 2;'),
      ]);
    });

    it('ends the start tag at the unquoted > outside single-quoted attributes', () => {
      const chunks = [
        "<script data-note='a > b'>const a = 1;</script>",
        "<script title='x > y' type='application/javascript'>const b = 2;</script>",
      ];

      expect(inlineScriptHashes(chunks)).toEqual([
        scriptHash('const a = 1;'),
        scriptHash('const b = 2;'),
      ]);
    });

    it('reads a type attribute that follows a quoted > attribute value', () => {
      const chunks = [
        '<script data-note="a > b" type="application/json">{"a":1}</script>',
        '<script data-note="a > b" type="module">const m = 1;</script>',
      ];

      expect(inlineScriptHashes(chunks)).toEqual([scriptHash('const m = 1;')]);
    });

    it('requires whitespace, / or > after the script name in a start tag', () => {
      const chunks = [
        '<scriptx>const x = 1;</script>',
        '<script-foo>const y = 2;</script>',
        '<script:foo>const z = 3;</script>',
        '<script >const ok = 4;</script>',
        '<script/>const slash = 5;</script>',
      ];

      expect(inlineScriptHashes(chunks)).toEqual([
        scriptHash('const ok = 4;'),
        scriptHash('const slash = 5;'),
      ]);
    });
  });

  describe('type attribute skip rule', () => {
    it('keeps the existing quoted-type skip rule and attribute syntax', () => {
      const chunks = [
        '<script type="application/json">{"a":1}</script>',
        '<script type="application/ld+json">{"b":2}</script>',
        '<script type="text/plain">plain</script>',
        '<script type="module">const m = 1;</script>',
        '<script type="text/javascript">const t = 2;</script>',
        '<script type="application/javascript">const a = 3;</script>',
        "<script TYPE = 'MODULE'>const u = 4;</script>",
      ];

      expect(inlineScriptHashes(chunks)).toEqual([
        scriptHash('const m = 1;'),
        scriptHash('const t = 2;'),
        scriptHash('const a = 3;'),
        scriptHash('const u = 4;'),
      ]);
    });

    it('preserves the exact existing type match for whitespace and parameters', () => {
      const chunks = [
        '<script type=" text/javascript ">const spaced = 1;</script>',
        '<script type="text/javascript; charset=utf-8">const param = 2;</script>',
        '<script type="module; foo=bar">const modParam = 3;</script>',
      ];

      expect(inlineScriptHashes(chunks)).toEqual([]);
    });

    it('skips unquoted non-JS type attributes and hashes unquoted JS types', () => {
      const chunks = [
        '<script type=application/json>{"a":1}</script>',
        '<script type=module>const m = 1;</script>',
        '<script type=text/javascript>const t = 2;</script>',
      ];

      expect(inlineScriptHashes(chunks)).toEqual([
        scriptHash('const m = 1;'),
        scriptHash('const t = 2;'),
      ]);
    });
  });

  describe('HTML-compliant end tags', () => {
    it.each([
      ['space before >', '</script >'],
      ['attribute before >', '</script foo>'],
      ['self-closing slash', '</script/>'],
      ['uppercase', '</SCRIPT>'],
      ['tab whitespace', '</script\t>'],
      ['newline whitespace', '</script\n>'],
    ])('closes at %s', (_name, endTag) => {
      expect(inlineScriptHashes([`<script>const a = 1;${endTag}`])).toEqual([
        scriptHash('const a = 1;'),
      ]);
    });

    it('does not close on near-miss end tags', () => {
      const content = 'a</scriptx>b</script-foo>c</script_x>d';

      expect(inlineScriptHashes([`<script>${content}</script>`])).toEqual([
        scriptHash(content),
      ]);
    });

    it('ends at the first HTML-compliant end tag and resumes after its >', () => {
      const chunks = [
        '<script>const a = "</scriptx>";</script ><script>const b = 2;</script>',
      ];

      expect(inlineScriptHashes(chunks)).toEqual([
        scriptHash('const a = "</scriptx>";'),
        scriptHash('const b = 2;'),
      ]);
    });

    it('scans through the end tag closing > before resuming', () => {
      const chunks = [
        '<script>const a = 1;</script foo=bar>const outside = 0;<script>const b = 2;</script>',
      ];

      expect(inlineScriptHashes(chunks)).toEqual([
        scriptHash('const a = 1;'),
        scriptHash('const b = 2;'),
      ]);
    });
  });

  describe('content boundaries, order and dedupe', () => {
    it('hashes script content containing <script> without re-opening', () => {
      const content = 'const a = "<script>";';

      expect(inlineScriptHashes([`<script>${content}</script>`])).toEqual([
        scriptHash(content),
      ]);
    });

    it('keeps <script> and </scriptx> text inside content before a valid end tag', () => {
      const content = 'const a = "<script>";</scriptx>';

      expect(inlineScriptHashes([`<script>${content}</script >`])).toEqual([
        scriptHash(content),
      ]);
    });

    it('hashes empty script content closed by HTML-compliant end tags', () => {
      const chunks = [
        '<script>const a = 1;</script>',
        '<script ></script >',
        '<script type="module"></script/>',
        '<script ></script >',
      ];

      expect(inlineScriptHashes(chunks)).toEqual([
        scriptHash('const a = 1;'),
        scriptHash(''),
      ]);
    });

    it('preserves first-seen order and dedupes across chunks with new end-tag forms', () => {
      const chunks = [
        '<script type="application/json">{"a":1}</script>',
        '<script data-x="1 > 2">const a = 1;</script >',
        '<SCRIPT>const b = 2;</SCRIPT>',
        '<script type="module">const a = 1;</script foo>',
        '<script>const b = 2;</script/>',
        '<script>const c = 3;</script>',
      ];

      expect(inlineScriptHashes(chunks)).toEqual([
        scriptHash('const a = 1;'),
        scriptHash('const b = 2;'),
        scriptHash('const c = 3;'),
      ]);
    });
  });

  describe('linear bounded scanning', () => {
    it('scans many unclosed script starts within a linear budget', () => {
      const starts = 40_000;
      const markup = '<script>'.repeat(starts);
      const started = performance.now();

      const hashes = inlineScriptHashes([markup]);
      const elapsed = performance.now() - started;

      expect(hashes).toEqual([]);
      expect(
        elapsed,
        `elapsed ${elapsed.toFixed(1)}ms for ${starts} starts`,
      ).toBeLessThan(1_000);
    });

    it('scans large content with many near-miss tags within budget', () => {
      const repeats = 20_000;
      const content = '<script></scriptx>'.repeat(repeats);
      const markup = `<script>${content}</script>`;
      const started = performance.now();

      const hashes = inlineScriptHashes([markup]);
      const elapsed = performance.now() - started;

      expect(hashes).toEqual([scriptHash(content)]);
      expect(
        elapsed,
        `elapsed ${elapsed.toFixed(1)}ms for ${repeats} near-misses`,
      ).toBeLessThan(1_000);
    });
  });

  describe('existing report CSP', () => {
    it('keeps generated report CSP hashes, meta bytes and script order unchanged', async () => {
      const html = await renderReport(messagesFixture('screenshot.ndjson'), {
        title: 'CSP S21',
      });

      expect(cspContent(html)).toBe(
        `default-src 'none'; img-src data: blob:; media-src data: blob:; style-src 'unsafe-inline'; script-src ${scriptHash(CLIENT_SCRIPT)} ${scriptHash(PRINT_SCRIPT)}; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`,
      );
    });

    it('keeps static reports script-free with script-src none', async () => {
      const html = await renderReport(messagesFixture('screenshot.ndjson'), {
        title: 'CSP S21 static',
        static: true,
      });

      expect(html).not.toMatch(/<script\b/i);
      expect(cspContent(html)).toContain("script-src 'none';");
    });
  });
});
