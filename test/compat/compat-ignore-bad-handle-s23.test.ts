import type { Stats } from 'node:fs';
import type { FileHandle } from 'node:fs/promises';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fsp from 'node:fs/promises';
import { generate } from '../../src/compat/cucumber-html-reporter.js';
import { resolveInputs } from '../../src/compat/options.js';
import { collectReportFiles } from '../../src/input/files.js';

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return {
    ...actual,
    open: vi.fn<typeof actual.open>(actual.open),
    readFile: vi.fn<typeof actual.readFile>(actual.readFile),
    stat: vi.fn<typeof actual.stat>(actual.stat),
  };
});

const MAX_TOTAL = 100 * 1024 * 1024;
const CAP_ERROR =
  'Inputs exceed 100 MB in total. Split the run into smaller inputs or reduce the attachment payload.';
const VALID = JSON.stringify([
  {
    uri: 'features/good.feature',
    name: 'Good feature',
    elements: [
      {
        keyword: 'Scenario',
        type: 'scenario',
        name: 'passes',
        steps: [
          {
            keyword: 'Given ',
            name: 'a step',
            result: { status: 'passed', duration: 1 },
          },
        ],
      },
    ],
  },
]);

const tempDirs: string[] = [];
let actualFs: typeof import('node:fs/promises');

beforeEach(async () => {
  actualFs =
    await vi.importActual<typeof import('node:fs/promises')>(
      'node:fs/promises',
    );
  vi.mocked(fsp.open).mockReset().mockImplementation(actualFs.open);
  vi.mocked(fsp.readFile).mockReset().mockImplementation(actualFs.readFile);
  vi.mocked(fsp.stat).mockReset().mockImplementation(actualFs.stat);
});

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-compat-handle-'));
  tempDirs.push(dir);
  return dir;
}

async function sparseFile(file: string, size: number): Promise<void> {
  const handle = await actualFs.open(file, 'w');
  try {
    await handle.truncate(size);
  } finally {
    await handle.close();
  }
}

interface TrackedHandleEntry {
  file: string;
  statCalls: number;
  readCalls: number;
  readFileCalls: number;
  closed: number;
}

interface TrackedOpen {
  entries: TrackedHandleEntry[];
  open: typeof actualFs.open;
}

function trackedOpen(): TrackedOpen {
  const entries: TrackedHandleEntry[] = [];
  const open = (async (
    file: Parameters<typeof actualFs.open>[0],
    flags?: Parameters<typeof actualFs.open>[1],
    mode?: Parameters<typeof actualFs.open>[2],
  ) => {
    const entry: TrackedHandleEntry = {
      file: String(file),
      statCalls: 0,
      readCalls: 0,
      readFileCalls: 0,
      closed: 0,
    };
    entries.push(entry);
    const handle = await (
      actualFs.open as (...args: readonly unknown[]) => Promise<FileHandle>
    )(file, flags, mode);
    const wrapped = {
      stat: async (...args: readonly unknown[]) => {
        entry.statCalls += 1;
        return (handle.stat as (...a: readonly unknown[]) => Promise<Stats>)(
          ...args,
        );
      },
      read: async (...args: readonly unknown[]) => {
        entry.readCalls += 1;
        return (handle.read as (...a: readonly unknown[]) => Promise<unknown>)(
          ...args,
        );
      },
      readFile: async (...args: readonly unknown[]) => {
        entry.readFileCalls += 1;
        return (
          handle.readFile as (...a: readonly unknown[]) => Promise<unknown>
        )(...args);
      },
      close: async () => {
        entry.closed += 1;
        return handle.close();
      },
    };
    return wrapped as unknown as FileHandle;
  }) as typeof actualFs.open;
  return { entries, open };
}

interface FakeHandleOptions {
  content: Buffer;
  size?: number;
  isFile?: boolean;
  statError?: Error;
  readError?: Error;
}

function fakeHandle(options: FakeHandleOptions): {
  handle: FileHandle;
  state: {
    statCalls: number;
    readCalls: number;
    readFileCalls: number;
    closeCalls: number;
  };
} {
  let position = 0;
  const state = {
    statCalls: 0,
    readCalls: 0,
    readFileCalls: 0,
    closeCalls: 0,
  };
  const handle = {
    stat: async () => {
      state.statCalls += 1;
      if (options.statError !== undefined) throw options.statError;
      const info = {
        isFile: () => options.isFile ?? true,
        size: options.size ?? options.content.length,
      };
      return info as unknown as Stats;
    },
    read: async (
      bufferOrOptions:
        | Buffer
        | {
            buffer: Buffer;
            offset?: number;
            length?: number;
            position?: number | null;
          },
      offset = 0,
      length?: number,
      positionArg: number | null = null,
    ) => {
      state.readCalls += 1;
      if (options.readError !== undefined) throw options.readError;
      let buffer: Buffer;
      let bufferOffset = offset;
      let readLength: number;
      let readPosition: number | null;
      if (Buffer.isBuffer(bufferOrOptions)) {
        buffer = bufferOrOptions;
        readLength = length ?? buffer.length - offset;
        readPosition = positionArg;
      } else {
        buffer = bufferOrOptions.buffer;
        bufferOffset = bufferOrOptions.offset ?? 0;
        readLength = bufferOrOptions.length ?? buffer.length - bufferOffset;
        readPosition = bufferOrOptions.position ?? null;
      }
      const start = readPosition === null ? position : readPosition;
      const end = Math.min(start + readLength, options.content.length);
      const bytesRead = Math.max(0, end - start);
      options.content.copy(buffer, bufferOffset, start, end);
      if (readPosition === null) position = end;
      return { bytesRead, buffer };
    },
    readFile: async () => {
      state.readFileCalls += 1;
      return options.content;
    },
    close: async () => {
      state.closeCalls += 1;
    },
  };
  return { handle: handle as unknown as FileHandle, state };
}

