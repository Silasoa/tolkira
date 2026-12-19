import type { FileHandle } from 'node:fs/promises';
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'node:fs/promises';
import { writeAtomicChunks } from '../src/output.js';
import { oneLine } from '../src/text.js';

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return {
    ...actual,
    mkdir: vi.fn<typeof actual.mkdir>(actual.mkdir),
    open: vi.fn<typeof actual.open>(actual.open),
    rename: vi.fn<typeof actual.rename>(actual.rename),
    rm: vi.fn<typeof actual.rm>(actual.rm),
    unlink: vi.fn<typeof actual.unlink>(actual.unlink),
  };
});

function fsError(code: string, message = 'denied'): NodeJS.ErrnoException {
  return Object.assign(new Error(message), { code });
}

function failure(): NodeJS.ErrnoException {
  return fsError('EIO', 'cleanup failed');
}

interface FakeHandleOptions {
  delayMs?: number;
  failWriteAt?: number;
  writeError?: Error;
  closeError?: Error;
  writePlan?: number[];
}

type FakeWrite = (
  buffer: Buffer,
  offset: number,
  length: number,
) => Promise<{ bytesWritten: number; buffer: Buffer }>;

function fakeHandle(events: string[], options: FakeHandleOptions = {}) {
  let writes = 0;
  let active = 0;
  let maxActive = 0;
  const writePlan = [...(options.writePlan ?? [])];
  const handle = {
    write: vi.fn<FakeWrite>(async (buffer, offset, length) => {
      writes += 1;
      const current = writes;
      active += 1;
      maxActive = Math.max(maxActive, active);
      const slice = buffer.subarray(offset, offset + length);
      events.push(`write:${current}:${slice.toString('utf8')}`);
      try {
        await new Promise((resolve) => {
          setTimeout(resolve, options.delayMs ?? 0);
        });
        if (
          options.failWriteAt === current &&
          options.writeError !== undefined
        ) {
          throw options.writeError;
        }
        const planned = writePlan.shift();
        return {
          bytesWritten: planned ?? length,
          buffer,
        };
      } finally {
        active -= 1;
      }
    }),
    close: vi.fn<() => Promise<void>>(async () => {
      events.push('close');
      if (options.closeError !== undefined) throw options.closeError;
    }),
  };
  return { handle, maxActive: () => maxActive, writes: () => writes };
}

function asHandle(value: object): FileHandle {
  return value as unknown as FileHandle;
}

function openCall(): {
  target: string | undefined;
  flags: unknown;
  mode: unknown;
} {
  const call = vi.mocked(fs.open).mock.calls[0];
  const target = call?.[0];
  const second = call?.[1];
  const third = call?.[2];
  if (typeof second === 'string' || second === undefined) {
    return {
      target: typeof target === 'string' ? target : undefined,
      flags: second,
      mode: third,
    };
  }
  const options = second as { flags?: unknown; mode?: unknown };
  return {
    target: typeof target === 'string' ? target : undefined,
    flags: options.flags,
    mode: options.mode,
  };
}

function cleanupCalls(): Array<{ name: 'rm' | 'unlink'; target: unknown }> {
  return [
    ...vi.mocked(fs.rm).mock.calls.map((call) => ({
      name: 'rm' as const,
      target: call[0],
    })),
    ...vi.mocked(fs.unlink).mock.calls.map((call) => ({
      name: 'unlink' as const,
      target: call[0],
    })),
  ];
}

function mockCleanup(events: string[], error?: Error): void {
  const implementation = async (target: unknown) => {
    events.push('cleanup');
    void target;
    if (error !== undefined) throw error;
  };
  vi.mocked(fs.rm).mockImplementationOnce(implementation);
  vi.mocked(fs.unlink).mockImplementationOnce(implementation);
}

const tempDirs: string[] = [];
let realFs: typeof import('node:fs/promises');

beforeEach(async () => {
  vi.clearAllMocks();
  realFs =
    await vi.importActual<typeof import('node:fs/promises')>(
      'node:fs/promises',
    );
  vi.mocked(fs.mkdir).mockReset().mockImplementation(realFs.mkdir);
  vi.mocked(fs.open).mockReset().mockImplementation(realFs.open);
  vi.mocked(fs.rename).mockReset().mockImplementation(realFs.rename);
  vi.mocked(fs.rm).mockReset().mockImplementation(realFs.rm);
  vi.mocked(fs.unlink).mockReset().mockImplementation(realFs.unlink);
});

