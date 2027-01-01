import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The API guard must never launch a browser in `npm run check`: the engine is
// replaced by this fake page/browser pair (same pattern as pdf.test.ts).
const engine = vi.hoisted(() => {
  const page = {
    route:
      vi.fn<
        (
          pattern: RegExp,
          handler: (route: { abort: () => void }) => void,
        ) => Promise<void>
      >(),
    setContent:
      vi.fn<
        (
          html: string,
          options?: { waitUntil?: string; timeout?: number },
        ) => Promise<void>
      >(),
    evaluate: vi.fn<(task: () => Promise<void>) => Promise<void>>(),
    pdf: vi.fn<(options: Record<string, unknown>) => Promise<Uint8Array>>(),
  };
  const browser = {
    newPage: vi.fn<() => Promise<typeof page>>(),
    close: vi.fn<() => Promise<void>>(),
  };
  const chromium = {
    launch: vi.fn<() => Promise<typeof browser>>(),
  };
  return { page, browser, chromium };
});

const fsWrites = vi.hoisted(() => ({ calls: [] as string[] }));

// A file write from the PDF API would violate the byte-returning contract.
vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  const record =
    (name: string) =>
    (..._args: unknown[]): never => {
      fsWrites.calls.push(name);
      throw new Error(`unexpected ${name}`);
    };
  return {
    ...actual,
    writeFile: record('writeFile'),
    appendFile: record('appendFile'),
    copyFile: record('copyFile'),
    mkdir: record('mkdir'),
    rename: record('rename'),
    rm: record('rm'),
  };
});
vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>();
  const record =
    (name: string) =>
    (..._args: unknown[]): never => {
      fsWrites.calls.push(name);
      throw new Error(`unexpected ${name}`);
    };
  return {
    ...actual,
    writeFileSync: record('writeFileSync'),
    appendFileSync: record('appendFileSync'),
    renameSync: record('renameSync'),
    mkdirSync: record('mkdirSync'),
    createWriteStream: record('createWriteStream'),
  };
});

type RenderPdf = (
  html: string,
  options?: Record<string, unknown>,
) => Promise<Uint8Array>;

const HTML =
  '<!doctype html>\n<html lang="en" dir="ltr"><head><title>PDF run</title></head><body><h1>Report</h1></body></html>';

// Fixed fake-engine bytes, deliberately not valid UTF-8.
const PDF_BYTES = Buffer.from([
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x25, 0xff, 0xfe, 0x00,
  0x01, 0x80, 0x7f,
]);

const PDF_OPTION_KEYS = [
  'timeoutMs',
  'format',
  'paper',
  'header',
  'pageNumbers',
  'title',
  'footer',
  'chromiumSandbox',
  'tagged',
];

async function loadRenderPdf(): Promise<RenderPdf> {
  const module = await import('../../src/pdf.js');
  return module.renderPdf;
}

function sha256(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex');
}

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

beforeEach(() => {
  vi.resetModules();
  vi.doMock('playwright-core', () => ({ chromium: engine.chromium }));
  fsWrites.calls.length = 0;

  engine.chromium.launch.mockReset().mockResolvedValue(engine.browser);
  engine.browser.newPage.mockReset().mockResolvedValue(engine.page);
  engine.browser.close.mockReset().mockResolvedValue(undefined);
  engine.page.route.mockReset().mockResolvedValue(undefined);
  engine.page.setContent.mockReset().mockResolvedValue(undefined);
  engine.page.evaluate.mockReset().mockResolvedValue(undefined);
  engine.page.pdf.mockReset().mockResolvedValue(PDF_BYTES);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('PDF size warning API guard', () => {
  it('returns exactly the fake-engine bytes without writing files, stdout, stderr or a warning', async () => {
    const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    const renderPdf = await loadRenderPdf();

    const plain = await renderPdf(HTML);
    const withOptions = await renderPdf(HTML, {
      timeoutMs: 1_234,
      format: 'letter',
      header: true,
      pageNumbers: true,
      footer: 'Keep this literal',
    });

    for (const pdf of [plain, withOptions]) {
      expect(pdf).toBeInstanceOf(Uint8Array);
      expect(Buffer.from(pdf).equals(PDF_BYTES)).toBe(true);
      expect(pdf.byteLength).toBe(PDF_BYTES.byteLength);
    }
    expect(engine.page.pdf).toHaveBeenCalledTimes(2);
    expect(stdout).not.toHaveBeenCalled();
    expect(stderr).not.toHaveBeenCalled();
    expect(fsWrites.calls).toEqual([]);
    expect(Buffer.from(withOptions).toString('latin1')).not.toContain(
      'tolkira: warning',
    );
  });

  it('keeps PdfOptions at the existing option set (including chromiumSandbox and tagged) and src/pdf.ts free of size or warning options', async () => {
    const source = await readFile(
      new URL('../../src/pdf.ts', import.meta.url),
      'utf8',
    );
    const optionsBlock =
      /export interface PdfOptions \{([\s\S]*?)\n\}/.exec(source)?.[1] ?? '';
    const keys = [...optionsBlock.matchAll(/^ {2}([A-Za-z0-9_]+)\?:/gm)].map(
      (match) => match[1],
    );

    expect(keys).toEqual(PDF_OPTION_KEYS);
    expect(optionsBlock).not.toMatch(
      /maxSize|maxSizeMb|sizeWarning|pdfSize|threshold|warning|quiet/i,
    );
    expect(source).not.toMatch(
      /tolkira:\s*warning|formatMegabytes|process\.(?:stdout|stderr)|console\.(?:log|warn|error|info)/i,
    );
    expect(source).not.toMatch(/cli\/warnings/);
  });

  it('pins the measured pdf declarations and declaration manifest hashes', () => {
    const parity = JSON.parse(
      readFileSync(
        path.join(repoRoot, 'test', 'fixtures', 'build', 'parity.json'),
        'utf8',
      ),
    ) as {
      declarationManifest: { sha256: string };
      declarationHashes: Record<string, string>;
    };
    const declarationHash = parity.declarationHashes['dist/pdf.d.ts'];

    expect(declarationHash).toBe(
      '53167a13741f020bb8c50655e6edda7a8a4e6c47ea5bf247c44eb677605c8d8b',
    );
    expect(parity.declarationManifest.sha256).toBe(
      'c86b8236827edd98a0136b375d62b752f6a32688a59fbf9ea8b23e27f6653968',
    );

    const built = path.join(repoRoot, 'dist', 'pdf.d.ts');
    if (existsSync(built)) {
      const declaration = readFileSync(built, 'utf8');
      expect(sha256(declaration)).toBe(declarationHash);
      const optionsBlock =
        /export interface PdfOptions \{([\s\S]*?)\n\}/.exec(declaration)?.[1] ??
        '';
      const keys = [...optionsBlock.matchAll(/^ {4}([A-Za-z0-9_]+)\?:/gm)].map(
        (match) => match[1],
      );
      expect(keys).toEqual(PDF_OPTION_KEYS);
      expect(optionsBlock).not.toMatch(
        /maxSize|maxSizeMb|sizeWarning|pdfSize|threshold|warning|quiet/i,
      );
    }
  });
});
