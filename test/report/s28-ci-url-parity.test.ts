import { createHash } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Envelope } from '@cucumber/messages';
import { afterEach, describe, expect, it } from 'vitest';
import { renderReport, summarizeReport } from '../../src/index.js';
import { loadEnvelopes } from '../../src/input/load.js';
import { escapeHtml } from '../../src/render/escape.js';
import { buildReportModel } from '../../src/report/model.js';
import {
  defaultMeta,
  messagesEnvelopes,
  writeEnvelopes,
} from '../helpers/details-fixtures.js';

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-s28-ci-'));
  tempDirs.push(dir);
  return dir;
}

const SAFE_GIT = {
  revision: 'abc1234567890abcdef1234567890abcdef1234',
  branch: 'release/s28',
  tag: 'v9.9.9',
};

function ciEnvelopes(
  ci: Record<string, unknown>,
  extraMeta?: Record<string, unknown>,
): Envelope[] {
  const envelopes = messagesEnvelopes({
    uri: 'features/ci-url-parity.feature',
    meta: { ...defaultMeta(), ci },
    scenarios: [
      {
        id: 'ci-url-parity',
        name: 'ci url scenario',
        attempts: [{ status: 'PASSED' }],
      },
    ],
  });
  if (extraMeta) {
    envelopes.splice(1, 0, {
      meta: { ...defaultMeta(), ...extraMeta },
    } as Envelope);
  }
  return envelopes;
}

async function renderCiCi(
  ci: Record<string, unknown>,
  extraMeta?: Record<string, unknown>,
) {
  const dir = await tempDir();
  const file = await writeEnvelopes(
    dir,
    'ci-url.ndjson',
    ciEnvelopes(ci, extraMeta),
  );
  const html = await renderReport(file);
  const summary = await summarizeReport(file, { details: true });
  const model = buildReportModel(await loadEnvelopes(file));
  return { file, html, summary, model };
}

function headerCiBlock(html: string): string | undefined {
  return /<span class="ci">[^]*?<\/span>/.exec(html)?.[0];
}

function detailsCiBlock(html: string): string | undefined {
  return /<dt>CI<\/dt><dd>[^]*?<\/dd>/.exec(html)?.[0];
}