function jsonError(text: string): string {
  try {
    JSON.parse(text);
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error('expected JSON.parse to fail');
}

async function scannedJsonOrder(dir: string): Promise<string[]> {
  return (await collectReportFiles(dir)).filter(
    (file) => path.extname(file).toLowerCase() === '.json',
  );
}

describe('compat ignoreBadJsonFile single-handle scan', () => {
  it('scans valid, BOM, malformed, non-feature and oversized files through handles in order', async () => {
    const dir = await tempDir();
    const good = path.join(dir, 'good.json');
    const bom = path.join(dir, 'bom.json');
    const bad = path.join(dir, 'bad.json');
    const notFeature = path.join(dir, 'not-feature.json');
    const huge = path.join(dir, 'huge.json');
    await writeFile(good, VALID, 'utf8');
    await writeFile(bom, `\uFEFF${VALID}`, 'utf8');
    await writeFile(bad, '{not json', 'utf8');
    await writeFile(notFeature, '[1,2,3]', 'utf8');
    await sparseFile(huge, MAX_TOTAL + 1);
    const order = await scannedJsonOrder(dir);
    vi.mocked(fsp.open).mockClear();
    vi.mocked(fsp.readFile).mockClear();
    vi.mocked(fsp.stat).mockClear();
    const tracker = trackedOpen();
    vi.mocked(fsp.open).mockImplementation(tracker.open);
    const warnings: string[] = [];

    const valid = await resolveInputs(
      { jsonDir: dir, ignoreBadJsonFile: true },
      warnings,
    );

    expect(valid).toEqual(
      order.filter((file) => file === good || file === bom),
    );
    const expectedWarnings = order.flatMap((file) => {
      if (file === bad) {
        return [`skipped invalid JSON file ${bad}: ${jsonError('{not json')}`];
      }
      if (file === notFeature) {
        return [`skipped invalid JSON file ${notFeature}: not a feature array`];
      }
      if (file === huge) {
        return [`skipped oversized JSON file ${huge}: over 100 MB`];
      }
      return [];
    });
    expect(warnings).toEqual(expectedWarnings);
    expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    expect(vi.mocked(fsp.stat)).not.toHaveBeenCalled();
    expect(tracker.entries).toHaveLength(order.length);
    for (const entry of tracker.entries) {
      expect(entry.closed).toBe(1);
      expect(entry.statCalls).toBe(1);
    }
    const hugeEntry = tracker.entries.find((entry) => entry.file === huge);
    expect(hugeEntry).toMatchObject({ readCalls: 0, readFileCalls: 0 });
    for (const file of [good, bom, bad, notFeature]) {
      const entry = tracker.entries.find((item) => item.file === file);
      expect(
        entry !== undefined && entry.readCalls + entry.readFileCalls > 0,
      ).toBe(true);
    }
  });

  it('warns with the skipped prefix on open failure and keeps the valid files', async () => {
    const dir = await tempDir();
    const good = path.join(dir, 'good.json');
    const vanished = path.join(dir, 'vanished.json');
    await writeFile(good, VALID, 'utf8');
    await writeFile(vanished, VALID, 'utf8');
    vi.mocked(fsp.open).mockClear();
    vi.mocked(fsp.readFile).mockClear();
    vi.mocked(fsp.stat).mockClear();
    vi.mocked(fsp.open).mockImplementation(
      async (
        file: Parameters<typeof actualFs.open>[0],
        flags?: Parameters<typeof actualFs.open>[1],
        mode?: Parameters<typeof actualFs.open>[2],
      ) => {
        if (String(file) === vanished) {
          throw Object.assign(new Error('ENOENT: missing file'), {
            code: 'ENOENT',
          });
        }
        return (
          actualFs.open as (...args: readonly unknown[]) => Promise<FileHandle>
        )(file, flags, mode);
      },
    );
    const warnings: string[] = [];

    const valid = await resolveInputs(
      { jsonDir: dir, ignoreBadJsonFile: true },
      warnings,
    );

    expect(valid).toEqual([good]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(
      new RegExp(
        `^skipped invalid JSON file ${vanished.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')}: `,
      ),
    );
    expect(warnings[0]).toContain('ENOENT');
    expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    expect(vi.mocked(fsp.stat)).not.toHaveBeenCalled();
  });

  it('warns on a non-regular opened handle without reading it', async () => {
    const dir = await tempDir();
    const good = path.join(dir, 'good.json');
    const weird = path.join(dir, 'weird.json');
    await writeFile(good, VALID, 'utf8');
    await writeFile(weird, VALID, 'utf8');
    const { handle, state } = fakeHandle({
      content: Buffer.from(VALID),
      isFile: false,
    });
    vi.mocked(fsp.open).mockClear();
    vi.mocked(fsp.readFile).mockClear();
    vi.mocked(fsp.stat).mockClear();
    vi.mocked(fsp.open).mockImplementation(
      async (
        file: Parameters<typeof actualFs.open>[0],
        flags?: Parameters<typeof actualFs.open>[1],
        mode?: Parameters<typeof actualFs.open>[2],
      ) => {
        if (String(file) === weird) return handle;
        return (
          actualFs.open as (...args: readonly unknown[]) => Promise<FileHandle>
        )(file, flags, mode);
      },
    );
    const warnings: string[] = [];

    const valid = await resolveInputs(
      { jsonDir: dir, ignoreBadJsonFile: true },
      warnings,
    );

    expect(valid).toEqual([good]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(
      new RegExp(
        `^skipped invalid JSON file ${weird.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')}: .+`,
      ),
    );
    expect(state.statCalls).toBe(1);
    expect(state.readCalls).toBe(0);
    expect(state.readFileCalls).toBe(0);
    expect(state.closeCalls).toBe(1);
    expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    expect(vi.mocked(fsp.stat)).not.toHaveBeenCalled();
  });

  it('reports the exact oversized warning without reading the huge handle', async () => {
    const dir = await tempDir();
    const good = path.join(dir, 'good.json');
    const huge = path.join(dir, 'huge.json');
    await writeFile(good, VALID, 'utf8');
    await sparseFile(huge, MAX_TOTAL + 1);
    vi.mocked(fsp.open).mockClear();
    vi.mocked(fsp.readFile).mockClear();
    vi.mocked(fsp.stat).mockClear();
    const tracker = trackedOpen();
    vi.mocked(fsp.open).mockImplementation(tracker.open);
    const warnings: string[] = [];

    const valid = await resolveInputs(
      { jsonDir: dir, ignoreBadJsonFile: true },
      warnings,
    );

    expect(valid).toEqual([good]);
    expect(warnings).toEqual([
      `skipped oversized JSON file ${huge}: over 100 MB`,
    ]);
    const hugeEntry = tracker.entries.find((entry) => entry.file === huge);
    expect(hugeEntry).toMatchObject({
      statCalls: 1,
      readCalls: 0,
      readFileCalls: 0,
      closed: 1,
    });
    expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    expect(vi.mocked(fsp.stat)).not.toHaveBeenCalled();
  });

  it('enforces the total cap before reading the second file and closes both handles', async () => {
    const dir = await tempDir();
    const first = path.join(dir, 'first.json');
    const second = path.join(dir, 'second.json');
    const half = Math.floor(MAX_TOTAL / 2) + 1;
    await sparseFile(first, half);
    await sparseFile(second, half);
    vi.mocked(fsp.open).mockClear();
    vi.mocked(fsp.readFile).mockClear();
    vi.mocked(fsp.stat).mockClear();
    const tracker = trackedOpen();
    vi.mocked(fsp.open).mockImplementation(tracker.open);
    const warnings: string[] = [];

    await expect(
      resolveInputs({ jsonDir: dir, ignoreBadJsonFile: true }, warnings),
    ).rejects.toThrow(CAP_ERROR);

    expect(tracker.entries).toHaveLength(2);
    expect(tracker.entries.every((entry) => entry.closed === 1)).toBe(true);
    expect(
      tracker.entries.filter(
        (entry) => entry.readCalls + entry.readFileCalls === 0,
      ),
    ).toHaveLength(1);
    expect(
      tracker.entries.filter(
        (entry) => entry.readCalls + entry.readFileCalls > 0,
      ),
    ).toHaveLength(1);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/^skipped invalid JSON file /);
    expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    expect(vi.mocked(fsp.stat)).not.toHaveBeenCalled();
  }, 30_000);

  it('keeps compat warning order and generated output for ignoreBadJsonFile', async () => {
    const dir = await tempDir();
    const good = path.join(dir, 'good.json');
    const bad = path.join(dir, 'bad.json');
    await writeFile(good, VALID, 'utf8');
    await writeFile(bad, '[1,2,3]', 'utf8');
    const output = path.join(dir, 'report.html');

    const result = await generate({
      jsonDir: dir,
      output,
      ignoreBadJsonFile: true,
      theme: 'bootstrap',
    });

    expect(result.warnings[0]).toBe(
      'theme: ignored; Tolkira uses its own theme',
    );
    expect(result.warnings).toContain(
      `skipped invalid JSON file ${bad}: not a feature array`,
    );
    const html = await readFile(output, 'utf8');
    expect(html).toContain('Good feature');
    const sidecar = JSON.parse(await readFile(`${output}.json`, 'utf8')) as {
      uri: string;
    }[];
    expect(sidecar.map((feature) => feature.uri)).toEqual([
      'features/good.feature',
    ]);
  });
});
