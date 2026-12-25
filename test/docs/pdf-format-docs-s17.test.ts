import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli.js';

function readText(relative: string): string {
  return readFileSync(new URL(`../../${relative}`, import.meta.url), 'utf8');
}

function normalized(text: string): string {
  return text.replaceAll(/\s+/g, ' ');
}

function contextsFor(
  text: string,
  tokens: string[],
  before: number,
  after: number,
): string {
  const contexts: string[] = [];
  for (const token of tokens) {
    let from = 0;
    while (from <= text.length) {
      const index = text.indexOf(token, from);
      if (index < 0) break;
      contexts.push(text.slice(Math.max(0, index - before), index + after));
      from = index + token.length;
    }
  }
  return contexts.join('\n');
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

const docs = {
  pdf: normalized(readText('docs/PDF.md')),
  agent: normalized(readText('docs/AGENT-INTERFACE.md')),
} as const;

describe('S17 PDF paper format help and documentation', () => {
  it('lists --pdf-format a4|letter in --help with default and --pdf requirement copy', async () => {
    let stdout = '';
    let stderr = '';
    const code = await runCli(['--help'], {
      stdout: (text) => {
        stdout += text;
      },
      stderr: (text) => {
        stderr += text;
      },
    });

    expect(code).toBe(0);
    expect(stderr).toBe('');
    const line = stdout
      .split('\n')
      .find((entry) => entry.includes('--pdf-format'));
    expect(line, 'help line for --pdf-format').toBeDefined();
    expect(line).toMatch(/\ba4\b/);
    expect(line).toMatch(/\bletter\b/);
    expect(line).toMatch(/default/i);
    expect(line).toMatch(/--pdf(?!-format)/);
  });

  it('documents --pdf-format, the API format option, Letter mapping and limits in PDF.md', () => {
    expect(docs.pdf).toContain('--pdf-format');
    expect(docs.pdf).toMatch(/format:\s*'A4'/);
    expect(docs.pdf).toMatch(/format:\s*'Letter'/);
    expect(docs.pdf).toMatch(
      /format\?:\s*'a4'\s*\|\s*'letter'|'a4'\s*\|\s*'letter'/,
    );

    const option = contextsFor(
      docs.pdf,
      ['--pdf-format', 'format?:'],
      700,
      2600,
    );
    expect(option).toMatch(/a4/);
    expect(option).toMatch(/letter/i);
    expect(option).toMatch(/--pdf(?!-format)/);
    expect(option).toMatch(/default/i);
    expect(option).toMatch(/exit 2|exits 2|usage error/i);
    expect(option).toMatch(/lowercase/i);
    expect(option).toMatch(/unchanged|identical|same/i);
    expect(option).toMatch(/byte|bytes|options/i);

    const api = contextsFor(docs.pdf, ['renderPdf'], 500, 2400);
    expect(api).toMatch(/format/i);
    expect(api).toMatch(/a4/i);
    expect(api).toMatch(/letter/i);
    expect(api).toMatch(/default|optional/i);
    expect(api).toMatch(/invalid|reject|throw/i);

    expect(docs.pdf).toMatch(/custom paper/i);
    expect(docs.pdf).toMatch(/landscape/i);
    expect(docs.pdf).toMatch(/Chromium[- ]only/i);

    expect(docs.pdf).not.toContain('Letter and custom paper are not exposed');
    expect(docs.pdf).not.toContain('A4 portrait only');
    expect(docs.pdf).not.toContain('no Letter or custom paper');
    expect(docs.pdf).not.toContain('Letter/custom paper is B-030');
  });

  it('documents --pdf-format and PdfOptions.format in AGENT-INTERFACE.md', () => {
    expect(docs.agent).toContain('--pdf-format');

    const cli = contextsFor(docs.agent, ['--pdf-format'], 700, 2400);
    expect(cli).toMatch(/a4/);
    expect(cli).toMatch(/letter/i);
    expect(cli).toMatch(/--pdf(?!-format)/);
    expect(cli).toMatch(/default/i);
    expect(cli).toMatch(/exit 2|exits 2|usage error/i);
    expect(cli).toMatch(/lowercase/i);
    expect(cli).toMatch(/unchanged|identical|same/i);

    const api = contextsFor(docs.agent, ['PdfOptions'], 500, 1800);
    expect(api).toMatch(/format/);
    expect(api).toMatch(/a4/i);
    expect(api).toMatch(/letter/i);
    expect(api).toMatch(/default/i);
    expect(api).toMatch(/invalid|reject|throw/i);

    expect(docs.agent).toMatch(/custom paper/i);
    expect(docs.agent).toMatch(/landscape/i);
    expect(docs.agent).not.toContain(
      'Letter/custom paper and landscape are not exposed',
    );
    expect(docs.agent).not.toContain(
      'It is A4 portrait only (no Letter/custom paper)',
    );
    expect(docs.agent).not.toMatch(/PdfOptions` has only the optional/);
  });

  it('keeps capabilities unchanged and free of pdf format fields', async () => {
    let stdout = '';
    let stderr = '';
    const code = await runCli(['--capabilities'], {
      stdout: (text) => {
        stdout += text;
      },
      stderr: (text) => {
        stderr += text;
      },
    });

    expect(code).toBe(0);
    expect(stderr).toBe('');
    expect(Buffer.byteLength(stdout, 'utf8')).toBe(1463);
    expect(sha256(stdout)).toBe(
      '29d1e6dbecdb01d1a22e95cb6ffc5457669cea30f8c7f78d21560cf999239a05',
    );
    expect(stdout).not.toMatch(/pdf-format|pdfFormat/i);
  });
});
