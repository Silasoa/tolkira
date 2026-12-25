import { readdirSync, readFileSync, realpathSync } from 'node:fs';
import {
  mkdir,
  mkdtemp,
  realpath,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isContained,
  isInside,
  realPathOf,
  samePath,
} from '../../src/path-identity.js';
import { tryFileSymlink } from '../helpers/fs-probes.js';

vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>();
  const actualRealpath = actual.realpathSync as (
    ...args: readonly unknown[]
  ) => string;
  const actualNative = actual.realpathSync.native as (
    ...args: readonly unknown[]
  ) => string;
  const realpathSyncMock = vi.fn<(...args: readonly unknown[]) => string>(
    (...args) => actualRealpath(...args),
  );
  (realpathSyncMock as unknown as { native: unknown }).native = vi.fn<
    (...args: readonly unknown[]) => string
  >((...args) => actualNative(...args));
  return {
    ...actual,
    realpathSync: realpathSyncMock as unknown as typeof actual.realpathSync,
  };
});

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return {
    ...actual,
    realpath: vi.fn<typeof actual.realpath>(actual.realpath),
    stat: vi.fn<typeof actual.stat>(actual.stat),
  };
});

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const srcDir = path.join(repoRoot, 'src');
const sep = path.sep;
const folds = process.platform === 'win32' || process.platform === 'darwin';

function source(relativePath: string): string {
  return readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

function declaringFiles(name: string): string[] {
  const declaration = new RegExp(`\\b(?:async\\s+)?function\\s+${name}\\s*\\(`);
  const files: string[] = [];
  for (const entry of readdirSync(srcDir, {
    recursive: true,
    encoding: 'utf8',
  })) {
    if (!entry.endsWith('.ts')) continue;
    if (declaration.test(readFileSync(path.join(srcDir, entry), 'utf8'))) {
      files.push(entry.split(path.sep).join('/'));
    }
  }
  return files.sort();
}

function importedNames(relativePath: string, specifier: string): string[] {
  const names: string[] = [];
  const imports = /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/g;
  for (const match of source(relativePath).matchAll(imports)) {
    if (match[2] !== specifier) continue;
    for (const entry of (match[1] ?? '').split(',')) {
      const name = entry
        .trim()
        .replace(/^type\s+/, '')
        .split(/\s+as\s+/)[0];
      if (name !== undefined && name.length > 0) names.push(name);
    }
  }
  return names;
}

describe('path identity structure', () => {
  it('declares the four functions only in src/path-identity.ts', () => {
    for (const name of ['samePath', 'isInside', 'isContained', 'realPathOf']) {
      expect(declaringFiles(name), `${name} is declared`).toEqual([
        'path-identity.ts',
      ]);
    }
  });

  it('moves the samePath helpers out of output.ts', () => {
    expect(importedNames('src/output.ts', './path-identity.js')).toContain(
      'samePath',
    );
    const output = source('src/output.ts');
    for (const name of [
      'foldCase',
      'existingRealPath',
      'canonicalPath',
      'samePath',
    ]) {
      expect(output, `output.ts declares ${name}`).not.toMatch(
        new RegExp(`\\bfunction\\s+${name}\\s*\\(`),
      );
    }
    expect(output, 'output.ts re-exports samePath').not.toMatch(
      /\bexport\s+(?:type\s+)?\{[^}]*\bsamePath\b[^}]*\}/,
    );
  });

  it('moves the containment walk out of cli/paths.ts', () => {
    const names = importedNames('src/cli/paths.ts', '../path-identity.js');
    expect(names).toContain('samePath');
    expect(names).toContain('isInside');
    expect(source('src/cli/paths.ts')).not.toMatch(
      /\bfunction\s+isInside\s*\(/,
    );
  });

  it('imports samePath into the CLI plan', () => {
    expect(importedNames('src/cli/plan.ts', '../path-identity.js')).toContain(
      'samePath',
    );
  });

  it('imports samePath into the compat shim', () => {
    expect(
      importedNames(
        'src/compat/cucumber-html-reporter.ts',
        '../path-identity.js',
      ),
    ).toContain('samePath');
  });

  it('moves the real-path resolver out of input/load.ts', () => {
    expect(importedNames('src/input/load.ts', '../path-identity.js')).toContain(
      'realPathOf',
    );
    expect(source('src/input/load.ts')).not.toMatch(
      /\bfunction\s+canonicalPath\s*\(/,
    );
  });

  it('moves the attachment predicate out of input/playwright.ts', () => {
    expect(
      importedNames(
        'src/input/playwright/attachments.ts',
        '../../path-identity.js',
      ),
    ).toContain('isContained');
    expect(source('src/input/playwright/attachments.ts')).not.toMatch(
      /\bfunction\s+isInside\s*\(/,
    );
  });
});

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});