afterEach(async () => {
  await Promise.all(
    tempDirs
      .splice(0)
      .map((dir) => realFs.rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await realFs.mkdtemp(path.join(tmpdir(), 'tolkira-output-'));
  tempDirs.push(dir);
  return dir;
}

async function* asyncChunks(values: string[]): AsyncGenerator<string> {
  for (const value of values) {
    await Promise.resolve();
    yield value;
  }
}

describe('writeAtomicChunks', () => {
  it('writes sync chunks through a same-directory temp file and creates parents recursively', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'nested', 'deep', 'report.html');
    const chunks = [
      '<!doctype html>',
      '😀\r\n',
      `lone ${String.fromCodePoint(0xd800)}`,
      '</body></html>',
    ];

    await writeAtomicChunks(output, chunks);

    expect(
      (await readFile(output)).equals(Buffer.from(chunks.join(''), 'utf8')),
    ).toBe(true);
    expect((await stat(output)).size).toBe(
      Buffer.byteLength(chunks.join(''), 'utf8'),
    );
    expect(await readdir(path.dirname(output))).toEqual(['report.html']);
    expect(vi.mocked(fs.rename)).toHaveBeenCalledTimes(1);
    const call = openCall();
    expect(call.target).toBeTypeOf('string');
    const target = call.target ?? '';
    expect(path.dirname(target)).toBe(path.dirname(output));
    expect(path.basename(target)).toMatch(
      /^\.report\.html\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.tmp$/,
    );
    expect(target).not.toBe(output);
    expect(call.flags).toBe('wx');
    expect(call.mode).toBe(0o600);
    expect(vi.mocked(fs.rename)).toHaveBeenCalledWith(target, output);
    expect(vi.mocked(fs.rm)).not.toHaveBeenCalled();
    expect(vi.mocked(fs.unlink)).not.toHaveBeenCalled();
  });

  it.skipIf(process.platform === 'win32')(
    'creates the report with mode 0600 on POSIX',
    async () => {
      const dir = await tempDir();
      const output = path.join(dir, 'mode.html');

      await writeAtomicChunks(output, ['x']);

      expect((await stat(output)).mode & 0o777).toBe(0o600);
    },
  );

  it('writes async iterables in chunk order with exact UTF-8 bytes', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'async.html');
    const chunks = [
      String.fromCodePoint(0xdc00),
      '😀 café 漢字\r\n',
      '<main>',
      '</main>',
    ];

    await writeAtomicChunks(output, asyncChunks(chunks));

    expect(
      (await readFile(output)).equals(Buffer.from(chunks.join(''), 'utf8')),
    ).toBe(true);
    expect((await stat(output)).size).toBe(
      Buffer.byteLength(chunks.join(''), 'utf8'),
    );
    expect(await readdir(dir)).toEqual(['async.html']);
  });

  it('writes empty sync and async chunk sequences as an empty report', async () => {
    const dir = await tempDir();
    for (const [name, iterable] of [
      ['empty-sync.html', [] as string[]],
      ['empty-async.html', asyncChunks([])],
    ] as const) {
      const output = path.join(dir, name);
      await writeAtomicChunks(output, iterable);
      expect(await readFile(output, 'utf8'), name).toBe('');
    }
    expect((await readdir(dir)).sort()).toEqual([
      'empty-async.html',
      'empty-sync.html',
    ]);
  });

  it('serializes awaited writes and closes the handle before rename', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'serial.html');
    const events: string[] = [];
    const { handle, maxActive } = fakeHandle(events, { delayMs: 5 });
    vi.mocked(fs.open).mockResolvedValueOnce(asHandle(handle));
    vi.mocked(fs.rename).mockImplementationOnce(async () => {
      events.push('rename');
    });

    await writeAtomicChunks(output, asyncChunks(['a', 'b', 'c']));

    expect(maxActive()).toBe(1);
    expect(events).toEqual([
      'write:1:a',
      'write:2:b',
      'write:3:c',
      'close',
      'rename',
    ]);
    expect(
      handle.write.mock.calls.map(([buffer, offset, length]) => [
        buffer.toString('utf8'),
        offset,
        length,
      ]),
    ).toEqual([
      ['a', 0, 1],
      ['b', 0, 1],
      ['c', 0, 1],
    ]);
    const target = openCall().target ?? '';
    expect(vi.mocked(fs.rename)).toHaveBeenCalledWith(target, output);
    expect(cleanupCalls()).toEqual([]);
  });

  it('rethrows sync iterator errors untouched and suppresses close and cleanup errors', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'sync-failure.html');
    await writeFile(output, 'previous report', 'utf8');
    const events: string[] = [];
    const boom = new Error('producer boom');
    const { handle } = fakeHandle(events, { closeError: failure() });
    vi.mocked(fs.open).mockResolvedValueOnce(asHandle(handle));
    mockCleanup(events, failure());
    const iterable = (function* () {
      yield 'first';
      throw boom;
    })();

    await expect(writeAtomicChunks(output, iterable)).rejects.toBe(boom);

    expect(handle.write).toHaveBeenCalledTimes(1);
    expect(handle.close).toHaveBeenCalled();
    expect(vi.mocked(fs.rename)).not.toHaveBeenCalled();
    expect(events.indexOf('close')).toBeGreaterThan(-1);
    expect(events.indexOf('close')).toBeLessThan(events.indexOf('cleanup'));
    expect(await readFile(output, 'utf8')).toBe('previous report');
  });

  it('rethrows async iterator errors untouched and cleans up after close', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'async-failure.html');
    const events: string[] = [];
    const boom = new Error('async producer boom');
    const { handle } = fakeHandle(events);
    vi.mocked(fs.open).mockResolvedValueOnce(asHandle(handle));
    mockCleanup(events);
    async function* failing(): AsyncGenerator<string> {
      yield 'first';
      throw boom;
    }

    await expect(writeAtomicChunks(output, failing())).rejects.toBe(boom);

    expect(handle.write).toHaveBeenCalledTimes(1);
    expect(events).toContain('close');
    expect(events).toContain('cleanup');
    expect(events.indexOf('close')).toBeLessThan(events.indexOf('cleanup'));
    expect(vi.mocked(fs.rename)).not.toHaveBeenCalled();
    expect(cleanupCalls()).toHaveLength(1);
  });

  it('wraps mkdir errors with the one-lined path, optional code and cause without opening', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'bad\nname.html');
    const original = fsError('EACCES');
    vi.mocked(fs.mkdir).mockRejectedValueOnce(original);

    const error = await writeAtomicChunks(output, ['x']).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe(
      `Cannot write report to ${oneLine(output)} (EACCES)`,
    );
    expect((error as Error).cause).toBe(original);
    expect(vi.mocked(fs.open)).not.toHaveBeenCalled();
    expect(vi.mocked(fs.rename)).not.toHaveBeenCalled();
    expect(cleanupCalls()).toEqual([]);
  });

  it('wraps open errors and does not remove a temp file that was never opened', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'open-failure.html');
    const original = fsError('EEXIST');
    vi.mocked(fs.open).mockRejectedValueOnce(original);

    const error = await writeAtomicChunks(output, ['x']).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe(
      `Cannot write report to ${output} (EEXIST)`,
    );
    expect((error as Error).cause).toBe(original);
    expect(vi.mocked(fs.rename)).not.toHaveBeenCalled();
    expect(cleanupCalls()).toEqual([]);
  });

  it('wraps write errors, stops writing, closes before cleanup and keeps the previous report', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'write-failure.html');
    await writeFile(output, 'previous report', 'utf8');
    const events: string[] = [];
    const original = fsError('ENOSPC', 'disk full');
    const { handle } = fakeHandle(events, {
      failWriteAt: 2,
      writeError: original,
    });
    vi.mocked(fs.open).mockResolvedValueOnce(asHandle(handle));
    mockCleanup(events, failure());

    const error = await writeAtomicChunks(output, [
      'one',
      'two',
      'three',
    ]).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe(
      `Cannot write report to ${output} (ENOSPC)`,
    );
    expect((error as Error).cause).toBe(original);
    expect(handle.write).toHaveBeenCalledTimes(2);
    expect(events.indexOf('close')).toBeGreaterThan(-1);
    expect(events.indexOf('close')).toBeLessThan(events.indexOf('cleanup'));
    expect(vi.mocked(fs.rename)).not.toHaveBeenCalled();
    expect(cleanupCalls()).toHaveLength(1);
    expect(await readFile(output, 'utf8')).toBe('previous report');
  });

  it('wraps close errors, still removes the temp file and does not rename', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'close-failure.html');
    const events: string[] = [];
    const original = fsError('EIO', 'close failed');
    const { handle } = fakeHandle(events, { closeError: original });
    vi.mocked(fs.open).mockResolvedValueOnce(asHandle(handle));
    mockCleanup(events, failure());

    const error = await writeAtomicChunks(output, ['one']).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe(
      `Cannot write report to ${output} (EIO)`,
    );
    expect((error as Error).cause).toBe(original);
    expect(handle.write).toHaveBeenCalledTimes(1);
    expect(events).toContain('cleanup');
    expect(events.indexOf('close')).toBeLessThan(events.lastIndexOf('cleanup'));
    expect(vi.mocked(fs.rename)).not.toHaveBeenCalled();
    expect(cleanupCalls()).toHaveLength(1);
  });

  it('wraps rename errors, keeps the previous report intact and cleans up temp', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'rename-failure.html');
    await writeFile(output, 'previous report', 'utf8');
    const events: string[] = [];
    const original = fsError('EPERM', 'rename denied');
    const { handle } = fakeHandle(events);
    vi.mocked(fs.open).mockResolvedValueOnce(asHandle(handle));
    vi.mocked(fs.rename).mockRejectedValueOnce(original);
    mockCleanup(events);

    const error = await writeAtomicChunks(output, ['one']).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe(
      `Cannot write report to ${output} (EPERM)`,
    );
    expect((error as Error).cause).toBe(original);
    expect(events).toEqual(['write:1:one', 'close', 'cleanup']);
    expect(vi.mocked(fs.rename)).toHaveBeenCalledTimes(1);
    expect(cleanupCalls()).toHaveLength(1);
    expect(await readFile(output, 'utf8')).toBe('previous report');
  });

  it('wraps rename failures without a code using the existing message format', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'rename-nocode.html');
    const events: string[] = [];
    const original = new Error('rename failed');
    const { handle } = fakeHandle(events);
    vi.mocked(fs.open).mockResolvedValueOnce(asHandle(handle));
    vi.mocked(fs.rename).mockRejectedValueOnce(original);
    mockCleanup(events);

    const error = await writeAtomicChunks(output, ['one']).catch(
      (caught: unknown) => caught,
    );

    expect((error as Error).message).toBe(`Cannot write report to ${output}`);
    expect((error as Error).cause).toBe(original);
  });

  it('removes the real temp file and keeps the directory target when rename fails on disk', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'outdir');
    await realFs.mkdir(output);

    await expect(writeAtomicChunks(output, ['data'])).rejects.toThrow(
      new RegExp(
        `^Cannot write report to ${output.replaceAll('\\', '\\\\')} \\([A-Z]+\\)$`,
      ),
    );

    expect((await stat(output)).isDirectory()).toBe(true);
    expect(await readdir(output)).toEqual([]);
    expect(await readdir(dir)).toEqual(['outdir']);
  });

  it('preserves the primary error when close and cleanup fail together', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'primary-failure.html');
    const events: string[] = [];
    const original = fsError('ENOSPC', 'write failed');
    const { handle } = fakeHandle(events, {
      failWriteAt: 1,
      writeError: original,
      closeError: failure(),
    });
    vi.mocked(fs.open).mockResolvedValueOnce(asHandle(handle));
    mockCleanup(events, failure());

    const error = await writeAtomicChunks(output, ['one']).catch(
      (caught: unknown) => caught,
    );

    expect((error as Error).message).toBe(
      `Cannot write report to ${output} (ENOSPC)`,
    );
    expect((error as Error).cause).toBe(original);
    expect(events).toContain('close');
    expect(events).toContain('cleanup');
  });

  it('loops over short writes until every byte of a chunk is written', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'short-write.html');
    const events: string[] = [];
    const { handle } = fakeHandle(events, { writePlan: [2, 2] });
    vi.mocked(fs.open).mockResolvedValueOnce(asHandle(handle));
    vi.mocked(fs.rename).mockImplementationOnce(async () => {
      events.push('rename');
    });

    await writeAtomicChunks(output, ['abcdef']);

    expect(events).toEqual([
      'write:1:abcdef',
      'write:2:cdef',
      'write:3:ef',
      'close',
      'rename',
    ]);
    expect(
      handle.write.mock.calls.map(([buffer, offset, length]) => [
        buffer.toString('utf8'),
        offset,
        length,
      ]),
    ).toEqual([
      ['abcdef', 0, 6],
      ['abcdef', 2, 4],
      ['abcdef', 4, 2],
    ]);
  });

  it('wraps a zero-progress short write and cleans up without renaming', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'zero-progress.html');
    await writeFile(output, 'previous report', 'utf8');
    const events: string[] = [];
    const { handle } = fakeHandle(events, { writePlan: [2, 0] });
    vi.mocked(fs.open).mockResolvedValueOnce(asHandle(handle));
    mockCleanup(events);

    const error = await writeAtomicChunks(output, ['abcdef']).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe(`Cannot write report to ${output}`);
    expect(handle.write).toHaveBeenCalledTimes(2);
    expect(events).toEqual([
      'write:1:abcdef',
      'write:2:cdef',
      'close',
      'cleanup',
    ]);
    expect(vi.mocked(fs.rename)).not.toHaveBeenCalled();
    expect(cleanupCalls()).toHaveLength(1);
    expect(await readFile(output, 'utf8')).toBe('previous report');
  });

  it('rethrows thrown or rejected undefined untouched and still cleans up', async () => {
    const dir = await tempDir();
    const cases: Array<
      [string, () => Iterable<string> | AsyncIterable<string>]
    > = [
      [
        'sync',
        () =>
          (function* () {
            yield 'first';
            const thrown: unknown = undefined;
            // oxlint-disable-next-line only-throw-error -- the writer must rethrow undefined untouched
            throw thrown;
          })(),
      ],
      [
        'async',
        () =>
          (async function* () {
            yield 'first';
            await Promise.resolve();
            const thrown: unknown = undefined;
            // oxlint-disable-next-line only-throw-error -- the writer must rethrow undefined untouched
            throw thrown;
          })(),
      ],
    ];
    for (const [name, makeChunks] of cases) {
      const output = path.join(dir, `${name}-undefined.html`);
      await writeFile(output, 'previous report', 'utf8');
      const events: string[] = [];
      const { handle } = fakeHandle(events);
      vi.mocked(fs.open).mockResolvedValueOnce(asHandle(handle));
      mockCleanup(events);
      let resolved = false;
      let caught: unknown = Symbol('unset');
      try {
        await writeAtomicChunks(output, makeChunks());
        resolved = true;
      } catch (error) {
        caught = error;
      }

      expect(resolved, name).toBe(false);
      expect(caught, name).toBeUndefined();
      expect(handle.write, name).toHaveBeenCalledTimes(1);
      expect(events, name).toEqual(['write:1:first', 'close', 'cleanup']);
      expect(vi.mocked(fs.rename), name).not.toHaveBeenCalled();
      expect(await readFile(output, 'utf8'), name).toBe('previous report');
    }
    expect(cleanupCalls()).toHaveLength(2);
  });

  it('removes the real temp file after a failed rename', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'pattern.html');
    vi.mocked(fs.rename).mockRejectedValueOnce(fsError('EPERM'));

    await expect(writeAtomicChunks(output, ['one'])).rejects.toThrow(
      /^Cannot write report to .* \(EPERM\)$/,
    );

    const target = openCall().target ?? '';
    expect(path.dirname(target)).toBe(dir);
    expect(path.basename(target)).toMatch(
      /^\.pattern\.html\.[0-9a-f-]{36}\.tmp$/,
    );
    expect(cleanupCalls()).toEqual([{ name: 'rm', target }]);
    expect(await readdir(dir)).toEqual([]);
  });
});
