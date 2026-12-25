import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { readLogo } from '../../src/cli/logo.js';
import { runReadLogoInChild } from '../helpers/logo-child.js';

const VALID_SVG_PREFIXES = [
  [
    'leading whitespace and newlines',
    ' \r\n\t<svg xmlns="http://www.w3.org/2000/svg"></svg>',
  ],
  ['UTF-8 BOM', '\uFEFF<svg xmlns="http://www.w3.org/2000/svg"></svg>'],
  [
    'XML declaration',
    '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg"></svg>',
  ],
  [
    'DOCTYPE',
    '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n<svg xmlns="http://www.w3.org/2000/svg"></svg>',
  ],
  [
    'DOCTYPE with an internal subset and entity declaration',
    '<!DOCTYPE svg [<!ENTITY logo "x">]><svg xmlns="http://www.w3.org/2000/svg"></svg>',
  ],
  [
    'DOCTYPE SYSTEM identifier containing >',
    '<!DOCTYPE svg SYSTEM "a>b"><svg xmlns="http://www.w3.org/2000/svg"></svg>',
  ],
  [
    'DOCTYPE PUBLIC identifiers containing > and single quotes',
    '<!DOCTYPE svg PUBLIC \'-//W3C//DTD > SVG//EN\' "a>b"><svg></svg>',
  ],
  [
    'DOCTYPE internal subset with nested brackets and quotes',
    '<!DOCTYPE svg [<!ENTITY x "a[b<c>d]"><!ENTITY y \'e>f\'>]><svg></svg>',
  ],
  [
    'repeated comments',
    '<!-- one -->\n<!-- two -->\n<svg xmlns="http://www.w3.org/2000/svg"></svg>',
  ],
  [
    'XML declaration, DOCTYPE and comments in sequence',
    '\uFEFF<?xml version="1.0"?>\r\n<!DOCTYPE svg>\n<!-- one -->\n  <!-- two -->\n<SVG viewBox="0 0 1 1"></SVG>',
  ],
  [
    'case-insensitive SVG element',
    '<SVG xmlns="http://www.w3.org/2000/svg"></SVG>',
  ],
  [
    'attributes and self-closing tag',
    '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>',
  ],
  [
    'leading newlines before XML declaration',
    '\n\n<?xml version="1.0"?>\n<svg></svg>',
  ],
] as const;

const INVALID_SVG_PREFIXES = [
  ['empty input', ''],
  ['plain text', 'not an svg'],
  ['HTML document', '<html><body><svg></svg></body></html>'],
  ['script before svg', '<script>alert(1)</script><svg></svg>'],
  ['near-miss svg tag', '<svgx xmlns="http://www.w3.org/2000/svg"></svgx>'],
  ['unterminated comment', '<!-- <svg></svg>'],
  ['unterminated second comment', '<!-- ok --><!-- broken <svg'],
  ['malformed comment close', '<!-- bad --!><svg></svg>'],
  ['unterminated DOCTYPE', '<!DOCTYPE svg <svg></svg>'],
  ['unterminated DOCTYPE subset', '<!DOCTYPE svg [<!ENTITY x "y">'],
  ['unterminated DOCTYPE quote', '<!DOCTYPE svg SYSTEM "a><svg></svg>'],
  ['stray DOCTYPE closing bracket', '<!DOCTYPE svg ]><svg></svg>'],
  [
    'unbalanced extra DOCTYPE closing bracket',
    '<!DOCTYPE svg [<!ENTITY x "y">]]><svg></svg>',
  ],
  [
    'unterminated nested DOCTYPE bracket',
    '<!DOCTYPE svg [[<!ENTITY x "y">]><svg></svg>',
  ],
  [
    'DOCTYPE subset comment with an unmatched quote',
    "<!DOCTYPE svg [<!-- don't -->]><svg></svg>",
  ],
  ['script after comments', '<!-- ok --><script>alert(1)</script><svg></svg>'],
  [
    'script after XML declaration',
    '<?xml version="1.0"?><script><svg></svg></script>',
  ],
  ['unterminated XML declaration', '<?xml version="1.0"<svg></svg>'],
  ['repeated closing delimiters', '-->'.repeat(30)],
  ['repeated unclosed XML declarations', '<?xml'.repeat(30)],
  [
    'nested comment opener and closer pile',
    `${'<!--'.repeat(20)}${'-->'.repeat(20)}<svg `,
  ],
] as const;