interface Fixture {
  root: string;
  real: string;
  realSub: string;
  nested: string;
  x: string;
  rootX: string;
  alias: string;
  filelink: string;
  dangling: string;
  fileLinks: boolean;
}

async function makeFixture(): Promise<Fixture> {
  // Canonical root: Windows `mkdtemp` may return an 8.3 short name while
  // `realpath` returns the long form, and the isContained alias row mixes both.
  const created = await mkdtemp(path.join(tmpdir(), 'tolkira-path-identity-'));
  roots.push(created);
  const root = await realpath(created);
  const real = path.join(root, 'real');
  const realSub = path.join(real, 'sub');
  const nested = path.join(root, 'nested');
  const x = path.join(real, 'x.txt');
  const rootX = path.join(root, 'x.txt');
  const alias = path.join(root, 'alias');
  const filelink = path.join(root, 'filelink');
  const dangling = path.join(root, 'dangling');
  const outside = path.join(root, 'outside');
  const outlink = path.join(real, 'outlink');

  await mkdir(realSub, { recursive: true });
  await mkdir(nested);
  await mkdir(outside);
  await writeFile(x, 'real\n', 'utf8');
  await writeFile(rootX, 'root\n', 'utf8');
  await writeFile(path.join(realSub, 'leaf.txt'), 'leaf\n', 'utf8');
  await symlink(
    realSub,
    alias,
    process.platform === 'win32' ? 'junction' : 'dir',
  );
  await symlink(
    outside,
    outlink,
    process.platform === 'win32' ? 'junction' : 'dir',
  );

  // The alias row must run even when the host refuses file symlinks (win32).
  const fileLinks =
    (await tryFileSymlink(x, filelink)) &&
    (await tryFileSymlink(path.join(root, 'missing.txt'), dangling));

  return {
    root,
    real,
    realSub,
    nested,
    x,
    rootX,
    alias,
    filelink,
    dangling,
    fileLinks,
  };
}

interface Row {
  name: string;
  /** Rows that need filelink or dangling skip visibly when links are refused. */
  fileLinks?: boolean;
  check: (
    fixture: Fixture,
  ) => Promise<readonly [actual: unknown, expected: unknown]>;
}

function rowTests(rows: readonly Row[]): void {
  for (const row of rows) {
    it(`path identity: ${row.name}`, async (context) => {
      const fixture = await makeFixture();
      if (row.fileLinks === true && !fixture.fileLinks) {
        context.skip('file symlinks are not available on this host');
        return;
      }
      const [actual, expected] = await row.check(fixture);
      expect(actual, row.name).toBe(expected);
    });
  }
}