function hrefsOf(fragment: string | undefined): string[] {
  return [...(fragment ?? '').matchAll(/href="([^"]*)"/g)].map((m) => m[1]!);
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function expectSafeFieldsPresent(html: string): void {
  expect(html).toContain('<b>Revision</b> abc1234');
  expect(html).toContain('<b>Branch</b> <span>release/s28</span>');
  expect(html).toContain('<b>Tag</b> <span>v9.9.9</span>');
  expect(html).toContain('<dt>Revision</dt><dd>abc1234</dd>');
  expect(html).toContain('<dt>Branch</dt><dd>release/s28</dd>');
  expect(html).toContain('<dt>Tag</dt><dd>v9.9.9</dd>');
}

describe('S28 HTML ci.url safeCiUrl parity (29.1a)', () => {
  const safeCases: Array<[string, string, string]> = [
    [
      'https url',
      'https://ci.example.com/job/1',
      'https://ci.example.com/job/1',
    ],
    ['http url', 'http://ci.example.com/job/2', 'http://ci.example.com/job/2'],
    [
      'normalized scheme case and space',
      'HTTP://CI.example.com/run 1',
      'http://ci.example.com/run%201',
    ],
    [
      'ascii-space padded raw value without Cc controls',
      ' https://ci.example.com/padded ',
      'https://ci.example.com/padded',
    ],
    [
      'non-breaking space Zs is not in raw Cc/Zl/Zp class',
      'https://ci.example.com/a\u00a0b',
      'https://ci.example.com/a%C2%A0b',
    ],
  ];

  it.each(safeCases)(
    'links accepted %s identically on all surfaces',
    async (_label, rawUrl, expectedHref) => {
      const { html, summary, model } = await renderCiCi({
        name: 'BuildBot',
        url: rawUrl,
        git: SAFE_GIT,
      });

      expect(summary.environment?.ci?.url).toBe(expectedHref);
      expect(model.environment?.ci?.url).toBe(expectedHref);
      const expectedAnchor = `<a href="${escapeHtml(expectedHref)}" rel="noopener noreferrer">BuildBot</a>`;
      expect(hrefsOf(headerCiBlock(html))).toEqual([expectedHref]);
      expect(hrefsOf(detailsCiBlock(html))).toEqual([expectedHref]);
      expect(headerCiBlock(html)).toBe(
        `<span class="ci"><b>CI</b> ${expectedAnchor}</span>`,
      );
      expect(detailsCiBlock(html)).toBe(
        `<dt>CI</dt><dd>${expectedAnchor}</dd>`,
      );
    },
  );

  const rejectedCases: Array<{
    label: string;
    url: string;
    forbiddenHtml: string[];
  }> = [
    {
      label: 'user:pass credentials',
      url: 'https://user:pass@ci.example.com/run/1',
      forbiddenHtml: ['user:pass', 'ci.example.com', 'pass@'],
    },
    {
      label: 'user-only credentials',
      url: 'http://user@ci.example.com/run/2',
      forbiddenHtml: ['user@ci.example.com', 'ci.example.com'],
    },
    {
      label: 'javascript scheme',
      url: 'javascript:alert(1)',
      forbiddenHtml: ['javascript:', 'alert(1)'],
    },
    {
      label: 'ftp scheme',
      url: 'ftp://ci.example/x',
      forbiddenHtml: ['ftp://ci.example', 'ci.example'],
    },
    {
      label: 'file scheme',
      url: 'file:///tmp/x',
      forbiddenHtml: ['file:///tmp/x'],
    },
    {
      label: 'malformed not a url',
      url: 'not a url',
      forbiddenHtml: ['not a url'],
    },
    {
      label: 'malformed scheme-only https://',
      url: 'https://',
      forbiddenHtml: ['href="https://"', '>https://</a>'],
    },
  ];

  it.each(rejectedCases)(
    'rejects $label identically in header, details, model and summary',
    async ({ url, forbiddenHtml }) => {
      const { html, summary, model } = await renderCiCi({
        name: 'BuildBot',
        url,
        git: SAFE_GIT,
      });

      expect(summary.environment?.ci?.url).toBeUndefined();
      expect(model.environment?.ci?.url).toBeUndefined();
      expect(summary.environment?.ci).toEqual({
        name: 'BuildBot',
        revision: SAFE_GIT.revision,
        branch: SAFE_GIT.branch,
        tag: SAFE_GIT.tag,
      });
      expect(hrefsOf(headerCiBlock(html))).toEqual([]);
      expect(hrefsOf(detailsCiBlock(html))).toEqual([]);
      expect(headerCiBlock(html)).toBe(
        '<span class="ci"><b>CI</b> BuildBot</span>',
      );
      expect(detailsCiBlock(html)).toBe('<dt>CI</dt><dd>BuildBot</dd>');
      for (const fragment of forbiddenHtml) {
        expect(html, `html fragment ${fragment}`).not.toContain(fragment);
      }
      expectSafeFieldsPresent(html);
    },
  );

  const controlPositions: Array<[string, (ch: string) => string]> = [
    ['embedded', (ch) => `https://ci.example.com/a${ch}b`],
    ['leading', (ch) => `${ch}https://ci.example.com/a`],
    ['trailing', (ch) => `https://ci.example.com/a${ch}`],
  ];
  const controlChars: Array<[string, string]> = [
    ['tab', '\t'],
    ['lf', '\n'],
    ['cr', '\r'],
    ['nul', '\u0000'],
    ['line-separator U+2028', '\u2028'],
  ];
  const controlMatrix = controlChars.flatMap(([charName, ch]) =>
    controlPositions.map(([posName, build]) => ({
      label: `${charName} (${posName})`,
      url: build(ch),
    })),
  );
  controlMatrix.push({
    label: 'paragraph-separator U+2029 Zp embedded',
    url: 'https://ci.example.com/a\u2029b',
  });

  it.each(controlMatrix)(
    'rejects raw control/line-break URL ($label) before sanitizeMetadataText strips it',
    async ({ url }) => {
      const { html, summary, model } = await renderCiCi({
        name: 'BuildBot',
        url,
        git: SAFE_GIT,
      });

      expect(summary.environment?.ci?.url).toBeUndefined();
      expect(model.environment?.ci?.url).toBeUndefined();
      expect(hrefsOf(headerCiBlock(html))).toEqual([]);
      expect(hrefsOf(detailsCiBlock(html))).toEqual([]);
      expect(headerCiBlock(html)).toBe(
        '<span class="ci"><b>CI</b> BuildBot</span>',
      );
      expect(detailsCiBlock(html)).toBe('<dt>CI</dt><dd>BuildBot</dd>');
      expect(html).not.toContain('ci.example.com');
      expectSafeFieldsPresent(html);
    },
  );

  it('escapes ci.name as plain text when URL is rejected with hostile markup in name', async () => {
    const { html, summary, model } = await renderCiCi({
      name: 'Build <script>alert(2)</script> & Co',
      url: 'https://user:pass@ci.example.com/secret-path',
      git: SAFE_GIT,
    });
    const label = 'Build &lt;script&gt;alert(2)&lt;/script&gt; &amp; Co';

    expect(summary.environment?.ci?.url).toBeUndefined();
    expect(model.environment?.ci?.url).toBeUndefined();
    expect(headerCiBlock(html)).toBe(
      `<span class="ci"><b>CI</b> ${label}</span>`,
    );
    expect(detailsCiBlock(html)).toBe(`<dt>CI</dt><dd>${label}</dd>`);
    expect(html).not.toContain('<script>alert(2)</script>');
    expect(html).not.toContain('secret-path');
    expect(html).not.toContain('user:pass');
    expectSafeFieldsPresent(html);
  });

  const noNameUnsafeCases: Array<[string, string, string[]]> = [
    ['javascript url without name', 'javascript:alert(1)', ['alert(1)']],
    ['ftp url without name', 'ftp://ci.example/x', ['ci.example']],
    [
      'embedded newline url without name',
      'https://ci.example.com/run\n2',
      ['ci.example.com'],
    ],
    [
      'credentialed url without name',
      'https://user:pass@ci.example.com/x',
      ['ci.example.com', 'user:pass'],
    ],
    [
      'leading tab url without name',
      '\thttps://ci.example.com/a',
      ['ci.example.com'],
    ],
  ];

  it.each(noNameUnsafeCases)(
    'omits CI name row and rejected link text for %s while keeping safe git rows',
    async (_label, url, forbidden) => {
      const { html, summary, model } = await renderCiCi({
        url,
        git: SAFE_GIT,
      });

      expect(summary.environment?.ci?.url).toBeUndefined();
      expect(summary.environment?.ci?.name).toBeUndefined();
      expect(model.environment?.ci?.url).toBeUndefined();
      expect(headerCiBlock(html)).toBeUndefined();
      expect(detailsCiBlock(html)).toBeUndefined();
      for (const fragment of forbidden) {
        expect(html).not.toContain(fragment);
      }
      expectSafeFieldsPresent(html);
    },
  );

  it('omits CI object in details summary and CI name row in HTML when only an unsafe URL exists', async () => {
    const { html, summary, model } = await renderCiCi({
      url: 'https://user:pass@ci.example.com/only',
    });

    expect(summary.environment?.ci).toBeUndefined();
    expect(model.environment?.ci?.url).toBeUndefined();
    expect(headerCiBlock(html)).toBeUndefined();
    expect(detailsCiBlock(html)).toBeUndefined();
    expect(html).not.toContain('ci.example.com');
    expect(html).not.toContain('user:pass');
  });

  it('freezes the first raw non-empty CI block and never substitutes a later safe CI URL', async () => {
    const { html, summary, model } = await renderCiCi(
      {
        name: 'First CI',
        url: 'https://user:pass@first.example.com/run/1',
        git: { branch: 'main' },
      },
      {
        ci: { name: 'Second CI', url: 'https://second.example.com/run/2' },
      },
    );

    expect(summary.environment?.ci).toEqual({
      name: 'First CI',
      branch: 'main',
    });
    expect(model.environment?.ci?.name).toBe('First CI');
    expect(model.environment?.ci?.url).toBeUndefined();
    expect(headerCiBlock(html)).toBe(
      '<span class="ci"><b>CI</b> First CI</span>',
    );
    expect(detailsCiBlock(html)).toBe('<dt>CI</dt><dd>First CI</dd>');
    for (const fragment of [
      'Second CI',
      'second.example.com',
      'first.example.com',
      'user:pass',
    ]) {
      expect(html).not.toContain(fragment);
      expect(JSON.stringify(model.environment)).not.toContain(fragment);
      expect(JSON.stringify(summary)).not.toContain(fragment);
    }
  });

  const safeFixtureHashes: ReadonlyArray<[string, string, string]> = [
    [
      'ci-full.ndjson',
      'https://github.com/acme/tolkira/actions/runs/42',
      '2edad3892a0976e7d6c86fd2ac2f28da05a8a275e4718ea1b0449deed88d5ad9',
    ],
    [
      'ci-url-only.ndjson',
      'https://ci.example.com/runs/7',
      'dc794e4886ceff5a79cbe69d0ed2d7f6649deb35c7f6a916fea6026ea7aff5ea',
    ],
  ];

  it.each(safeFixtureHashes)(
    'keeps %s default HTML bytes and links unchanged',
    async (fixtureName, expectedHref, expectedSha) => {
      const file = path.resolve('test/fixtures/messages', fixtureName);
      const html = await renderReport(file);
      const summary = await summarizeReport(file, { details: true });

      expect(sha256(html)).toBe(expectedSha);
      expect(summary.environment?.ci?.url).toBe(expectedHref);
      expect(hrefsOf(headerCiBlock(html))).toContain(expectedHref);
      expect(hrefsOf(detailsCiBlock(html))).toEqual([expectedHref]);
    },
  );

  it('keeps ci-unsafe.ndjson default HTML bytes and plain Unsafe CI text unchanged', async () => {
    const file = path.resolve('test/fixtures/messages/ci-unsafe.ndjson');
    const html = await renderReport(file);
    const summary = await summarizeReport(file, { details: true });

    expect(summary.environment?.ci?.url).toBeUndefined();
    expect(sha256(html)).toBe(
      '0703417f419ca38cf5bf2f56cfac64a1237c59909ca0903ce61c6f597ac60da0',
    );
    expect(headerCiBlock(html)).toBe(
      '<span class="ci"><b>CI</b> Unsafe CI</span>',
    );
    expect(detailsCiBlock(html)).toBe('<dt>CI</dt><dd>Unsafe CI</dd>');
  });
});
