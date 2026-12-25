import { execFile } from 'node:child_process';
import { constants, readFileSync } from 'node:fs';
import type { Stats } from 'node:fs';
import type { FileHandle } from 'node:fs/promises';
import {
  mkdtemp,
  readFile,
  rm,
  symlink,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runCli } from '../../src/cli.js';
import {
  MAX_TOTAL_INPUT_BYTES,
  loadResolvedInputs,
  resolveInputFiles,
} from '../../src/input/load.js';
import * as fsp from 'node:fs/promises';

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return {
    ...actual,
    open: vi.fn<typeof actual.open>(actual.open),
    readFile: vi.fn<typeof actual.readFile>(actual.readFile),
    stat: vi.fn<typeof actual.stat>(actual.stat),
  };
});

const execFileAsync = promisify(execFile);

const LEGACY = JSON.stringify([
  {
    uri: 'features/handle.feature',
    name: 'Handle input',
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

const MESSAGE_LINES = readFileSync(
  fileURLToPath(new URL('../fixtures/messages/second.ndjson', import.meta.url)),
  'utf8',
)
  .split('\n')
  .filter(Boolean);
const TWO_ENVELOPES = `${MESSAGE_LINES[2] ?? ''}\n${MESSAGE_LINES[3] ?? ''}\n`;
const FIRST_ENVELOPE_BYTES = Buffer.byteLength(`${MESSAGE_LINES[2] ?? ''}\n`);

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
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-input-handle-'));
  tempDirs.push(dir);
  return dir;
}

interface TrackedHandleEntry {
  file: string;
  statCalls: number;
  readCalls: number;
  readFileCalls: number;
  totalRead: number;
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
      totalRead: 0,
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
        const result = await (
          handle.read as (
            ...a: readonly unknown[]
          ) => Promise<{ bytesRead: number; buffer: Buffer }>
        )(...args);
        entry.totalRead += result.bytesRead;
        return result;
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
  chunkSize?: number;
  statError?: Error;
  readError?: Error;
  closeError?: Error;
}

function fakeHandle(options: FakeHandleOptions): {
  handle: FileHandle;
  state: {
    statCalls: number;
    readCalls: number;
    readFileCalls: number;
    totalRead: number;
    closeCalls: number;
  };
} {
  let position = 0;
  const state = {
    statCalls: 0,
    readCalls: 0,
    readFileCalls: 0,
    totalRead: 0,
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
      const chunk = options.chunkSize ?? readLength;
      const end = Math.min(
        start + Math.min(readLength, chunk),
        options.content.length,
      );
      const bytesRead = Math.max(0, end - start);
      options.content.copy(buffer, bufferOffset, start, end);
      if (readPosition === null) position = end;
      state.totalRead += bytesRead;
      return { bytesRead, buffer };
    },
    readFile: async () => {
      state.readFileCalls += 1;
      return options.content;
    },
    close: async () => {
      state.closeCalls += 1;
      if (options.closeError !== undefined) throw options.closeError;
    },
  };
  return { handle: handle as unknown as FileHandle, state };
}

describe('input loader single-handle bounded reads', () => {
  it('opens a regular input once read-only and reads through the handle', async () => {
    const dir = await tempDir();
    const file = path.join(dir, 'report.json');
    await writeFile(file, LEGACY, 'utf8');
    const resolved = await resolveInputFiles(file);
    vi.mocked(fsp.open).mockClear();
    vi.mocked(fsp.readFile).mockClear();
    vi.mocked(fsp.stat).mockClear();
    const tracker = trackedOpen();
    vi.mocked(fsp.open).mockImplementation(tracker.open);

    const groups = await loadResolvedInputs(resolved);

    expect(groups).toHaveLength(1);
    expect(groups[0]?.bytes).toBe(Buffer.byteLength(LEGACY));
    expect(groups[0]?.envelopes.length).toBeGreaterThan(0);
    expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    expect(vi.mocked(fsp.stat)).not.toHaveBeenCalled();
    expect(vi.mocked(fsp.open)).toHaveBeenCalledTimes(1);
    const call = vi.mocked(fsp.open).mock.calls[0];
    expect(call?.[0]).toBe(resolved.files[0]?.file);
    const flags = Number(call?.[1]);
    expect(
      flags &
        (constants.O_WRONLY |
          constants.O_RDWR |
          constants.O_CREAT |
          constants.O_TRUNC),
    ).toBe(0);
    if (constants.O_NONBLOCK !== undefined) {
      expect(flags & constants.O_NONBLOCK).toBe(constants.O_NONBLOCK);
    }
    expect(tracker.entries).toHaveLength(1);
    expect(tracker.entries[0]).toMatchObject({
      statCalls: 1,
      closed: 1,
      totalRead: Buffer.byteLength(LEGACY),
    });
    expect(tracker.entries[0]?.readCalls).toBeGreaterThan(0);
    expect(tracker.entries[0]?.readFileCalls).toBe(0);
  });

  it('closes the handle on a parse error and keeps the parser prefix', async () => {
    const dir = await tempDir();
    const file = path.join(dir, 'broken.ndjson');
    await writeFile(file, '{"meta":', 'utf8');
    const resolved = await resolveInputFiles(file);
    vi.mocked(fsp.open).mockClear();
    vi.mocked(fsp.readFile).mockClear();
    vi.mocked(fsp.stat).mockClear();
    const tracker = trackedOpen();
    vi.mocked(fsp.open).mockImplementation(tracker.open);

    await expect(loadResolvedInputs(resolved)).rejects.toThrow(
      /^Invalid JSON in /,
    );

    expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    expect(vi.mocked(fsp.stat)).not.toHaveBeenCalled();
    expect(tracker.entries).toHaveLength(1);
    expect(tracker.entries[0]?.closed).toBe(1);
  });

  it('rejects a non-regular opened handle with Unsupported input without reading', async () => {
    const file = path.join(await tempDir(), 'directory.json');
    const { handle, state } = fakeHandle({
      content: Buffer.from(LEGACY),
      size: 0,
      isFile: false,
    });
    vi.mocked(fsp.open).mockResolvedValueOnce(handle);
    vi.mocked(fsp.readFile).mockClear();
    vi.mocked(fsp.stat).mockClear();

    await expect(
      loadResolvedInputs({ files: [{ file, explicit: true }] }),
    ).rejects.toThrow(`Unsupported input: ${file}`);

    expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    expect(vi.mocked(fsp.stat)).not.toHaveBeenCalled();
    expect(state.statCalls).toBe(1);
    expect(state.readCalls).toBe(0);
    expect(state.closeCalls).toBe(1);
  });

  it('rejects one byte over the per-file cap from the handle without reading and closes it', async () => {
    const dir = await tempDir();
    const file = path.join(dir, 'over-cap.json');
    const handle = await actualFs.open(file, 'w');
    try {
      await handle.truncate(MAX_TOTAL_INPUT_BYTES + 1);
    } finally {
      await handle.close();
    }
    const resolved = await resolveInputFiles(file);
    vi.mocked(fsp.open).mockClear();
    vi.mocked(fsp.readFile).mockClear();
    vi.mocked(fsp.stat).mockClear();
    const tracker = trackedOpen();
    vi.mocked(fsp.open).mockImplementation(tracker.open);

    await expect(loadResolvedInputs(resolved)).rejects.toThrow(
      'Inputs exceed 100 MB in total. Split the run into smaller inputs or reduce the attachment payload.',
    );

    expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    expect(vi.mocked(fsp.stat)).not.toHaveBeenCalled();
    expect(tracker.entries).toHaveLength(1);
    expect(tracker.entries[0]).toMatchObject({
      statCalls: 1,
      readCalls: 0,
      totalRead: 0,
      closed: 1,
    });
  });

  it('accepts exactly the 100 MB cap from the handle and reports its size', async () => {
    const file = path.join(await tempDir(), 'exact-cap.json');
    const content = Buffer.from(LEGACY, 'utf8');
    const { handle, state } = fakeHandle({
      content,
      size: MAX_TOTAL_INPUT_BYTES,
    });
    vi.mocked(fsp.open).mockResolvedValueOnce(handle);
    vi.mocked(fsp.readFile).mockClear();
    vi.mocked(fsp.stat).mockClear();

    const groups = await loadResolvedInputs({
      files: [{ file, explicit: true }],
    });

    expect(groups).toHaveLength(1);
    expect(groups[0]?.bytes).toBe(MAX_TOTAL_INPUT_BYTES);
    expect(groups[0]?.envelopes.length).toBeGreaterThan(0);
    expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    expect(vi.mocked(fsp.stat)).not.toHaveBeenCalled();
    expect(state.statCalls).toBe(1);
    expect(state.readCalls).toBeGreaterThan(0);
    expect(state.totalRead).toBe(content.length);
    expect(state.closeCalls).toBe(1);
  }, 30_000);

  it('bounds a handle that grows after fstat to the reported size', async () => {
    const dir = await tempDir();
    const file = path.join(dir, 'growth.ndjson');
    await writeFile(file, TWO_ENVELOPES, 'utf8');
    const content = Buffer.from(TWO_ENVELOPES, 'utf8');
    const { handle, state } = fakeHandle({
      content,
      size: FIRST_ENVELOPE_BYTES,
    });
    vi.mocked(fsp.open).mockResolvedValueOnce(handle);
    vi.mocked(fsp.readFile).mockClear();
    vi.mocked(fsp.stat).mockClear();

    const groups = await loadResolvedInputs({
      files: [{ file, explicit: true }],
    });

    expect(groups).toHaveLength(1);
    expect(groups[0]?.bytes).toBe(FIRST_ENVELOPE_BYTES);
    expect(groups[0]?.envelopes).toHaveLength(1);
    expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    expect(vi.mocked(fsp.stat)).not.toHaveBeenCalled();
    expect(state.statCalls).toBe(1);
    expect(state.readCalls).toBeGreaterThan(0);
    expect(state.totalRead).toBe(FIRST_ENVELOPE_BYTES);
    expect(state.closeCalls).toBe(1);
  });

  it('accumulates short handle reads until the reported size', async () => {
    const file = path.join(await tempDir(), 'chunked.json');
    const content = Buffer.from(LEGACY, 'utf8');
    const { handle, state } = fakeHandle({ content, chunkSize: 5 });
    vi.mocked(fsp.open).mockResolvedValueOnce(handle);
    vi.mocked(fsp.readFile).mockClear();
    vi.mocked(fsp.stat).mockClear();

    const groups = await loadResolvedInputs({
      files: [{ file, explicit: true }],
    });

    expect(groups).toHaveLength(1);
    expect(groups[0]?.envelopes.length).toBeGreaterThan(0);
    expect(state.readCalls).toBeGreaterThan(1);
    expect(state.totalRead).toBe(content.length);
    expect(state.closeCalls).toBe(1);
    expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    expect(vi.mocked(fsp.stat)).not.toHaveBeenCalled();
  });

  it('keeps duplicate content deduplication and closes every handle', async () => {
    const dir = await tempDir();
    const first = path.join(dir, 'a.json');
    const second = path.join(dir, 'b.json');
    await writeFile(first, LEGACY, 'utf8');
    await writeFile(second, LEGACY, 'utf8');
    const resolved = await resolveInputFiles([first, second]);
    vi.mocked(fsp.open).mockClear();
    vi.mocked(fsp.readFile).mockClear();
    vi.mocked(fsp.stat).mockClear();
    const tracker = trackedOpen();
    vi.mocked(fsp.open).mockImplementation(tracker.open);

    const groups = await loadResolvedInputs(resolved);

    expect(groups).toHaveLength(1);
    expect(groups[0]?.bytes).toBe(Buffer.byteLength(LEGACY));
    expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    expect(tracker.entries).toHaveLength(2);
    expect(tracker.entries.every((entry) => entry.closed === 1)).toBe(true);
  });

  it('reads a BOM-prefixed input through the handle and counts its bytes', async () => {
    const dir = await tempDir();
    const file = path.join(dir, 'bom.json');
    const text = `\uFEFF${LEGACY}`;
    await writeFile(file, text, 'utf8');
    const resolved = await resolveInputFiles(file);
    vi.mocked(fsp.open).mockClear();
    vi.mocked(fsp.readFile).mockClear();
    vi.mocked(fsp.stat).mockClear();
    const tracker = trackedOpen();
    vi.mocked(fsp.open).mockImplementation(tracker.open);

    const groups = await loadResolvedInputs(resolved);

    expect(groups).toHaveLength(1);
    expect(groups[0]?.bytes).toBe(Buffer.byteLength(text, 'utf8'));
    expect(groups[0]?.envelopes.length).toBeGreaterThan(0);
    expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    expect(tracker.entries).toHaveLength(1);
    expect(tracker.entries[0]?.closed).toBe(1);
  });

  it('keeps the vanished resolved path error prefix without pinning stat or open wording', async () => {
    const dir = await tempDir();
    const file = path.join(dir, 'vanished.json');
    await writeFile(file, LEGACY, 'utf8');
    const resolved = await resolveInputFiles(file);
    const resolvedFile = resolved.files[0]?.file;
    await rm(file);

    const error = await loadResolvedInputs(resolved).then(
      () => undefined,
      (reason: unknown) => reason as Error,
    );

    expect(error).toBeInstanceOf(Error);
    expect(error?.message).toContain('ENOENT');
    expect(resolvedFile).toBeDefined();
    expect(error?.message).toContain(resolvedFile ?? file);
  });

  it.skipIf(process.platform === 'win32')(
    'rejects a POSIX FIFO resolved input without blocking or reading',
    async () => {
      const dir = await tempDir();
      const fifo = path.join(dir, 'report.fifo');
      await execFileAsync('mkfifo', [fifo]);
      vi.mocked(fsp.open).mockClear();
      vi.mocked(fsp.readFile).mockClear();
      vi.mocked(fsp.stat).mockClear();

      await expect(
        loadResolvedInputs({ files: [{ file: fifo, explicit: true }] }),
      ).rejects.toThrow(`Unsupported input: ${fifo}`);

      expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    },
  );

  it.skipIf(process.platform === 'win32')(
    'rejects a POSIX device node resolved input without reading',
    async () => {
      const device = '/dev/null';
      vi.mocked(fsp.open).mockClear();
      vi.mocked(fsp.readFile).mockClear();
      vi.mocked(fsp.stat).mockClear();

      await expect(
        loadResolvedInputs({ files: [{ file: device, explicit: true }] }),
      ).rejects.toThrow(`Unsupported input: ${device}`);

      expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    },
  );

  it.skipIf(process.platform === 'win32')(
    'reads the opened handle when the path is swapped after open',
    async () => {
      const dir = await tempDir();
      const original = path.join(dir, 'original.json');
      const replacement = path.join(dir, 'replacement.json');
      await writeFile(original, LEGACY, 'utf8');
      await writeFile(
        replacement,
        LEGACY.replace('Handle input', 'Replacement input'),
        'utf8',
      );
      const link = path.join(dir, 'report.json');
      await symlink(original, link, 'file');
      vi.mocked(fsp.open).mockClear();
      vi.mocked(fsp.readFile).mockClear();
      vi.mocked(fsp.stat).mockClear();
      const swapOpen = (async (...args: readonly unknown[]) => {
        const opened = await (
          actualFs.open as (...input: readonly unknown[]) => Promise<FileHandle>
        )(...args);
        await unlink(link);
        await symlink(replacement, link, 'file');
        return opened;
      }) as typeof actualFs.open;
      vi.mocked(fsp.open).mockImplementationOnce(swapOpen);

      const groups = await loadResolvedInputs({
        files: [{ file: link, explicit: true }],
      });

      expect(groups).toHaveLength(1);
      expect(groups[0]?.file).toBe(link);
      expect(JSON.stringify(groups[0]?.envelopes)).toContain('Handle input');
      expect(JSON.stringify(groups[0]?.envelopes)).not.toContain(
        'Replacement input',
      );
      expect(vi.mocked(fsp.open)).toHaveBeenCalledTimes(1);
      expect(vi.mocked(fsp.stat)).not.toHaveBeenCalled();
      expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    },
  );

  it('keeps CLI error prefixes and writes no output for malformed or missing inputs', async () => {
    const dir = await tempDir();
    const malformed = path.join(dir, 'broken.ndjson');
    await writeFile(malformed, '{"meta":', 'utf8');
    const output = path.join(dir, 'report.html');
    let stderr = '';
    const code = await runCli([malformed, '--out', output], {
      stdout: () => undefined,
      stderr: (text) => {
        stderr += text;
      },
    });
    expect(code).toBe(1);
    expect(stderr).toMatch(/^tolkira: Invalid JSON in /);
    expect(stderr).toContain(path.basename(malformed));
    await expect(readFile(output, 'utf8')).rejects.toMatchObject({
      code: 'ENOENT',
    });

    const missing = path.join(dir, 'missing.json');
    stderr = '';
    const missingCode = await runCli([missing, '--out', output], {
      stdout: () => undefined,
      stderr: (text) => {
        stderr += text;
      },
    });
    expect(missingCode).toBe(1);
    expect(stderr).toMatch(/^tolkira: ENOENT/);
    expect(stderr).toContain(path.basename(missing));
    await expect(readFile(output, 'utf8')).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });
});