describe('samePath', () => {
  rowTests([
    {
      name: 'identical existing file',
      check: async (f) => [samePath(f.x, f.x), true] as const,
    },
    {
      name: 'dot-dot spelling of the same file',
      check: async (f) =>
        [samePath(`${f.nested}${sep}..${sep}x.txt`, f.rootX), true] as const,
    },
    {
      name: 'trailing separator',
      check: async (f) => [samePath(f.x + sep, f.x), true] as const,
    },
    {
      name: 'sibling prefix is a different path',
      check: async (f) =>
        [samePath(f.real, path.join(f.root, 'real2')), false] as const,
    },
    {
      name: 'sibling directory is a different path',
      check: async (f) =>
        [samePath(f.real, path.join(f.nested, 'x.txt')), false] as const,
    },
    {
      name: 'equal directories',
      check: async (f) => [samePath(f.real, f.real), true] as const,
    },
    {
      name: 'symlinked file equals its target',
      fileLinks: true,
      check: async (f) => [samePath(f.filelink, f.x), true] as const,
    },
    {
      name: 'directory alias equals its target',
      check: async (f) => [samePath(f.alias, f.realSub), true] as const,
    },
    {
      name: 'missing tail under a directory alias',
      check: async (f) =>
        [
          samePath(
            path.join(f.alias, 'missing.txt'),
            path.join(f.realSub, 'missing.txt'),
          ),
          true,
        ] as const,
    },
    {
      name: 'dangling link does not equal a missing file',
      fileLinks: true,
      check: async (f) =>
        [
          samePath(f.dangling, path.join(f.root, 'missing.txt')),
          false,
        ] as const,
    },
    {
      name: 'case variant folds on case-insensitive platforms',
      check: async (f) =>
        [samePath(path.join(f.real, 'X.TXT'), f.x), folds] as const,
    },
    {
      name: 'alias plus dot-dot is the root spelling on Windows',
      check: async (f) =>
        [
          samePath(`${f.alias}${sep}..${sep}x.txt`, f.rootX),
          process.platform === 'win32',
        ] as const,
    },
    {
      name: 'alias plus dot-dot is the real spelling on POSIX',
      check: async (f) =>
        [
          samePath(`${f.alias}${sep}..${sep}x.txt`, f.x),
          process.platform !== 'win32',
        ] as const,
    },
  ]);
});

describe('isInside', () => {
  rowTests([
    {
      name: 'file inside a directory',
      check: async (f) => [isInside(f.real, f.x), true] as const,
    },
    {
      name: 'dot-dot spelling inside the root',
      check: async (f) =>
        [isInside(f.root, `${f.nested}${sep}..${sep}x.txt`), true] as const,
    },
    {
      name: 'trailing separator',
      check: async (f) => [isInside(f.real, f.x + sep), true] as const,
    },
    {
      name: 'sibling prefix is outside',
      check: async (f) =>
        [isInside(f.real, path.join(f.root, 'real2', 'x.txt')), false] as const,
    },
    {
      name: 'sibling directory is outside',
      check: async (f) =>
        [isInside(f.real, path.join(f.nested, 'x.txt')), false] as const,
    },
    {
      name: 'equal directories',
      check: async (f) => [isInside(f.real, f.real), true] as const,
    },
    {
      name: 'symlinked file is inside the root',
      fileLinks: true,
      check: async (f) => [isInside(f.root, f.filelink), true] as const,
    },
    {
      name: 'symlinked file is not inside the real directory',
      fileLinks: true,
      check: async (f) => [isInside(f.real, f.filelink), false] as const,
    },
    {
      name: 'alias leaf is inside the alias target',
      check: async (f) =>
        [isInside(f.realSub, path.join(f.alias, 'leaf.txt')), true] as const,
    },
    {
      name: 'alias leaf is inside the real parent',
      check: async (f) =>
        [isInside(f.real, path.join(f.alias, 'leaf.txt')), true] as const,
    },
    {
      name: 'out-link leaf is outside the real directory',
      check: async (f) =>
        [
          isInside(f.real, path.join(f.real, 'outlink', 'leaf.txt')),
          false,
        ] as const,
    },
    {
      name: 'missing tail under the alias is inside the alias target',
      check: async (f) =>
        [isInside(f.realSub, path.join(f.alias, 'missing.txt')), true] as const,
    },
    {
      name: 'dangling link is inside the root',
      fileLinks: true,
      check: async (f) => [isInside(f.root, f.dangling), true] as const,
    },
    {
      name: 'case variant is inside the real directory on every platform',
      check: async (f) =>
        [isInside(f.real, path.join(f.real, 'X.TXT')), true] as const,
    },
    {
      name: 'case variant real parent folds on case-insensitive platforms',
      check: async (f) =>
        [
          isInside(path.join(f.root, 'REAL'), path.join(f.real, 'X.TXT')),
          folds,
        ] as const,
    },
    {
      name: 'alias plus dot-dot is inside the root',
      check: async (f) =>
        [isInside(f.root, `${f.alias}${sep}..${sep}x.txt`), true] as const,
    },
    {
      name: 'alias plus dot-dot is inside the real directory on POSIX',
      check: async (f) =>
        [
          isInside(f.real, `${f.alias}${sep}..${sep}x.txt`),
          process.platform !== 'win32',
        ] as const,
    },
    {
      name: 'dot-dot escape is outside',
      check: async (f) =>
        [
          isInside(f.real, `${f.real}${sep}sub${sep}..${sep}..${sep}outside`),
          false,
        ] as const,
    },
  ]);
});

