import { existsSync, readFileSync } from 'node:fs';
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CucumberHtmlStream,
  generateReport,
  renderReport,
  summarizeReport,
  type RenderReportOptions,
} from '../../src/index.js';
import { oneLine } from '../../src/text.js';
import { SKIP_REASON, writeAttachmentReport } from '../helpers/attachments.js';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-attachment-roots-'): Promise<string> {
  const created = await mkdtemp(path.join(tmpdir(), prefix));
  tempDirs.push(created);
  return realpath(created);
}

function source(relativePath: string): string {
  return readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

type NormalizeRoots = (value: unknown) => Promise<string[] | undefined>;

async function normalizeAttachmentRoots(
  value: unknown,
): Promise<string[] | undefined> {
  const module = await import('../../src/path-identity.js');
  const fn = (module as Record<string, unknown>).normalizeAttachmentRoots;
  expect(
    fn,
    'src/path-identity.ts exports normalizeAttachmentRoots',
  ).toBeTypeOf('function');
  return (fn as NormalizeRoots)(value);
}

async function rejection(value: unknown): Promise<Error> {
  try {
    await normalizeAttachmentRoots(value);
  } catch (error) {
    expect(error).toBeInstanceOf(Error);
    return error as Error;
  }
  throw new Error(
    `expected normalizeAttachmentRoots(${JSON.stringify(value)}) to reject`,
  );
}

async function failed(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(Error);
    return error as Error;
  }
  throw new Error('expected the promise to reject');
}

async function makeDirLink(target: string, link: string): Promise<boolean> {
  try {
    await symlink(
      target,
      link,
      process.platform === 'win32' ? 'junction' : 'dir',
    );
    return true;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'EPERM' || code === 'EACCES') return false;
    throw error;
  }
}

describe('shared attachment-root validation and normalisation', () => {
  it('keeps absent and explicitly empty roots distinct', async () => {
    expect(await normalizeAttachmentRoots(undefined)).toBeUndefined();
    expect(await normalizeAttachmentRoots([])).toEqual([]);
  });

  it('resolves absolute roots through realpath, deduplicates and keeps first-seen order', async () => {
    const first = await tempDir();
    const second = await tempDir();

    expect(
      await normalizeAttachmentRoots([second, first, second, first]),
    ).toEqual([second, first]);
  });

  it('resolves a relative root from process.cwd()', async (context) => {
    const dir = await tempDir();
    const relative = path.relative(process.cwd(), dir);
    if (path.isAbsolute(relative)) {
      context.skip('the temporary directory is on another drive');
      return;
    }

    expect(await normalizeAttachmentRoots([relative])).toEqual([dir]);
  });

  it('resolves a symlinked directory root to its real target and deduplicates it', async (context) => {
    const root = await tempDir();
    const real = path.join(root, 'real');
    const link = path.join(root, 'link');
    await mkdir(real);
    if (!(await makeDirLink(real, link))) {
      context.skip('directory symlinks are not available on this host');
      return;
    }

    expect(await normalizeAttachmentRoots([link])).toEqual([real]);
    expect(await normalizeAttachmentRoots([link, real])).toEqual([real]);
  });

  it('deduplicates roots by exact resolved path', async () => {
    const root = await tempDir();
    const upper = path.join(root, 'Assets');
    const lower = path.join(root, 'assets');
    await mkdir(upper);
    let lowerReal: string;
    try {
      lowerReal = await realpath(lower);
    } catch {
      await mkdir(lower);
      lowerReal = await realpath(lower);
    }
    const upperReal = await realpath(upper);
    const expected =
      upperReal === lowerReal ? [upperReal] : [upperReal, lowerReal];

    expect(await normalizeAttachmentRoots([upper, lower])).toEqual(expected);
  });

  it.each([
    ['string', 'not-an-array'],
    ['number', 42],
    ['null', null],
    ['object', { root: '.' }],
    ['boolean', true],
  ])(
    'rejects a non-array attachmentRoots value (%s)',
    async (_label, value) => {
      const error = await rejection(value);
      expect(error.message).toMatch(/attachmentRoots/);
    },
  );

  it('rejects non-string and empty array entries naming attachmentRoots', async () => {
    for (const entry of [42, null, undefined, {}, [], '', '   ']) {
      const error = await rejection([entry]);
      expect(error.message, JSON.stringify(entry)).toMatch(/attachmentRoots/);
    }
  });

  it('rejects missing, file and unresolvable directory roots', async () => {
    const dir = await tempDir();
    const file = path.join(dir, 'file.txt');
    await writeFile(file, 'not a directory', 'utf8');

    for (const value of [
      path.join(dir, 'missing'),
      file,
      path.join(file, 'child'),
    ]) {
      const error = await rejection([value]);
      expect(error.message).toMatch(/attachmentRoots/);
      expect(error.message).toContain(oneLine(value));
    }
  });

  it('one-lines emitted invalid root values and names attachmentRoots', async () => {
    const dir = await tempDir();
    const bad = path.join(dir, 'line one\nline two\u001b[31m');
    const message = (await rejection([bad])).message;

    expect(message).toContain(oneLine(bad));
    expect(message).not.toContain('\n');
    expect(message).not.toContain('\u001b');
  });

  it('falls back to a type label for unprintable invalid root values', async () => {
    const nullPrototype = Object.create(null) as object;
    const throwing = {
      toString() {
        throw new Error('boom');
      },
      valueOf() {
        throw new Error('boom');
      },
    };

    for (const value of [nullPrototype, throwing]) {
      const error = await rejection([value]);
      expect(error.message).toMatch(/attachmentRoots/);
      expect(error.message).toContain('object');
    }
  });
});

