import { expect, test } from '@playwright/test';
import { mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCli, type CliIO } from '../../src/cli.js';
import { messagesFixture } from '../helpers/fixtures.js';
import { readPdf, removeReport, writePdf, type PdfFile } from './helpers.js';

// '1' runs the supported-host success smoke; 'negative' runs the
// root/unsupported negative control; unset skips both so the default browser
// gate stays unchanged.
const SANDBOX_GATE = process.env.TOLKIRA_PDF_SANDBOX_E2E;
const PAGE_INSET = (12 / 25.4) * 72;
const germanInput = fileURLToPath(
  new URL('../fixtures/i18n/german-testdata.json', import.meta.url),
);
const presentation = messagesFixture('attachments-presentation.ndjson');

async function runCliCaptured(argv: string[]) {
  let stdout = '';
  let stderr = '';
  const io: CliIO = {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  };
  const code = await runCli(argv, io);
  return { code, stdout, stderr };
}

function firstLine(stderr: string): string {
  return stderr.split(/\r?\n/)[0] ?? '';
}

test.describe('CLI Chromium PDF OS sandbox smoke', () => {
  test('renders a valid A4 PDF with --pdf-sandbox and leaves no temporary files', async ({
    browserName,
  }) => {
    test.skip(
      SANDBOX_GATE !== '1',
      'set TOLKIRA_PDF_SANDBOX_E2E=1 on a host with working OS sandbox support',
    );
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.setTimeout(180_000);

    let file: PdfFile | undefined;
    try {
      file = await writePdf([germanInput, presentation], {
        title: 'Sandbox smoke',
        locale: 'de',
        withReport: true,
        prefix: 'tolkira-pdf-sandbox-',
        extraArgs: ['--pdf-sandbox'],
      });

      expect(file.report).toBeDefined();
      await expect(readFile(file.report as string, 'utf8')).resolves.toContain(
        '<html',
      );
      const bytes = await readFile(file.pdf);
      expect(Buffer.from(bytes.subarray(0, 4)).toString('latin1')).toBe('%PDF');
      const info = readPdf(bytes);
      expect(info.pages, 'sandboxed PDF pages').toBeGreaterThanOrEqual(1);
      expect(info.width, 'A4 width').toBeGreaterThan(590);
      expect(info.width, 'A4 width').toBeLessThan(600);
      expect(info.height, 'A4 height').toBeGreaterThan(838);
      expect(info.height, 'A4 height').toBeLessThan(846);
      for (const [side, inset] of Object.entries(info.insets)) {
        expect(inset, `${side} 12 mm inset`).toBeGreaterThan(PAGE_INSET - 2);
        expect(inset, `${side} 12 mm inset`).toBeLessThan(PAGE_INSET + 2);
      }
      expect(info.images, 'embedded screenshots').toBeGreaterThan(0);
      const text = info.text.replaceAll(/\s+/g, '');
      expect(text).toContain('Fehlgeschlagen');
      expect(text).toContain('ÜberweisungohneDeckung');
      expect(info.text).not.toContain('about:blank');
      expect(info.text).not.toContain(file.dir);
      expect(info.text).not.toMatch(/Page\d+of\d+/i);
      expect((await readdir(file.dir)).sort()).toEqual([
        'report.html',
        'run.pdf',
      ]);
    } finally {
      if (file) await removeReport(file.dir);
    }
  });

  test('fails clearly with no partial PDF on a root or sandbox-restricted host', async ({
    browserName,
  }) => {
    test.skip(
      SANDBOX_GATE !== 'negative',
      'set TOLKIRA_PDF_SANDBOX_E2E=negative in a root or sandbox-restricted environment',
    );
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.setTimeout(180_000);

    const dir = await mkdtemp(
      path.join(tmpdir(), 'tolkira-pdf-sandbox-negative-'),
    );
    try {
      const report = path.join(dir, 'report.html');
      const output = path.join(dir, 'run.pdf');
      const email = path.join(dir, 'email.html');
      const result = await runCliCaptured([
        germanInput,
        '--out',
        report,
        '--pdf',
        output,
        '--email',
        email,
        '--pdf-sandbox',
      ]);

      expect(result.code).toBe(1);
      expect(result.stdout).toBe('');
      expect(result.stderr.split(/\r?\n/).filter(Boolean)).toHaveLength(1);
      const line = firstLine(result.stderr);
      expect(line).toContain(`tolkira: Cannot render PDF for ${output}: `);
      expect(line).toMatch(/sandbox/i);
      expect(line).toMatch(/non-root/i);
      expect(line).toMatch(/Linux|user namespace|container/i);
      expect(line).toMatch(/omit/i);
      expect(line).toContain('--pdf-sandbox');
      expect(line).toContain('chromiumSandbox');
      await expect(readFile(report, 'utf8')).resolves.toContain('<html');
      for (const file of [output, email]) {
        await expect(stat(file), file).rejects.toMatchObject({
          code: 'ENOENT',
        });
      }
      expect(
        (await readdir(dir)).filter((name) => name.endsWith('.tmp')),
      ).toEqual([]);
      expect(await readdir(dir)).toEqual(['report.html']);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