describe('isContained', () => {
  rowTests([
    {
      name: 'file inside',
      check: async (f) => [isContained(f.real, f.x), true] as const,
    },
    {
      name: 'dot-dot spelling inside the root',
      check: async (f) =>
        [isContained(f.root, `${f.nested}${sep}..${sep}x.txt`), true] as const,
    },
    {
      name: 'trailing separator',
      check: async (f) => [isContained(f.real, f.x + sep), true] as const,
    },
    {
      name: 'sibling prefix is outside',
      check: async (f) =>
        [
          isContained(f.real, path.join(f.root, 'real2', 'x.txt')),
          false,
        ] as const,
    },
    {
      name: 'sibling directory is outside',
      check: async (f) =>
        [isContained(f.real, path.join(f.nested, 'x.txt')), false] as const,
    },
    {
      name: 'equal directories',
      check: async (f) => [isContained(f.real, f.real), true] as const,
    },
    {
      name: 'parent of the root is outside',
      check: async (f) => [isContained(f.real, f.root), false] as const,
    },
    {
      name: 'realpath of the alias leaf is inside the alias target',
      check: async (f) =>
        [
          isContained(
            f.realSub,
            await realpath(path.join(f.alias, 'leaf.txt')),
          ),
          true,
        ] as const,
    },
    {
      name: 'case variant is inside on every platform',
      check: async (f) =>
        [isContained(f.real, path.join(f.real, 'X.TXT')), true] as const,
    },
    {
      name: 'case variant real parent only matches on win32',
      check: async (f) =>
        [
          isContained(path.join(f.root, 'REAL'), path.join(f.real, 'X.TXT')),
          process.platform === 'win32',
        ] as const,
    },
    {
      name: 'alias plus dot-dot is inside the root',
      check: async (f) =>
        [isContained(f.root, `${f.alias}${sep}..${sep}x.txt`), true] as const,
    },
    {
      name: 'dot-dot escape is outside',
      check: async (f) =>
        [
          isContained(
            f.real,
            `${f.real}${sep}sub${sep}..${sep}..${sep}outside`,
          ),
          false,
        ] as const,
    },
  ]);

  it('performs zero filesystem calls and keeps realpathSync.native wired', async () => {
    const fixture = await makeFixture();
    vi.mocked(realpathSync).mockClear();
    vi.mocked(realpathSync.native).mockClear();
    vi.mocked(realpath).mockClear();
    vi.mocked(stat).mockClear();

    expect(isContained(fixture.real, fixture.x)).toBe(true);
    expect(isContained(fixture.real, fixture.root)).toBe(false);
    expect(
      isContained(fixture.real, path.join(fixture.root, 'real2', 'x.txt')),
    ).toBe(false);

    expect(realpathSync).not.toHaveBeenCalled();
    expect(realpathSync.native).not.toHaveBeenCalled();
    expect(realpath).not.toHaveBeenCalled();
    expect(stat).not.toHaveBeenCalled();

    vi.mocked(realpathSync.native).mockClear();
    expect(samePath(fixture.x, fixture.x)).toBe(true);
    expect(realpathSync.native).toHaveBeenCalled();
  });
});

