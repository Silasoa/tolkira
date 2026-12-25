import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli.js';
import { legacyFixture } from '../helpers/fixtures.js';

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x00]);
const GIF = Buffer.from('GIF89a', 'latin1');
const WEBP = Buffer.from('RIFF\x04\x00\x00\x00WEBP', 'latin1');
const SVG = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
  'utf8',
);

const VALID_LOGOS = [
  { extension: 'png', bytes: PNG, mime: 'image/png' },
  { extension: 'jpg', bytes: JPEG, mime: 'image/jpeg' },
  { extension: 'jpeg', bytes: JPEG, mime: 'image/jpeg' },
  { extension: 'gif', bytes: GIF, mime: 'image/gif' },
  { extension: 'webp', bytes: WEBP, mime: 'image/webp' },
  { extension: 'svg', bytes: SVG, mime: 'image/svg+xml' },
];

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-logo-cli-'));
  dirs.push(dir);
  return dir;
}

async function cli(
  argv: string[],
): Promise<{ code: number; stdout: string; stderr: string }> {
  let stdout = '';
  let stderr = '';
  const code = await runCli(argv, {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  });
  return { code, stdout, stderr };
}

function paddedPng(size: number): Buffer {
  const bytes = Buffer.alloc(size);
  PNG.copy(bytes);
  return bytes;
}

describe('CLI logo validation and output', () => {
  it.each([
    {
      label: 'unsupported extension',
      name: 'logo.txt',
      bytes: Buffer.from('not an image', 'utf8'),
      message: 'Unsupported logo type ".txt". Use PNG, JPEG, GIF, WebP or SVG.',
    },
    {
      label: 'mismatched magic',
      name: 'logo.png',
      bytes: Buffer.from('not a png', 'utf8'),
      message: 'Logo content does not match the ".png" extension.',
    },
    {
      label: 'size over 2 MB',
      name: 'logo.png',
      bytes: paddedPng(MAX_LOGO_BYTES + 1),
      message: 'Logo is larger than 2 MB.',
    },
  ])(
    'rejects $label with exit 2 before parsing input and writes nothing',
    async ({ name, bytes, message }) => {
      const dir = await tempDir();
      const logo = path.join(dir, name);
      await writeFile(logo, bytes);
      const malformed = path.join(dir, 'malformed.ndjson');
      await writeFile(malformed, '{"not":"an envelope"}\n', 'utf8');
      const output = path.join(dir, 'report.html');

      const run = await cli([malformed, '--out', output, '--logo', logo]);

      expect(run.code, run.stderr).toBe(2);
      expect(run.stderr).toContain(message);
      expect(run.stderr).toContain('Usage: tolkira');
      expect(run.stdout).toBe('');
      await expect(readFile(output, 'utf8')).rejects.toMatchObject({
        code: 'ENOENT',
      });
      expect((await readdir(dir)).sort()).toEqual(
        [name, 'malformed.ndjson'].sort(),
      );
    },
  );

  it('rejects a missing logo with exit 2 before parsing input and writes nothing', async () => {
    const dir = await tempDir();
    const logo = path.join(dir, 'missing.png');
    const malformed = path.join(dir, 'malformed.ndjson');
    await writeFile(malformed, '{"not":"an envelope"}\n', 'utf8');
    const output = path.join(dir, 'report.html');

    const run = await cli([malformed, '--out', output, '--logo', logo]);

    expect(run.code, run.stderr).toBe(2);
    expect(run.stderr).toContain('ENOENT');
    expect(run.stderr).toContain(logo);
    expect(run.stdout).toBe('');
    await expect(readFile(output, 'utf8')).rejects.toMatchObject({
      code: 'ENOENT',
    });
    expect((await readdir(dir)).sort()).toEqual(['malformed.ndjson'].sort());
  });

  it('rejects a directory logo with the non-regular error before input parsing and leaves no partial output', async () => {
    const dir = await tempDir();
    const logo = path.join(dir, 'logo.png');
    await mkdir(logo);
    const malformed = path.join(dir, 'malformed.ndjson');
    await writeFile(malformed, '{"not":"an envelope"}\n', 'utf8');
    const output = path.join(dir, 'report.html');

    const run = await cli([
      malformed,
      '--out',
      output,
      '--json',
      '--logo',
      logo,
    ]);

    expect(run.code, run.stderr).toBe(2);
    expect(run.stderr).toContain('Logo is not a regular file.');
    expect(run.stderr).toContain('Usage: tolkira');
    expect(run.stdout).toBe('');
    await expect(readFile(output, 'utf8')).rejects.toMatchObject({
      code: 'ENOENT',
    });
    expect((await readdir(dir)).sort()).toEqual(
      ['logo.png', 'malformed.ndjson'].sort(),
    );
  });

  it('embeds an unchanged SVG data URI for a DOCTYPE with a quoted > and internal subset', async () => {
    const dir = await tempDir();
    const logo = path.join(dir, 'logo.svg');
    const bytes = Buffer.from(
      `<!DOCTYPE svg SYSTEM "a>b" [<!ENTITY logo 'x'>]><svg xmlns="http://www.w3.org/2000/svg"></svg>`,
      'utf8',
    );
    await writeFile(logo, bytes);
    const output = path.join(dir, 'report.html');

    const run = await cli([
      legacyFixture('happy.json'),
      '--out',
      output,
      '--logo',
      logo,
    ]);

    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    const html = await readFile(output, 'utf8');
    expect(html).toContain(
      `src="data:image/svg+xml;base64,${bytes.toString('base64')}"`,
    );
  });

  it('rejects an unterminated SVG DOCTYPE with exit 2 and no output', async () => {
    const dir = await tempDir();
    const logo = path.join(dir, 'logo.svg');
    await writeFile(logo, '<!DOCTYPE svg SYSTEM "a><svg></svg>', 'utf8');
    const output = path.join(dir, 'report.html');

    const run = await cli([
      legacyFixture('happy.json'),
      '--out',
      output,
      '--logo',
      logo,
    ]);

    expect(run.code, run.stderr).toBe(2);
    expect(run.stderr).toContain(
      'Logo content does not match the ".svg" extension.',
    );
    expect(run.stdout).toBe('');
    await expect(readFile(output, 'utf8')).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });

  it.each(VALID_LOGOS)(
    'embeds the unchanged $mime data URI in the report for a valid .$extension logo',
    async ({ extension, bytes, mime }) => {
      const dir = await tempDir();
      const logo = path.join(dir, `logo.${extension}`);
      await writeFile(logo, bytes);
      const output = path.join(dir, 'report.html');

      const run = await cli([
        legacyFixture('happy.json'),
        '--out',
        output,
        '--logo',
        logo,
      ]);

      expect(run.code, run.stderr).toBe(0);
      expect(run.stderr).toBe('');
      const html = await readFile(output, 'utf8');
      expect(html).toContain(
        `src="data:${mime};base64,${Buffer.from(bytes).toString('base64')}"`,
      );
    },
  );
});
