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

describe('S18 PDF header and page numbers help and documentation', () => {
  it('lists --pdf-header and --pdf-page-numbers in --help with title/default and --pdf requirement copy', async () => {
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
    const lines = stdout.split('\n');

    const headerLine = lines.find((entry) => entry.includes('--pdf-header'));
    expect(headerLine, 'help line for --pdf-header').toBeDefined();
    expect(headerLine).toMatch(/--pdf(?!-)/);
    expect(headerLine).toMatch(/title|header/i);
    expect(headerLine).toMatch(/default|off|opt-in/i);

    const pagesLine = lines.find((entry) =>
      entry.includes('--pdf-page-numbers'),
    );
    expect(pagesLine, 'help line for --pdf-page-numbers').toBeDefined();
    expect(pagesLine).toMatch(/--pdf(?!-)/);
    expect(pagesLine).toMatch(/page/i);
    expect(pagesLine).toMatch(/number/i);
    expect(pagesLine).toMatch(/default|off|opt-in/i);
  });

  it('documents --pdf-header, --pdf-page-numbers, templates and PdfOptions in PDF.md', () => {
    expect(docs.pdf).toContain('--pdf-header');
    expect(docs.pdf).toContain('--pdf-page-numbers');
    expect(docs.pdf).toContain('pageNumber');
    expect(docs.pdf).toContain('totalPages');
    expect(docs.pdf).toMatch(/displayHeaderFooter[^.\n]{0,60}true/i);

    const flags = contextsFor(
      docs.pdf,
      ['--pdf-header', '--pdf-page-numbers'],
      1000,
      4500,
    );
    expect(flags).toMatch(/--pdf(?!-)/);
    expect(flags).toMatch(/default|off by default|opt-in/i);
    expect(flags).toMatch(/exit 2|exits 2|usage error/i);
    expect(flags).toMatch(/title/i);
    expect(flags).toMatch(/Tolkira report/);
    expect(flags).toMatch(/escap/i);
    expect(flags).toMatch(/sanit|strip|control|bidi/i);
    expect(flags).toMatch(/200/);
    expect(flags).toMatch(/code points?|characters?/i);
    expect(flags).toMatch(/ellipsis|…/i);
    expect(flags).toMatch(/headerTemplate|footerTemplate|template/i);
    expect(flags).toMatch(/URL/i);
    expect(flags).toMatch(/date/i);
    expect(flags).toMatch(
      /language-neutral|language neutral|locale-independent/i,
    );
    expect(flags).toMatch(/unchanged|identical|same/i);
    expect(flags).toMatch(/byte|bytes|options/i);

    const api = contextsFor(docs.pdf, ['renderPdf', 'PdfOptions'], 600, 2600);
    expect(api).toMatch(/header/i);
    expect(api).toMatch(/pageNumbers/);
    expect(api).toMatch(/title/);
    expect(api).toMatch(/Tolkira report/);
    expect(api).toMatch(/boolean/i);
    expect(api).toMatch(/string/i);
    expect(api).toMatch(
      /ignored without header|ignored when header|ignored unless header/i,
    );
    expect(api).toMatch(/invalid|reject|throw/i);

    expect(docs.pdf).not.toContain('page identity is B-021');
    expect(docs.pdf).not.toContain('page numbers are B-022');
  });

  it('documents --pdf-header, --pdf-page-numbers and PdfOptions fields in AGENT-INTERFACE.md', () => {
    expect(docs.agent).toContain('--pdf-header');
    expect(docs.agent).toContain('--pdf-page-numbers');

    const cli = contextsFor(
      docs.agent,
      ['--pdf-header', '--pdf-page-numbers'],
      800,
      3200,
    );
    expect(cli).toMatch(/--pdf(?!-)/);
    expect(cli).toMatch(/default|off by default|opt-in/i);
    expect(cli).toMatch(/exit 2|exits 2|usage error/i);
    expect(cli).toMatch(/title/i);
    expect(cli).toMatch(/Tolkira report/);
    expect(cli).toMatch(/escap/i);
    expect(cli).toMatch(/sanit|strip|control|bidi/i);
    expect(cli).toMatch(/200/);
    expect(cli).toMatch(/code points?|characters?/i);
    expect(cli).toMatch(/pageNumber/);
    expect(cli).toMatch(/totalPages/);
    expect(cli).toMatch(
      /language-neutral|language neutral|locale-independent/i,
    );
    expect(cli).toMatch(/URL/i);
    expect(cli).toMatch(/date/i);
    expect(cli).toMatch(/unchanged|identical|same/i);

    const api = contextsFor(docs.agent, ['PdfOptions'], 600, 2200);
    expect(api).toMatch(/header/);
    expect(api).toMatch(/pageNumbers/);
    expect(api).toMatch(/title/);
    expect(api).toMatch(/Tolkira report/);
    expect(api).toMatch(/boolean/i);
    expect(api).toMatch(/string/i);
    expect(api).toMatch(
      /ignored without header|ignored when header|ignored unless header/i,
    );
    expect(api).toMatch(/invalid|reject|throw/i);

    expect(docs.agent).not.toContain(
      'no custom paper, page numbers, custom header/footer',
    );
    expect(docs.agent).not.toContain('page identity is B-021');
  });

  it('keeps capabilities unchanged and free of pdf header/page-number fields', async () => {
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
    expect(stdout).not.toMatch(
      /pdf-header|pdfHeader|pdf-page-numbers|pdfPageNumbers/i,
    );
  });
});
