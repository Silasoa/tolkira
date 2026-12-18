import {
  chmod,
  mkdir,
  mkdtemp,
  open,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Envelope } from '@cucumber/messages';
import { afterEach, describe, expect, it } from 'vitest';
import { skippedAttachmentEntriesOf } from '../src/attempt-diagnostics.js';
import { generateReport } from '../src/index.js';
import { parsePlaywrightJson } from '../src/input/playwright.js';
import { renderHtml } from '../src/render/html.js';
import { buildReportModel } from '../src/report/model.js';
import {
  SKIP_REASON,
  attachmentReport,
  attachmentTexts,
} from './attachments.js';
import {
  SMALL_PNG,
  SMALL_PNG_BYTES,
  attemptResult,
  earlierAttemptsOf,
  earlierBlocks,
  retryReport,
  retrySpec,
} from './retry-reports.js';

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-pw-roots-'): Promise<string> {
  const created = await mkdtemp(path.join(tmpdir(), prefix));
  tempDirs.push(created);
  return realpath(created);
}

async function parseWithRoots(
  report: unknown,
  source: string,
  allowedRoots: string[],
) {
  return parsePlaywrightJson(report, source, { allowedRoots });
}

function finalStarted(envelopes: Envelope[]): object {
  const started = envelopes.flatMap((envelope) =>
    envelope.testCaseStarted ? [envelope.testCaseStarted] : [],
  );
  const value = started.at(-1);
  if (!value) throw new Error('missing testCaseStarted envelope');
  return value;
}

function skippedEntries(envelopes: Envelope[]) {
  return skippedAttachmentEntriesOf(finalStarted(envelopes));
}

async function sparseFile(file: string, bytes: number): Promise<void> {
  const handle = await open(file, 'w');
  await handle.truncate(bytes);
  await handle.close();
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

async function makeFileLink(target: string, link: string): Promise<boolean> {
  try {
    await symlink(target, link, 'file');
    return true;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'EPERM' || code === 'EACCES') return false;
    throw error;
  }
}

async function writeJson(file: string, value: unknown): Promise<string> {
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  return file;
}

