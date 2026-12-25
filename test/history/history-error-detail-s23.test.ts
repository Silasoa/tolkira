import { mkdtemp, open, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readHistory, writeHistory } from '../../src/history.js';
import { oneLine } from '../../src/text.js';

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return {
    ...actual,
    open: vi.fn<typeof actual.open>(actual.open),
  };
});

const tempDirs: string[] = [];

beforeEach(async () => {
  const actual =
    await vi.importActual<typeof import('node:fs/promises')>(
      'node:fs/promises',
    );
  vi.mocked(open).mockReset().mockImplementation(actual.open);
});

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-history-error-'));
  tempDirs.push(dir);
  return dir;
}

function ioError(message: string): Error & { code: string } {
  return Object.assign(new Error(message), { code: 'EIO' });
}

function hasRawControl(text: string): boolean {
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) return true;
  }
  return false;
}

describe('history I/O error detail flattening', () => {
  it('flattens the read error detail and keeps the prefix', async () => {
    const file = path.join(await tempDir(), 'history\nfile\u0007.json');
    const detail = 'EIO: read failed\nline\u0007end';
    vi.mocked(open).mockRejectedValueOnce(ioError(detail));

    const error = await readHistory(file).then(
      () => undefined,
      (reason: unknown) => reason as Error,
    );

    expect(error).toBeInstanceOf(Error);
    expect(error?.message).toBe(
      `Cannot read history file ${oneLine(file)}: ${oneLine(detail)}`,
    );
    expect(error?.message.startsWith('Cannot read history file ')).toBe(true);
    expect(hasRawControl(error?.message ?? '')).toBe(false);
    expect(error?.message).toContain('EIO: read failed line end');
  });

  it('keeps ordinary read error detail unchanged', async () => {
    const file = path.join(await tempDir(), 'history.json');
    vi.mocked(open).mockRejectedValueOnce(ioError('EIO: plain failure'));

    await expect(readHistory(file)).rejects.toThrow(
      `Cannot read history file ${oneLine(file)}: EIO: plain failure`,
    );
  });

  it('flattens the stored-schema write-peek I/O detail and leaves the file untouched', async () => {
    const dir = await tempDir();
    const target = path.join(dir, 'history.json');
    const sentinel = '{"schemaVersion":1,"runs":[]}\n';
    await writeFile(target, sentinel, 'utf8');
    const detail = 'EIO: peek failed\nline\u0007end';
    vi.mocked(open).mockRejectedValueOnce(ioError(detail));

    const error = await writeHistory(target, []).then(
      () => undefined,
      (reason: unknown) => reason as Error,
    );

    expect(error).toBeInstanceOf(Error);
    expect(error?.message).toBe(
      `Cannot write history file ${oneLine(target)}: ${oneLine(detail)}`,
    );
    expect(error?.message.startsWith('Cannot write history file ')).toBe(true);
    expect(hasRawControl(error?.message ?? '')).toBe(false);
    expect(error?.message).toContain('EIO: peek failed line end');
    await expect(readFile(target, 'utf8')).resolves.toBe(sentinel);
  });

  it('keeps ordinary write-peek validation messages unchanged', async () => {
    const dir = await tempDir();
    const file = path.join(dir, 'history.json');
    await writeFile(file, '{"schemaVersion":', 'utf8');

    await expect(writeHistory(file, [])).rejects.toThrow(
      `Cannot write history file ${file}: not valid JSON`,
    );
  });

  it('uses the real open implementation for ordinary reads', async () => {
    const dir = await tempDir();
    const file = path.join(dir, 'missing.json');

    await expect(readHistory(file)).resolves.toEqual([]);
  });
});