const HOSTILE_SVG_PREFIXES = [
  {
    name: 'repeated comment openers and closers before svg',
    content: `${'<!--'.repeat(100)}${'-->'.repeat(100)}<svg xmlns="http://www.w3.org/2000/svg">`,
    accept: false,
  },
  {
    name: 'valid comments followed by long trailing whitespace before missing svg',
    content: `${'<!--a-->'.repeat(60)}${' '.repeat(300)}`,
    accept: false,
  },
  {
    name: 'nested XML declarations before a comment pile and svg',
    content: `<?xml${'<?xml'.repeat(80)}?>${'<!--'.repeat(80)}${'-->'.repeat(80)}<svg `,
    accept: false,
  },
  {
    name: 'nested DOCTYPE and comment sequences before svg',
    content: `${'<!DOCTYPE svg ['.repeat(40)}${'<!--'.repeat(30)}${'-->'.repeat(30)}<svg `,
    accept: false,
  },
  {
    name: 'repeated closing delimiters only',
    content: '-->'.repeat(120),
    accept: false,
  },
  {
    name: 'repeated unclosed XML declarations',
    content: '<?xml'.repeat(150),
    accept: false,
  },
  {
    name: 'unterminated comment spanning the prefix',
    content: `<!--${'a'.repeat(1010)}`,
    accept: false,
  },
  {
    name: 'unterminated DOCTYPE spanning the prefix',
    content: `<!DOCTYPE svg ${'a'.repeat(1008)}`,
    accept: false,
  },
  {
    name: 'unterminated quoted bracket and angle pile in DOCTYPE',
    content: `<!DOCTYPE svg [<!ENTITY x "${'['.repeat(200)}${'>'.repeat(200)}`,
    accept: false,
  },
  {
    name: '100 well-formed repeated comments before svg',
    content: `${'<!-- c -->'.repeat(100)}<svg `,
    accept: true,
  },
] as const;

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-logo-svg-'));
  dirs.push(dir);
  return dir;
}

async function writeSvg(
  dir: string,
  content: string,
  name = 'logo.svg',
): Promise<{ file: string; bytes: Buffer }> {
  const file = path.join(dir, name);
  const bytes = Buffer.from(content, 'utf8');
  await writeFile(file, bytes);
  return { file, bytes };
}

function dataUri(mime: string, bytes: Uint8Array): string {
  return `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
}

describe('SVG logo prefix scanner', () => {
  it.each(VALID_SVG_PREFIXES)(
    'accepts a valid SVG logo with %s and returns its unchanged data URI',
    async (_label, content) => {
      const dir = await tempDir();
      const { file, bytes } = await writeSvg(dir, content);

      await expect(readLogo(file)).resolves.toBe(
        dataUri('image/svg+xml', bytes),
      );
    },
  );

  it.each(INVALID_SVG_PREFIXES)(
    'rejects an invalid SVG prefix with %s',
    async (_label, content) => {
      const dir = await tempDir();
      const { file } = await writeSvg(dir, content);

      await expect(readLogo(file)).rejects.toThrow(
        'Logo content does not match the ".svg" extension.',
      );
    },
  );

  it('accepts <svg completing exactly at the 1024-byte prefix boundary', async () => {
    const dir = await tempDir();
    const content = `${' '.repeat(1020)}<svg`;
    expect(Buffer.byteLength(content, 'utf8')).toBe(1024);
    const { file, bytes } = await writeSvg(dir, content);

    await expect(readLogo(file)).resolves.toBe(dataUri('image/svg+xml', bytes));
  });

  it('rejects when one extra byte pushes <svg beyond the 1024-byte prefix boundary', async () => {
    const dir = await tempDir();
    const content = `${' '.repeat(1021)}<svg></svg>`;
    const { file } = await writeSvg(dir, content);

    await expect(readLogo(file)).rejects.toThrow(
      'Logo content does not match the ".svg" extension.',
    );
  });

  it('accepts a comment ending at the boundary before <svg', async () => {
    const dir = await tempDir();
    const content = `<!--${' '.repeat(1013)}--><svg`;
    expect(Buffer.byteLength(content, 'utf8')).toBe(1024);
    const { file, bytes } = await writeSvg(dir, content);

    await expect(readLogo(file)).resolves.toBe(dataUri('image/svg+xml', bytes));
  });

  it('rejects when a comment boundary pushes <svg past the prefix', async () => {
    const dir = await tempDir();
    const content = `<!--${' '.repeat(1013)}--> <svg`;
    const { file } = await writeSvg(dir, content);

    await expect(readLogo(file)).rejects.toThrow(
      'Logo content does not match the ".svg" extension.',
    );
  });

  it.each(HOSTILE_SVG_PREFIXES)(
    'handles hostile SVG prefix "$name" in bounded time',
    async ({ content, accept }) => {
      const dir = await tempDir();
      const { file, bytes } = await writeSvg(dir, content);

      const result = await runReadLogoInChild(file, 3000);

      expect(result.timedOut, `child timed out; stderr=${result.stderr}`).toBe(
        false,
      );
      expect(result.status).toBe(0);
      const outcome = result.outcome;
      if (outcome === undefined) {
        throw new Error(`child produced no outcome; stderr=${result.stderr}`);
      }
      // 1,000 ms tolerates parallel full-suite load (the old 250 ms bound
      // flaked at ~500 ms) while staying far below the 3,000 ms outer timeout
      // and the original 1,500 ms catastrophic-backtracking Red timeout.
      expect(outcome.ms).toBeLessThan(1000);
      if (accept) {
        expect(outcome).toMatchObject({
          ok: true,
          uri: dataUri('image/svg+xml', bytes),
        });
      } else {
        expect(outcome).toMatchObject({
          ok: false,
          message: 'Logo content does not match the ".svg" extension.',
        });
      }
    },
    10_000,
  );
});