describe('Playwright attachment containment under configured roots', () => {
  it('keeps default roots when allowedRoots is absent', async () => {
    const dir = await tempDir();
    await writeFile(
      path.join(dir, 'local.txt'),
      'default local content',
      'utf8',
    );
    const source = path.join(dir, 'report.json');
    const report = attachmentReport([
      { name: 'local', contentType: 'text/plain', path: 'local.txt' },
    ]);

    const { envelopes, skippedAttachments } = await parsePlaywrightJson(
      report,
      source,
    );

    expect(skippedAttachments).toBe(0);
    expect(attachmentTexts(envelopes)).toEqual(['default local content']);
  });

  it('replaces default roots and skips input-folder files outside the configured root', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const allowed = path.join(base, 'allowed');
    await mkdir(inputDir);
    await mkdir(allowed);
    await writeFile(
      path.join(allowed, 'inside.txt'),
      'configured root content',
      'utf8',
    );
    await writeFile(
      path.join(inputDir, 'local.txt'),
      'input folder content must be skipped',
      'utf8',
    );
    const source = path.join(inputDir, 'report.json');
    const report = attachmentReport([
      {
        name: 'inside',
        contentType: 'text/plain',
        path: path.join(allowed, 'inside.txt'),
      },
      {
        name: 'local',
        contentType: 'text/plain',
        path: path.join(inputDir, 'local.txt'),
      },
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [allowed],
    );

    expect(skippedAttachments).toBe(1);
    expect(skippedEntries(envelopes)).toEqual([
      { name: 'local', reason: 'outside' },
    ]);
    expect(attachmentTexts(envelopes)).toEqual(['configured root content']);
  });

  it('accepts any of multiple configured roots and skips files outside all of them', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const rootA = path.join(base, 'root-a');
    const rootB = path.join(base, 'root-b');
    const outside = path.join(base, 'outside');
    await mkdir(inputDir);
    await mkdir(rootA);
    await mkdir(rootB);
    await mkdir(outside);
    await writeFile(path.join(rootA, 'a.txt'), 'root a content', 'utf8');
    await writeFile(path.join(rootB, 'b.txt'), 'root b content', 'utf8');
    await writeFile(path.join(outside, 'c.txt'), 'outside all roots', 'utf8');
    const source = path.join(inputDir, 'report.json');
    const report = attachmentReport([
      {
        name: 'a',
        contentType: 'text/plain',
        path: path.join(rootA, 'a.txt'),
      },
      {
        name: 'b',
        contentType: 'text/plain',
        path: path.join(rootB, 'b.txt'),
      },
      {
        name: 'c',
        contentType: 'text/plain',
        path: path.join(outside, 'c.txt'),
      },
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [rootA, rootB],
    );

    expect(skippedAttachments).toBe(1);
    expect(skippedEntries(envelopes)).toEqual([
      { name: 'c', reason: 'outside' },
    ]);
    expect(attachmentTexts(envelopes)).toEqual([
      'root a content',
      'root b content',
    ]);
  });

  it('denies all path attachments with an empty root list while keeping inline bodies', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    await mkdir(inputDir);
    await writeFile(
      path.join(inputDir, 'local.txt'),
      'local path must be denied',
      'utf8',
    );
    const source = path.join(inputDir, 'report.json');
    const report = attachmentReport([
      { name: 'local', contentType: 'text/plain', path: 'local.txt' },
      {
        name: 'inline',
        contentType: 'text/plain',
        body: Buffer.from('inline body rootless', 'utf8').toString('base64'),
      },
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [],
    );

    expect(skippedAttachments).toBe(1);
    expect(skippedEntries(envelopes)).toEqual([
      { name: 'local', reason: 'outside' },
    ]);
    expect(attachmentTexts(envelopes)).toEqual(['inline body rootless']);
  });

  it('rejects a sibling sharing the root path prefix', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const assets = path.join(base, 'assets');
    const sibling = path.join(base, 'assets-other');
    await mkdir(inputDir);
    await mkdir(assets);
    await mkdir(sibling);
    await writeFile(path.join(assets, 'image.txt'), 'assets content', 'utf8');
    await writeFile(path.join(sibling, 'secret.txt'), 'sibling secret', 'utf8');
    const source = path.join(inputDir, 'report.json');
    const report = attachmentReport([
      {
        name: 'image',
        contentType: 'text/plain',
        path: path.join(assets, 'image.txt'),
      },
      {
        name: 'sibling',
        contentType: 'text/plain',
        path: path.join(sibling, 'secret.txt'),
      },
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [assets],
    );

    expect(skippedAttachments).toBe(1);
    expect(skippedEntries(envelopes)).toEqual([
      { name: 'sibling', reason: 'outside' },
    ]);
    expect(attachmentTexts(envelopes)).toEqual(['assets content']);
  });

  it('skips absolute dot-dot escapes and embeds dot-dot paths that stay inside the root', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const assets = path.join(base, 'assets');
    await mkdir(inputDir);
    await mkdir(path.join(assets, 'sub'), { recursive: true });
    await writeFile(
      path.join(assets, 'inside.txt'),
      'inside after dotdot',
      'utf8',
    );
    await writeFile(
      path.join(base, 'outside-secret.txt'),
      'escaped dotdot secret',
      'utf8',
    );
    const source = path.join(inputDir, 'report.json');
    const report = attachmentReport([
      {
        name: 'escape',
        contentType: 'text/plain',
        path: `${assets}${path.sep}..${path.sep}outside-secret.txt`,
      },
      {
        name: 'stay',
        contentType: 'text/plain',
        path: `${assets}${path.sep}sub${path.sep}..${path.sep}inside.txt`,
      },
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [assets],
    );

    expect(skippedAttachments).toBe(1);
    expect(skippedEntries(envelopes)).toEqual([
      { name: 'escape', reason: 'outside' },
    ]);
    expect(attachmentTexts(envelopes)).toEqual(['inside after dotdot']);
  });

  it('lexically normalises relative dot-dot before lstat and realpath', async (context) => {
    const base = await tempDir();
    const allowed = base;
    const inputDir = path.join(base, 'input');
    const outside = path.join(base, 'outside');
    const sub = path.join(outside, 'sub');
    await mkdir(inputDir);
    await mkdir(sub, { recursive: true });
    await writeFile(
      path.join(inputDir, 'lexical-unique.txt'),
      'lexical candidate content',
      'utf8',
    );
    await writeFile(
      path.join(outside, 'lexical-unique.txt'),
      'os order content must not win',
      'utf8',
    );
    await writeFile(
      path.join(outside, 'only-os-unique.txt'),
      'os only content must not be read',
      'utf8',
    );
    if (!(await makeDirLink(sub, path.join(inputDir, 'link')))) {
      context.skip('directory symlinks are not available on this host');
      return;
    }
    const source = path.join(inputDir, 'report.json');
    const report = attachmentReport([
      {
        name: 'lexical',
        contentType: 'text/plain',
        path: 'link/../lexical-unique.txt',
      },
      {
        name: 'missing-lexical',
        contentType: 'text/plain',
        path: 'link/../only-os-unique.txt',
      },
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [allowed],
    );

    expect(skippedAttachments).toBe(1);
    expect(skippedEntries(envelopes)).toEqual([
      { name: 'missing-lexical', reason: 'missing' },
    ]);
    expect(attachmentTexts(envelopes)).toEqual(['lexical candidate content']);
  });

  it('skips a lexically normalised relative candidate whose real target is outside the root', async (context) => {
    const base = await tempDir();
    const allowed = path.join(base, 'allowed');
    const inputDir = path.join(base, 'input');
    const outside = path.join(base, 'outside');
    const sub = path.join(outside, 'sub');
    await mkdir(allowed);
    await mkdir(inputDir);
    await mkdir(sub, { recursive: true });
    await writeFile(
      path.join(inputDir, 'lexical-outside-unique.txt'),
      'lexical candidate outside root',
      'utf8',
    );
    await writeFile(
      path.join(outside, 'lexical-outside-unique.txt'),
      'os order secret outside',
      'utf8',
    );
    if (!(await makeDirLink(sub, path.join(inputDir, 'link')))) {
      context.skip('directory symlinks are not available on this host');
      return;
    }
    const source = path.join(inputDir, 'report.json');
    const report = attachmentReport([
      {
        name: 'lexical-outside',
        contentType: 'text/plain',
        path: 'link/../lexical-outside-unique.txt',
      },
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [allowed],
    );

    expect(skippedAttachments).toBe(1);
    expect(skippedEntries(envelopes)).toEqual([
      { name: 'lexical-outside', reason: 'outside' },
    ]);
    expect(attachmentTexts(envelopes)).toEqual([]);
  });

  it('follows OS order for absolute dot-dot after a symlink component', async (context) => {
    const base = await tempDir();
    const allowed = path.join(base, 'allowed');
    const inputDir = path.join(base, 'input');
    const outside = path.join(base, 'outside');
    const sub = path.join(outside, 'sub');
    await mkdir(allowed);
    await mkdir(inputDir);
    await mkdir(sub, { recursive: true });
    await writeFile(path.join(allowed, 'stay.txt'), 'ordinary inside', 'utf8');
    await writeFile(
      path.join(allowed, 'os-dotdot.txt'),
      'windows lexical inside',
      'utf8',
    );
    await writeFile(
      path.join(outside, 'os-dotdot.txt'),
      'posix os order outside',
      'utf8',
    );
    if (!(await makeDirLink(sub, path.join(allowed, 'link')))) {
      context.skip('directory symlinks are not available on this host');
      return;
    }
    const source = path.join(inputDir, 'report.json');
    const report = attachmentReport([
      {
        name: 'stay',
        contentType: 'text/plain',
        path: path.join(allowed, 'stay.txt'),
      },
      {
        name: 'dotdot',
        contentType: 'text/plain',
        path: `${allowed}${path.sep}link${path.sep}..${path.sep}os-dotdot.txt`,
      },
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [allowed],
    );

    expect(attachmentTexts(envelopes)).toContain('ordinary inside');
    if (process.platform === 'win32') {
      expect(skippedAttachments).toBe(0);
      expect(attachmentTexts(envelopes)).toEqual([
        'ordinary inside',
        'windows lexical inside',
      ]);
    } else {
      expect(skippedAttachments).toBe(1);
      expect(skippedEntries(envelopes)).toEqual([
        { name: 'dotdot', reason: 'outside' },
      ]);
      expect(attachmentTexts(envelopes)).toEqual(['ordinary inside']);
    }
  });

  it('follows parent symlinks and checks their real target against the root', async (context) => {
    const base = await tempDir();
    const allowed = path.join(base, 'allowed');
    const inputDir = path.join(base, 'input');
    const outside = path.join(base, 'outside');
    await mkdir(inputDir);
    await mkdir(path.join(allowed, 'realSub'), { recursive: true });
    await mkdir(outside);
    await writeFile(
      path.join(allowed, 'realSub', 'inside.txt'),
      'parent link inside content',
      'utf8',
    );
    await writeFile(
      path.join(outside, 'secret.txt'),
      'parent link outside secret',
      'utf8',
    );
    if (
      !(await makeDirLink(
        path.join(allowed, 'realSub'),
        path.join(allowed, 'linkIn'),
      )) ||
      !(await makeDirLink(outside, path.join(allowed, 'linkOut')))
    ) {
      context.skip('directory symlinks are not available on this host');
      return;
    }
    const source = path.join(inputDir, 'report.json');
    const report = attachmentReport([
      {
        name: 'linkIn',
        contentType: 'text/plain',
        path: path.join(allowed, 'linkIn', 'inside.txt'),
      },
      {
        name: 'linkOut',
        contentType: 'text/plain',
        path: path.join(allowed, 'linkOut', 'secret.txt'),
      },
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [allowed],
    );

    expect(skippedAttachments).toBe(1);
    expect(skippedEntries(envelopes)).toEqual([
      { name: 'linkOut', reason: 'outside' },
    ]);
    expect(attachmentTexts(envelopes)).toEqual(['parent link inside content']);
  });

  it('skips a leaf symlink as not-regular even when its target is inside the root', async (context) => {
    const base = await tempDir();
    const allowed = path.join(base, 'allowed');
    const inputDir = path.join(base, 'input');
    await mkdir(allowed);
    await mkdir(inputDir);
    await writeFile(
      path.join(allowed, 'target.txt'),
      'leaf target content',
      'utf8',
    );
    await writeFile(
      path.join(allowed, 'inside.txt'),
      'inside sibling content',
      'utf8',
    );
    if (
      !(await makeFileLink(
        path.join(allowed, 'target.txt'),
        path.join(allowed, 'leaf.txt'),
      ))
    ) {
      context.skip('file symlinks are not available on this host');
      return;
    }
    const source = path.join(inputDir, 'report.json');
    const report = attachmentReport([
      {
        name: 'inside',
        contentType: 'text/plain',
        path: path.join(allowed, 'inside.txt'),
      },
      {
        name: 'leaf',
        contentType: 'text/plain',
        path: path.join(allowed, 'leaf.txt'),
      },
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [allowed],
    );

    expect(skippedAttachments).toBe(1);
    expect(skippedEntries(envelopes)).toEqual([
      { name: 'leaf', reason: 'not-regular' },
    ]);
    expect(attachmentTexts(envelopes)).toEqual(['inside sibling content']);
  });

  it('resolves a symlinked configured root to its target through the file API', async (context) => {
    const base = await tempDir();
    const realRoot = path.join(base, 'realRoot');
    const rootLink = path.join(base, 'rootLink');
    const inputDir = path.join(base, 'input');
    await mkdir(realRoot);
    await mkdir(inputDir);
    await writeFile(
      path.join(realRoot, 'shot.txt'),
      'symlinked root content',
      'utf8',
    );
    if (!(await makeDirLink(realRoot, rootLink))) {
      context.skip('directory symlinks are not available on this host');
      return;
    }
    const input = await writeJson(
      path.join(inputDir, 'report.json'),
      attachmentReport([
        {
          name: 'shot',
          contentType: 'text/plain',
          path: path.join(rootLink, 'shot.txt'),
        },
      ]),
    );

    const generated = await generateReport(input, {
      attachmentRoots: [rootLink],
    });

    expect(generated.skippedAttachments).toBe(0);
    expect(generated.summary.attachments.total).toBe(1);
    expect(generated.html).toContain('symlinked root content');
  });

  it('rejects non-local paths before filesystem access even when they spell under a root', async () => {
    const base = await tempDir();
    const allowed = path.join(base, 'allowed');
    const inputDir = path.join(base, 'input');
    await mkdir(allowed);
    await mkdir(inputDir);
    await writeFile(
      path.join(allowed, 'inside.txt'),
      'valid inside with nonlocal',
      'utf8',
    );
    const source = path.join(inputDir, 'report.json');
    const forwardAllowed = path
      .join(allowed, 'inside.txt')
      .replaceAll('\\', '/');
    const report = attachmentReport([
      {
        name: 'inside',
        contentType: 'text/plain',
        path: path.join(allowed, 'inside.txt'),
      },
      {
        name: 'file-url',
        contentType: 'text/plain',
        path: `file:///${forwardAllowed}`,
      },
      {
        name: 'http',
        contentType: 'text/plain',
        path: 'http://example.com/inside.txt',
      },
      {
        name: 'unc-backslash',
        contentType: 'text/plain',
        path: '\\\\server\\share\\inside.txt',
      },
      {
        name: 'unc-forward',
        contentType: 'text/plain',
        path: '//server/share/inside.txt',
      },
      {
        name: 'device',
        contentType: 'text/plain',
        path: `\\\\?\\${path.join(allowed, 'inside.txt')}`,
      },
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [allowed],
    );

    expect(skippedAttachments).toBe(5);
    expect(skippedEntries(envelopes)).toEqual([
      { name: 'file-url', reason: 'non-local' },
      { name: 'http', reason: 'non-local' },
      { name: 'unc-backslash', reason: 'non-local' },
      { name: 'unc-forward', reason: 'non-local' },
      { name: 'device', reason: 'non-local' },
    ]);
    expect(attachmentTexts(envelopes)).toEqual(['valid inside with nonlocal']);
  });

  it('embeds a relative path through the working-directory fallback when it lands in a configured root', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    await mkdir(inputDir);
    await writeFile(
      path.join(inputDir, 'local.txt'),
      'input local outside configured root',
      'utf8',
    );
    const allowed = await realpath(
      path.join(process.cwd(), 'test', 'fixtures', 'playwright', 'attachments'),
    );
    const source = path.join(inputDir, 'report.json');
    const report = attachmentReport([
      {
        name: 'cwd-fallback',
        contentType: 'text/plain',
        path: 'test/fixtures/playwright/attachments/note-file.txt',
      },
      { name: 'local', contentType: 'text/plain', path: 'local.txt' },
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [allowed],
    );

    expect(skippedAttachments).toBe(1);
    expect(skippedEntries(envelopes)).toEqual([
      { name: 'local', reason: 'outside' },
    ]);
    expect(attachmentTexts(envelopes)).toEqual([
      'path attachment for the Playwright adapter fixture\n',
    ]);
  });
});

describe('Playwright attachment roots skip bookkeeping and caps', () => {
  it('records every final-attempt skip reason once and sums across inputs', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const allowed = path.join(base, 'allowed');
    const outside = path.join(base, 'outside');
    await mkdir(inputDir);
    await mkdir(path.join(allowed, 'dir'), { recursive: true });
    await mkdir(outside);
    await writeFile(path.join(allowed, 'inside.txt'), 'mixed inside', 'utf8');
    await writeFile(
      path.join(outside, 'secret.txt'),
      'mixed outside secret',
      'utf8',
    );
    const source = path.join(inputDir, 'report.json');
    const report = attachmentReport([
      {
        name: 'inside',
        contentType: 'text/plain',
        path: path.join(allowed, 'inside.txt'),
      },
      {
        name: 'outside',
        contentType: 'text/plain',
        path: path.join(outside, 'secret.txt'),
      },
      { name: 'missing', contentType: 'text/plain', path: 'missing-mixed.txt' },
      {
        name: 'dir',
        contentType: 'text/plain',
        path: path.join(allowed, 'dir'),
      },
      {
        name: 'non-local',
        contentType: 'text/plain',
        path: 'http://example.com/mixed.txt',
      },
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [allowed],
    );

    expect(skippedAttachments).toBe(4);
    expect(skippedEntries(envelopes)).toEqual([
      { name: 'outside', reason: 'outside' },
      { name: 'missing', reason: 'missing' },
      { name: 'dir', reason: 'not-regular' },
      { name: 'non-local', reason: 'non-local' },
    ]);
    expect(attachmentTexts(envelopes)).toEqual(['mixed inside']);

    const firstInput = await writeJson(
      path.join(inputDir, 'first.json'),
      attachmentReport(
        [
          {
            name: 'first-outside',
            contentType: 'text/plain',
            path: path.join(outside, 'secret.txt'),
          },
        ],
        'first input',
      ),
    );
    const secondInput = await writeJson(
      path.join(inputDir, 'second.json'),
      attachmentReport(
        [
          {
            name: 'second-outside',
            contentType: 'text/plain',
            path: path.join(outside, 'secret.txt'),
          },
        ],
        'second input',
      ),
    );
    const both = await generateReport([firstInput, secondInput], {
      attachmentRoots: [allowed],
    });
    expect(both.skippedAttachments).toBe(2);
    expect(both.html).toContain('2 path attachments were skipped.');

    const copy = path.join(inputDir, 'first-copy.json');
    await writeFile(copy, await readFile(firstInput, 'utf8'), 'utf8');
    const duplicated = await generateReport([firstInput, copy], {
      attachmentRoots: [allowed],
    });
    expect(duplicated.skippedAttachments).toBe(1);
    expect(duplicated.html).toContain('1 path attachment was skipped.');
  });

  it('keeps existing reason precedence and one count for conflicting candidate spellings', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const allowed = path.join(base, 'allowed');
    await mkdir(inputDir);
    await mkdir(allowed);
    const relative = 'test/fixtures/playwright/attachments/note-file.txt';
    await mkdir(path.join(inputDir, path.dirname(relative)), {
      recursive: true,
    });
    await mkdir(path.join(inputDir, relative));
    const source = path.join(inputDir, 'report.json');
    const report = attachmentReport([
      { name: 'precedence', contentType: 'text/plain', path: relative },
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [allowed],
    );

    expect(skippedAttachments).toBe(1);
    expect(skippedEntries(envelopes)).toEqual([
      { name: 'precedence', reason: 'outside' },
    ]);
    expect(attachmentTexts(envelopes)).toEqual([]);
  });

  it('prefers not-regular over missing for an attachment with mixed candidates', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const allowed = path.join(base, 'allowed');
    await mkdir(inputDir);
    await mkdir(allowed);
    const relative = 'not-regular-missing-unique/item';
    await mkdir(path.join(inputDir, relative), { recursive: true });
    const source = path.join(inputDir, 'report.json');
    const report = attachmentReport([
      { name: 'dir-missing', contentType: 'text/plain', path: relative },
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [allowed],
    );

    expect(skippedAttachments).toBe(1);
    expect(skippedEntries(envelopes)).toEqual([
      { name: 'dir-missing', reason: 'not-regular' },
    ]);
  });

  it.skipIf(
    process.platform === 'win32' || typeof process.getuid !== 'function',
  )(
    'prefers unreadable over outside for an attachment with mixed candidates',
    async (context) => {
      if (process.getuid?.() === 0) {
        context.skip('chmod 000 is ineffective for uid 0');
        return;
      }
      const base = await tempDir();
      const inputDir = path.join(base, 'input');
      const allowed = inputDir;
      await mkdir(inputDir);
      const relative = 'test/fixtures/playwright/attachments/note-file.txt';
      await mkdir(path.join(inputDir, path.dirname(relative)), {
        recursive: true,
      });
      const locked = path.join(inputDir, relative);
      await writeFile(locked, 'locked content', 'utf8');
      await chmod(locked, 0o000);
      const source = path.join(inputDir, 'report.json');
      const report = attachmentReport([
        { name: 'locked', contentType: 'text/plain', path: relative },
      ]);

      const { envelopes, skippedAttachments } = await parseWithRoots(
        report,
        source,
        [allowed],
      );

      expect(skippedAttachments).toBe(1);
      expect(skippedEntries(envelopes)).toEqual([
        { name: 'locked', reason: 'unreadable' },
      ]);
      expect(attachmentTexts(envelopes)).toEqual([]);
    },
  );

  it('skips an out-of-root file above the 50 MB cap without reading it', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const allowed = path.join(base, 'allowed');
    await mkdir(inputDir);
    await mkdir(allowed);
    await sparseFile(
      path.join(inputDir, 'huge-local.bin'),
      50 * 1024 * 1024 + 1,
    );
    const source = path.join(inputDir, 'report.json');
    const report = attachmentReport([
      {
        name: 'huge-outside',
        contentType: 'application/octet-stream',
        path: 'huge-local.bin',
      },
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [allowed],
    );

    expect(skippedAttachments).toBe(1);
    expect(skippedEntries(envelopes)).toEqual([
      { name: 'huge-outside', reason: 'outside' },
    ]);
    expect(attachmentTexts(envelopes)).toEqual([]);
  });

  it('still fails for a 50 MB cap breach inside an allowed root', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const allowed = path.join(base, 'allowed');
    await mkdir(inputDir);
    await mkdir(allowed);
    const huge = path.join(allowed, 'huge.bin');
    await sparseFile(huge, 50 * 1024 * 1024 + 1);
    const input = await writeJson(
      path.join(inputDir, 'report.json'),
      attachmentReport([
        {
          name: 'huge',
          contentType: 'application/octet-stream',
          path: huge,
        },
      ]),
    );

    await expect(
      generateReport(input, { attachmentRoots: [allowed] }),
    ).rejects.toThrow(/50 MB/);
  });

  it('caps the HTML skip notice at three entries while counting every skip under explicit roots', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const allowed = path.join(base, 'allowed');
    await mkdir(inputDir);
    await mkdir(allowed);
    const source = path.join(inputDir, 'report.json');
    const report = attachmentReport([
      { name: 'one', contentType: 'text/plain', path: 'http://example.com/1' },
      { name: 'two', contentType: 'text/plain', path: 'http://example.com/2' },
      {
        name: 'three',
        contentType: 'text/plain',
        path: 'http://example.com/3',
      },
      { name: 'four', contentType: 'text/plain', path: 'http://example.com/4' },
      { name: 'five', contentType: 'text/plain', path: 'http://example.com/5' },
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [allowed],
    );
    const html = await renderHtml(envelopes, { title: 'Rooted cap' });

    expect(skippedAttachments).toBe(5);
    expect(skippedEntries(envelopes)).toHaveLength(5);
    expect(html).toContain('5 path attachments were skipped.');
    expect(html.match(/<li><code>/g)).toHaveLength(3);
    expect(html).toContain('2 more were skipped.');
  });
});

describe('Playwright retry evidence under configured roots', () => {
  it('embeds an earlier-attempt image inside a configured root', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const allowed = path.join(base, 'allowed');
    await mkdir(inputDir);
    await mkdir(allowed);
    await writeFile(
      path.join(allowed, 'shot.png'),
      Buffer.from(SMALL_PNG, 'base64'),
    );
    const source = path.join(inputDir, 'report.json');
    const report = retryReport([
      retrySpec('retries with in-root image', [
        attemptResult({
          retry: 0,
          message: 'Error: timeout',
          attachments: [
            {
              name: 'shot.png',
              contentType: 'image/png',
              path: path.join(allowed, 'shot.png'),
            },
          ],
        }),
        attemptResult({ retry: 1, status: 'passed' }),
      ]),
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [allowed],
    );
    const scenario = buildReportModel(envelopes).scenarios[0];
    if (!scenario) throw new Error('expected the retried scenario');

    expect(skippedAttachments).toBe(0);
    expect(skippedEntries(envelopes)).toEqual([]);
    const earlier = earlierAttemptsOf(scenario);
    expect(earlier).toHaveLength(1);
    expect(earlier?.[0]?.attachments).toHaveLength(1);
    expect(earlier?.[0]?.attachments[0]).toMatchObject({
      fileName: 'shot.png',
      mediaType: 'image/png',
      kind: 'image',
      bytes: SMALL_PNG_BYTES,
    });
  });

  it('omits an outside-root earlier image without skip diagnostics while final skips still count', async () => {
    const base = await tempDir();
    const inputDir = path.join(base, 'input');
    const allowed = path.join(base, 'allowed');
    await mkdir(inputDir);
    await mkdir(allowed);
    await writeFile(
      path.join(inputDir, 'earlier.png'),
      Buffer.from(SMALL_PNG, 'base64'),
    );
    await writeFile(
      path.join(inputDir, 'final.txt'),
      'final attachment outside root',
      'utf8',
    );
    const source = path.join(inputDir, 'report.json');
    const report = retryReport([
      retrySpec('retries with outside image', [
        attemptResult({
          retry: 0,
          message: 'Error: timeout',
          attachments: [
            {
              name: 'earlier.png',
              contentType: 'image/png',
              path: 'earlier.png',
            },
          ],
        }),
        attemptResult({
          retry: 1,
          status: 'passed',
          attachments: [
            {
              name: 'final-outside',
              contentType: 'text/plain',
              path: 'final.txt',
            },
          ],
        }),
      ]),
    ]);

    const { envelopes, skippedAttachments } = await parseWithRoots(
      report,
      source,
      [allowed],
    );
    const scenario = buildReportModel(envelopes).scenarios[0];
    if (!scenario) throw new Error('expected the retried scenario');
    const earlier = earlierAttemptsOf(scenario);
    expect(skippedAttachments).toBe(1);
    expect(skippedEntries(envelopes)).toEqual([
      { name: 'final-outside', reason: 'outside' },
    ]);
    expect(earlier).toHaveLength(1);
    expect(earlier?.[0]?.attachments).toEqual([]);

    const html = await renderHtml(envelopes, { title: 'Rooted retry' });
    const blocks = earlierBlocks(html);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).not.toContain('<img');
    expect(html).not.toContain('data:image/png;base64,');
    expect(html).toContain(SKIP_REASON.outside);
    expect(html).toContain('final-outside');
  });
});