interface ApiSetup {
  root: string;
  inputDir: string;
  allowed: string;
  input: string;
  insideContent: string;
}

async function setupApiRoots(): Promise<ApiSetup> {
  const root = await tempDir();
  const inputDir = path.join(root, 'input');
  const allowed = path.join(root, 'allowed');
  const outside = path.join(root, 'outside');
  await mkdir(inputDir);
  await mkdir(allowed);
  await mkdir(outside);
  const insideContent = 'allowed attachment content';
  const outsideContent = 'outside attachment secret';
  await writeFile(path.join(allowed, 'inside.txt'), insideContent, 'utf8');
  await writeFile(path.join(inputDir, 'outside.txt'), outsideContent, 'utf8');
  await writeFile(path.join(outside, 'other.txt'), outsideContent, 'utf8');
  const input = await writeAttachmentReport(inputDir, [
    {
      name: 'inside',
      contentType: 'text/plain',
      path: path.join(allowed, 'inside.txt'),
    },
    {
      name: 'outside',
      contentType: 'text/plain',
      path: path.join(outside, 'other.txt'),
    },
  ]);
  return { root, inputDir, allowed, input, insideContent };
}

describe('file API attachmentRoots', () => {
  it('applies explicit roots in generateReport and keeps the skipped notice', async () => {
    const setup = await setupApiRoots();

    const generated = await generateReport(setup.input, {
      title: 'Rooted report',
      attachmentRoots: [setup.allowed],
    });

    expect(generated.summary.schemaVersion).toBe(2);
    expect(generated.summary.attachments.total).toBe(1);
    expect(generated.summary.attachments.bytes).toBe(
      Buffer.byteLength(setup.insideContent),
    );
    expect(generated.summary.scenarios[0]?.attachments).toBe(1);
    expect(generated.skippedAttachments).toBe(1);
    expect(generated.html).toContain(setup.insideContent);
    expect(generated.html).not.toContain('outside attachment secret');
    expect(generated.html).toContain('1 path attachment was skipped.');
    expect(generated.html).toContain(
      `<code>outside</code> - ${SKIP_REASON.outside}`,
    );
    expect(generated.html).not.toContain(setup.allowed);
    expect(JSON.stringify(generated.summary)).not.toContain(setup.allowed);
  });

  it('applies explicit roots in renderReport', async () => {
    const setup = await setupApiRoots();

    const html = await renderReport(setup.input, {
      title: 'Rooted render',
      attachmentRoots: [setup.allowed],
    });

    expect(html).toContain(setup.insideContent);
    expect(html).not.toContain('outside attachment secret');
    expect(html).toContain('1 path attachment was skipped.');
    expect(html).toContain(`<code>outside</code> - ${SKIP_REASON.outside}`);
    expect(html).not.toContain(setup.allowed);
  });

  it('applies explicit roots in summarizeReport without changing the schema', async () => {
    const setup = await setupApiRoots();

    const summary = await summarizeReport(setup.input, {
      attachmentRoots: [setup.allowed],
    });

    expect(summary.schemaVersion).toBe(2);
    expect(Object.keys(summary)).toEqual([
      'schemaVersion',
      'status',
      'durationMs',
      'counts',
      'attachments',
      'scenarios',
    ]);
    expect(summary.attachments.total).toBe(1);
    expect(summary.attachments.bytes).toBe(
      Buffer.byteLength(setup.insideContent),
    );
    expect(JSON.stringify(summary)).not.toContain(setup.allowed);
    expect(JSON.stringify(summary)).not.toContain('skippedAttachments');
  });

  it('treats an empty attachmentRoots array as deny-all while keeping inline bodies', async () => {
    const dir = await tempDir();
    await writeFile(
      path.join(dir, 'local.txt'),
      'local path attachment must be denied',
      'utf8',
    );
    const input = await writeAttachmentReport(dir, [
      { name: 'local', contentType: 'text/plain', path: 'local.txt' },
      {
        name: 'inline',
        contentType: 'text/plain',
        body: Buffer.from('inline body stays embedded', 'utf8').toString(
          'base64',
        ),
      },
    ]);

    const generated = await generateReport(input, { attachmentRoots: [] });

    expect(generated.summary.attachments.total).toBe(1);
    expect(generated.summary.scenarios[0]?.attachments).toBe(1);
    expect(generated.skippedAttachments).toBe(1);
    expect(generated.html).toContain('inline body stays embedded');
    expect(generated.html).not.toContain(
      'local path attachment must be denied',
    );
    expect(generated.html).toContain(
      `<code>local</code> - ${SKIP_REASON.outside}`,
    );

    const summary = await summarizeReport(input, { attachmentRoots: [] });
    expect(summary.attachments.total).toBe(1);
    expect(summary.attachments.bytes).toBe(
      Buffer.byteLength('inline body stays embedded'),
    );
  });

  it('validates attachmentRoots before reading input content in every file API', async () => {
    const dir = await tempDir();
    const broken = path.join(dir, 'broken.json');
    await writeFile(broken, '{"config":', 'utf8');
    const missing = path.join(dir, 'missing-root');

    for (const [name, call] of [
      [
        'generateReport',
        (options: { attachmentRoots: string[] }) =>
          generateReport(broken, options),
      ],
      [
        'renderReport',
        (options: { attachmentRoots: string[] }) =>
          renderReport(broken, options),
      ],
      [
        'summarizeReport',
        (options: { attachmentRoots: string[] }) =>
          summarizeReport(broken, options),
      ],
    ] as const) {
      const error = await failed(call({ attachmentRoots: [missing] }));
      expect(error.message, name).toMatch(/attachmentRoots/);
      expect(error.message, name).not.toMatch(/Invalid JSON|ENOENT/);
    }
  });

  it('rejects invalid attachmentRoots shapes before touching any input', async () => {
    const dir = await tempDir();
    const broken = path.join(dir, 'broken.json');
    await writeFile(broken, '{"config":', 'utf8');

    for (const value of ['not-an-array', [42], [''], [null]]) {
      const error = await failed(
        generateReport(broken, {
          attachmentRoots: value as unknown as string[],
        }),
      );
      expect(error.message, JSON.stringify(value)).toMatch(/attachmentRoots/);
    }
  });

  it('emits one-lined invalid attachmentRoots values in file API errors', async () => {
    const dir = await tempDir();
    const broken = path.join(dir, 'broken.json');
    await writeFile(broken, '{"config":', 'utf8');
    const bad = path.join(dir, 'line one\nline two\u001b[31m');

    for (const [name, call] of [
      [
        'generateReport',
        () => generateReport(broken, { attachmentRoots: [bad] }),
      ],
      ['renderReport', () => renderReport(broken, { attachmentRoots: [bad] })],
      [
        'summarizeReport',
        () => summarizeReport(broken, { attachmentRoots: [bad] }),
      ],
    ] as const) {
      const error = await failed(call());
      expect(error.message, name).toMatch(/attachmentRoots/);
      expect(error.message, name).toContain(oneLine(bad));
      expect(error.message, name).not.toContain('\n');
      expect(error.message, name).not.toContain('\u001b');
    }
  });
});