describe('realPathOf', () => {
  rowTests([
    {
      name: 'existing file',
      check: async (f) => [await realPathOf(f.x), await realpath(f.x)] as const,
    },
    {
      name: 'existing directory',
      check: async (f) =>
        [await realPathOf(f.real), await realpath(f.real)] as const,
    },
    {
      name: 'dot-dot spelling of the root file',
      check: async (f) =>
        [
          await realPathOf(`${f.nested}${sep}..${sep}x.txt`),
          await realpath(f.rootX),
        ] as const,
    },
    {
      name: 'directory alias',
      check: async (f) =>
        [await realPathOf(f.alias), await realpath(f.realSub)] as const,
    },
    {
      name: 'alias leaf',
      check: async (f) =>
        [
          await realPathOf(path.join(f.alias, 'leaf.txt')),
          await realpath(path.join(f.realSub, 'leaf.txt')),
        ] as const,
    },
    {
      name: 'file symlink',
      fileLinks: true,
      check: async (f) =>
        [await realPathOf(f.filelink), await realpath(f.x)] as const,
    },
    {
      name: 'missing tail under the alias',
      check: async (f) => {
        const missing = path.join(f.alias, 'missing.txt');
        return [await realPathOf(missing), path.resolve(missing)] as const;
      },
    },
    {
      name: 'missing relative path resolves against the cwd',
      check: async () => {
        const relative = path.join('missing-path-identity', 'missing.txt');
        return [await realPathOf(relative), path.resolve(relative)] as const;
      },
    },
    {
      name: 'dangling link',
      fileLinks: true,
      check: async (f) =>
        [await realPathOf(f.dangling), path.resolve(f.dangling)] as const,
    },
    {
      name: 'case variant',
      check: async (f) => {
        const upper = path.join(f.real, 'X.TXT');
        return [
          await realPathOf(upper),
          process.platform === 'linux'
            ? path.resolve(upper)
            : await realpath(f.x),
        ] as const;
      },
    },
    {
      name: 'alias plus dot-dot',
      check: async (f) => {
        const spelled = `${f.alias}${sep}..${sep}x.txt`;
        return [
          await realPathOf(spelled),
          process.platform === 'win32'
            ? await realpath(f.rootX)
            : await realpath(f.x),
        ] as const;
      },
    },
  ]);
});

describe.skipIf(process.platform !== 'win32')('win32 path rules', () => {
  rowTests([
    {
      name: 'samePath: UNC spellings',
      check: async () =>
        [
          samePath('\\\\server\\share\\H.json', '//server/share/h.json'),
          true,
        ] as const,
    },
    {
      name: 'samePath: different drive',
      check: async () => [samePath('C:\\a\\x', 'D:\\a\\x'), false] as const,
    },
    {
      name: 'isInside: UNC parent',
      check: async () =>
        [
          isInside('\\\\server\\share', '\\\\server\\share\\H.json'),
          true,
        ] as const,
    },
    {
      name: 'isInside: different drive',
      check: async () => [isInside('C:\\a', 'D:\\a\\x'), false] as const,
    },
    {
      name: 'isContained: UNC parent',
      check: async () =>
        [
          isContained('\\\\server\\share', '\\\\server\\share\\H.json'),
          true,
        ] as const,
    },
    {
      name: 'isContained: different drive',
      check: async () => [isContained('C:\\a', 'D:\\a\\x'), false] as const,
    },
  ]);
});