describe('public declarations and stream option type', () => {
  it('keeps root API inputs as string | string[] and adds no public export', async () => {
    const indexSource = source('src/index.ts');
    expect(
      indexSource.match(/inputs: string \| string\[\]/g) ?? [],
    ).toHaveLength(3);

    const runtimeExports = Object.keys(
      await import('../../src/index.js'),
    ).sort();
    expect(runtimeExports).toEqual([
      'CucumberHtmlStream',
      'HISTORY_LIMIT',
      'HISTORY_LIMIT_MAX',
      'HISTORY_MAX_BYTES',
      'HISTORY_MAX_ID',
      'HISTORY_MAX_TITLE',
      'HISTORY_SCHEMA_VERSION',
      'HISTORY_SCHEMA_VERSION_MAX',
      'SUMMARY_SCHEMA_VERSION',
      'appendHistory',
      'buildHistoryRun',
      'generateReport',
      'phase',
      'readHistory',
      'renderEmail',
      'renderPdf',
      'renderReport',
      'summarizeReport',
      'version',
      'writeHistory',
    ]);
  });

  it('declares attachmentRoots on the file options, not on the stream options', () => {
    const optionsSource = source('src/options.ts');
    const renderBlock =
      /export interface RenderReportOptions \{([\s\S]*?)\n\}/.exec(
        optionsSource,
      )?.[1] ?? '';
    const baselineBlock =
      /export interface BaselineRenderOptions extends RenderReportOptions \{([\s\S]*?)\n\}/.exec(
        optionsSource,
      )?.[1] ?? '';

    expect(renderBlock).not.toMatch(/attachmentRoots/);
    expect(baselineBlock).toMatch(/attachmentRoots\?: string\[\]/);
    expect(source('src/compat/options.ts')).toMatch(
      /attachmentRoots\?: string\[\]/,
    );
  });

  it('pins the built root declaration and required declaration fields', (context) => {
    const distIndex = path.join(repoRoot, 'dist', 'index.d.ts');
    if (!existsSync(distIndex)) {
      context.skip('dist is not built; run npm run build');
      return;
    }
    const indexDeclaration = readFileSync(distIndex, 'utf8');
    expect(
      indexDeclaration.match(/inputs: string \| string\[\]/g) ?? [],
    ).toHaveLength(3);
    expect(indexDeclaration).not.toContain('attachmentRoots');
    expect(
      readFileSync(path.join(repoRoot, 'dist', 'options.d.ts'), 'utf8'),
    ).toContain('attachmentRoots?: string[]');
    expect(
      readFileSync(
        path.join(repoRoot, 'dist', 'compat', 'options.d.ts'),
        'utf8',
      ),
    ).toContain('attachmentRoots?: string[]');
  });

  it('rejects a fresh stream literal with attachmentRoots and ignores a typed variable', async () => {
    // @ts-expect-error attachmentRoots is not a RenderReportOptions field.
    const literal = new CucumberHtmlStream({ attachmentRoots: [] });
    expect(literal).toBeInstanceOf(CucumberHtmlStream);

    const options: RenderReportOptions = { title: 'Stream roots' };
    const typedVariable = { ...options, attachmentRoots: ['/ignored'] };
    const stream = Readable.from([]).pipe(
      new CucumberHtmlStream(typedVariable),
    );
    let html = '';
    for await (const chunk of stream) html += chunk as string;

    expect(html).toContain('<title>Stream roots</title>');
    expect(html).not.toContain('/ignored');
  });
});

describe('default bytes and roots helper shape', () => {
  it('uses the default roots when attachmentRoots is absent', async () => {
    const dir = await tempDir();
    await writeFile(path.join(dir, 'note.txt'), 'default root content', 'utf8');
    const input = await writeAttachmentReport(dir, [
      { name: 'note', contentType: 'text/plain', path: 'note.txt' },
    ]);

    const generated = await generateReport(input);

    expect(generated.summary.attachments.total).toBe(1);
    expect(generated.html).toContain('default root content');
    expect(generated.skippedAttachments).toBe(0);
  });

  it('keeps report bytes equal when explicit roots cover the same attachments', async () => {
    const dir = await tempDir();
    await writeFile(path.join(dir, 'note.txt'), 'same attachment', 'utf8');
    const input = await writeAttachmentReport(dir, [
      { name: 'note', contentType: 'text/plain', path: 'note.txt' },
    ]);
    const inputDir = await realpath(dir);

    expect(await renderReport(input, { attachmentRoots: [inputDir] })).toBe(
      await renderReport(input),
    );
    await expect(readFile(input, 'utf8')).resolves.toContain('suites');
  });
});
