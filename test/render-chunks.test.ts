import { createHash } from 'node:crypto';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BaselineSummary } from '../src/baseline.js';
import type { HistoryRun } from '../src/history.js';
import { readHistory } from '../src/history.js';
import {
  CucumberHtmlStream,
  generateReport,
  renderReport,
  summarizeReport,
} from '../src/index.js';
import {
  loadInputs,
  provenanceFor,
  resolveInputFiles,
} from '../src/input/load.js';
import { buildLoadedRun, type LoadedRun } from '../src/loaded-run.js';
import * as runModule from '../src/run.js';
import { generateReportFromResolved } from '../src/run.js';
import { CLIENT_SCRIPT } from '../src/render/client-bundle.js';
import {
  applyReportSize,
  renderAnalysisView,
  REPORT_BYTES_MARKER,
} from '../src/render/details.js';
import { renderReportView } from '../src/render/report.js';
import { PRINT_SCRIPT } from '../src/render/print-script.js';
import { createTranslator } from '../src/render/i18n.js';
import { escapeHtml } from '../src/render/escape.js';
import { exactSizeLabel } from '../src/render/format.js';
import * as htmlModule from '../src/render/html.js';
import { renderHtml, renderRun } from '../src/render/html.js';
import { renderTrendsView } from '../src/render/trends.js';
import { projectSummary } from './baseline-helpers.js';
import { writeChunkMessages } from './chunk-fixtures.js';
import { fixturePath, messagesFixture } from './fixtures.js';
import { legacyEnvelopes, parseFile } from './render-helpers.js';
import { writeAttachmentReport } from './attachments.js';

vi.mock('../src/render/html.js', { spy: true });
vi.mock('../src/render/report.js', { spy: true });
vi.mock('../src/render/details.js', { spy: true });
vi.mock('../src/render/trends.js', { spy: true });

interface ChunkRenderResult {
  chunks: string[];
  bytes: number;
}

interface ChunkReportResult extends ChunkRenderResult {
  summary: Awaited<ReturnType<typeof summarizeReport>>;
  skippedAttachments: number;
  inputFiles: number;
  inputBytes: number;
  history?: HistoryRun[];
}

type RenderRunChunksFn = (
  run: LoadedRun,
  options?: Parameters<typeof renderRun>[1],
) => Promise<ChunkRenderResult> | ChunkRenderResult;

type GenerateChunksFn = (
  resolved: Awaited<ReturnType<typeof resolveInputFiles>>,
  options?: Parameters<typeof generateReportFromResolved>[1],
) => Promise<ChunkReportResult>;

type InlineScriptHashesFn = (scripts: Iterable<string>) => string[];

function exportedFunction(namespace: object, name: string): unknown {
  const value = (namespace as unknown as Record<string, unknown>)[name];
  if (typeof value !== 'function') {
    throw new TypeError(`expected ${name} to be exported as a function`);
  }
  return value;
}

function renderRunChunks(
  run: LoadedRun,
  options?: Parameters<typeof renderRun>[1],
): Promise<ChunkRenderResult> {
  const fn = exportedFunction(
    htmlModule,
    'renderRunChunks',
  ) as RenderRunChunksFn;
  return Promise.resolve(fn(run, options));
}

function generateReportChunksFromResolved(
  resolved: Awaited<ReturnType<typeof resolveInputFiles>>,
  options?: Parameters<typeof generateReportFromResolved>[1],
): Promise<ChunkReportResult> {
  const fn = exportedFunction(
    runModule,
    'generateReportChunksFromResolved',
  ) as GenerateChunksFn;
  return Promise.resolve(fn(resolved, options));
}

function inlineScriptHashes(scripts: Iterable<string>): string[] {
  const fn = exportedFunction(
    htmlModule,
    'inlineScriptHashes',
  ) as InlineScriptHashesFn;
  return fn(scripts);
}

const FROZEN = new Date('2026-12-18T12:00:00.000Z');
const MIB = 1024 * 1024;
const en = createTranslator('en');
const tempDirs: string[] = [];

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(FROZEN);
});

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-chunks-'));
  tempDirs.push(dir);
  return dir;
}

async function loadedRunFor(
  file: string,
  baseline?: BaselineSummary,
): Promise<LoadedRun> {
  const info = await stat(file);
  return buildLoadedRun(await parseFile(file), {
    inputFiles: 1,
    inputBytes: info.size,
    ...(baseline === undefined ? {} : { baseline }),
  });
}

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function chunkBytes(chunks: readonly string[]): number {
  return chunks.reduce(
    (sum, chunk) => sum + Buffer.byteLength(chunk, 'utf8'),
    0,
  );
}

function cspContent(html: string): string {
  return (
    /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(
      html,
    )?.[1] ?? ''
  );
}

function scriptHash(content: string): string {
  return `'sha256-${createHash('sha256').update(content, 'utf8').digest('base64')}'`;
}

function expectedDefaultCsp(): string {
  return `script-src ${scriptHash(CLIENT_SCRIPT)} ${scriptHash(PRINT_SCRIPT)};`;
}

function reportSizeRow(html: string): string | undefined {
  return new RegExp(
    `<dt>${escapeHtml(en.t('details.reportHtml'))}</dt><dd>([^<]*)</dd>`,
  ).exec(html)?.[1];
}

function markerRoundTrip(html: string): string {
  const pattern = new RegExp(
    `(<dt>${escapeHtml(en.t('details.reportHtml'))}</dt>)<dd>[^<]*</dd>`,
  );
  expect(html.match(new RegExp(pattern.source, 'g')) ?? []).toHaveLength(1);
  return html.replace(pattern, `$1${REPORT_BYTES_MARKER}`);
}

function assertNoSplitSurrogates(chunks: readonly string[]): void {
  for (let index = 0; index < chunks.length - 1; index += 1) {
    const last = chunks[index]?.slice(-1).codePointAt(0) ?? 0;
    const first = chunks[index + 1]?.codePointAt(0) ?? 0;
    expect(
      last >= 0xd800 && last <= 0xdbff && first >= 0xdc00 && first <= 0xdfff,
      `chunk ${index} splits a surrogate pair`,
    ).toBe(false);
  }
}

const optionMatrix = [
  {
    name: 'default',
    fixture: 'messages/screenshot.ndjson',
    sha256: 'b43f6e882a23bea54e3d962ddddde6b78efff6034aefefa3687e12dc58f573e8',
  },
  {
    name: 'static',
    fixture: 'messages/screenshot.ndjson',
    static: true,
    sha256: '425c0b88e102c7404dac047baf7ba6cc7a98e9f8d75edc07915d06124b2c550e',
  },
  {
    name: 'German locale',
    fixture: 'messages/screenshot.ndjson',
    locale: 'de',
    sha256: '8f3b2afb8386bce103bebef16a66dbe42402ddf299bdd6d75076a2743314ffb4',
  },
  {
    name: 'baseline',
    fixture: 'messages/screenshot.ndjson',
    baseline: true,
    sha256: '274ad4365b2baac88d6cea0254c2c5f2174988aa34e7386129efce86b24f1775',
  },
  {
    name: 'history and Trends',
    fixture: 'messages/screenshot.ndjson',
    history: true,
    sha256: '252687ec02ddbb38c7e4a768adc59b3053448f69a114f7edf23c1685a2c0ca13',
  },
  {
    name: 'attachments',
    fixture: 'messages/attachments-presentation.ndjson',
    sha256: '2d7436d71f839e87be117b276c044ccf2e87744c296671c3fb363c318fd00f50',
  },
  {
    name: 'empty run',
    fixture: 'messages/empty.ndjson',
    sha256: 'b276f7e8eb2f3bf4eac2a7fedf6b177288cb3a3a2c086f5841a8e5f01409e91a',
  },
  {
    name: 'static + locale',
    fixture: 'messages/screenshot.ndjson',
    static: true,
    locale: 'de',
    sha256: 'f7873cdb3e1b6f70db26f54f956f7c8453f3c7baca09a0f5a368af84804d79f9',
  },
  {
    name: 'baseline + history',
    fixture: 'messages/screenshot.ndjson',
    baseline: true,
    history: true,
    sha256: '99b4bf526cde59b9ad23ac924722d7332574ca7080ec3df31e220ae9bfbf77b0',
  },
  {
    name: 'static + attachments',
    fixture: 'messages/attachments-presentation.ndjson',
    static: true,
    sha256: 'b53174d4e2b1b7b71db870f824a94d12414a12e081e8b2a9b610540b2ce813d7',
  },
] as const;

describe('buffered chunk renderer', () => {
  it('keeps all option variants byte-identical to the pinned pre-change bytes', async () => {
    const history = await readHistory(fixturePath('history', 'two-runs.json'));
    const baseline = projectSummary(
      await summarizeReport(messagesFixture('screenshot.ndjson')),
    );

    for (const row of optionMatrix) {
      const file = messagesFixture(row.fixture.replace('messages/', ''));
      const needsBaseline = 'baseline' in row && row.baseline;
      const needsHistory = 'history' in row && row.history;
      const renderOptions = {
        title: 'Chunk parity',
        ...('static' in row && row.static ? { static: true } : {}),
        ...('locale' in row ? { locale: row.locale } : {}),
        ...(needsHistory ? { history } : {}),
        ...(needsBaseline ? { baseline } : {}),
      };
      const expected = await renderReport(file, renderOptions);

      expect(sha256(expected), row.name).toBe(row.sha256);

      const callOptions = {
        title: 'Chunk parity',
        ...('static' in row && row.static ? { static: true } : {}),
        ...('locale' in row ? { locale: row.locale } : {}),
        ...(needsHistory ? { history } : {}),
      };
      const run = await loadedRunFor(
        file,
        needsBaseline ? baseline : undefined,
      );
      const result = await renderRunChunks(run, callOptions);

      expect(result.chunks.length, row.name).toBeGreaterThan(1);
      expect(
        result.chunks.every((chunk) => typeof chunk === 'string'),
        row.name,
      ).toBe(true);
      expect(result.chunks.join(''), row.name).toBe(expected);
      expect(result.bytes, row.name).toBe(Buffer.byteLength(expected, 'utf8'));
      expect(chunkBytes(result.chunks), row.name).toBe(result.bytes);
      assertNoSplitSurrogates(result.chunks);
    }
  });

  it('returns the internal chunk result shape and joins to generateReport bytes once', async () => {
    const file = messagesFixture('screenshot.ndjson');
    const resolved = await resolveInputFiles(file);
    const chunksResult = await generateReportChunksFromResolved(resolved, {
      title: 'Chunk shape',
    });
    const generated = await generateReport(file, { title: 'Chunk shape' });
    const expected = await renderReport(file, { title: 'Chunk shape' });

    expect(chunksResult.chunks).toBeInstanceOf(Array);
    expect(chunksResult.chunks.length).toBeGreaterThan(1);
    expect(chunksResult.chunks.join('')).toBe(expected);
    expect(chunksResult.chunks.join('')).toBe(generated.html);
    expect(chunksResult.bytes).toBe(Buffer.byteLength(generated.html, 'utf8'));
    expect(chunkBytes(chunksResult.chunks)).toBe(chunksResult.bytes);
    expect(chunksResult.summary).toEqual(generated.summary);
    expect(chunksResult.skippedAttachments).toBe(generated.skippedAttachments);
    expect(chunksResult.inputFiles).toBe(generated.inputFiles);
    expect(chunksResult.inputBytes).toBe(generated.inputBytes);
    expect(chunksResult.history).toBeUndefined();
  });

  it('carries appended history and Trends chunks in the internal result', async () => {
    const file = messagesFixture('screenshot.ndjson');
    const history = await readHistory(fixturePath('history', 'two-runs.json'));
    const resolved = await resolveInputFiles(file);
    const chunksResult = await generateReportChunksFromResolved(resolved, {
      title: 'Chunk history shape',
      history,
    });
    const generated = await generateReport(file, {
      title: 'Chunk history shape',
      history,
    });

    expect(chunksResult.chunks.join('')).toBe(generated.html);
    expect(chunksResult.chunks.join('')).toContain('id="trends-view"');
    expect(chunksResult.history).toEqual(generated.history);
    expect(chunksResult.history).toHaveLength(3);
    expect(chunksResult.bytes).toBe(Buffer.byteLength(generated.html, 'utf8'));
  });

  it('orders named chunk producers and emits one complete chunk per feature', async () => {
    const file = messagesFixture('screenshot.ndjson');
    const history = await readHistory(fixturePath('history', 'two-runs.json'));
    const baseline = projectSummary(await summarizeReport(file));
    const run = await loadedRunFor(file, baseline);
    const result = await renderRunChunks(run, {
      title: 'Chunk producers',
      history,
    });
    const joined = result.chunks.join('');
    const has = (marker: string) =>
      result.chunks.some((chunk) => chunk.includes(marker));

    for (const marker of [
      '<!doctype html>',
      'class="topbar"',
      'id="tolkira-copy-live"',
      '<main>',
      'id="report-view"',
      'class="toolbar"',
      'id="tolkira-live"',
      'id="tolkira-search-note"',
      'id="incident"',
      'class="baselinePanel"',
      'data-triage',
      'id="feature-list"',
      '<details class="feature',
      'id="analysis-view"',
      'class="featureTable"',
      'class="tagTable"',
      'id="trends-view"',
      'class="trendsTable"',
      'id="tolkira-lightbox"',
      'id="tolkira-messages"',
      '</body>\n</html>',
    ]) {
      expect(has(marker), marker).toBe(true);
    }
    expect(joined.match(/<main\b/g) ?? []).toHaveLength(1);
    expect(
      result.chunks.some((chunk) => chunk.startsWith('<!doctype html>')),
    ).toBe(true);
    expect(result.chunks.at(-1)?.endsWith('</body>\n</html>')).toBe(true);
    assertNoSplitSurrogates(result.chunks);

    const oneFeatureRun = buildLoadedRun(
      await legacyEnvelopes('minimal.json', 'minimal'),
    );
    expect(oneFeatureRun.summary.counts.features).toBe(1);
    const oneFeatureResult = await renderRunChunks(oneFeatureRun, {
      title: 'One feature',
    });
    const featureChunks = oneFeatureResult.chunks.filter((chunk) =>
      chunk.includes('<details class="feature'),
    );
    expect(featureChunks).toHaveLength(1);
  });

  it('covers run hooks, source strips and the skipped-attachment notice chunks', async () => {
    const hooksRun = await loadedRunFor(
      messagesFixture('global-hooks-attachments.ndjson'),
    );
    const hooksResult = await renderRunChunks(hooksRun, {
      title: 'Run hooks',
    });
    expect(
      hooksResult.chunks.some((chunk) => chunk.includes('class="runHooks"')),
    ).toBe(true);

    const files = [
      messagesFixture('screenshot.ndjson'),
      fixturePath('legacy', 'happy.json'),
    ];
    const groups = await loadInputs(files);
    const provenance = provenanceFor(groups);
    const multiRun = buildLoadedRun(
      groups.flatMap((group) => group.envelopes),
      {
        provenance,
        skippedAttachments: groups.reduce(
          (sum, group) => sum + group.skippedAttachments,
          0,
        ),
        inputFiles: groups.length,
        inputBytes: groups.reduce((sum, group) => sum + group.bytes, 0),
      },
    );
    const multiResult = await renderRunChunks(multiRun, {
      title: 'Chunk sources',
    });
    expect(
      multiResult.chunks.some((chunk) => chunk.includes('class="sources"')),
    ).toBe(true);
    expect(multiResult.chunks.join('')).toBe(
      await renderRun(multiRun, { title: 'Chunk sources' }),
    );

    const dir = await tempDir();
    const skippedFile = await writeAttachmentReport(dir, [
      { name: 'missing', contentType: 'text/plain', path: 'missing.txt' },
    ]);
    const skippedResolved = await resolveInputFiles(skippedFile);
    const skipped = await generateReportChunksFromResolved(skippedResolved, {
      title: 'Skipped chunk',
    });
    expect(
      skipped.chunks.some((chunk) => chunk.includes('class="noticeShell"')),
    ).toBe(true);
    expect(skipped.skippedAttachments).toBe(1);
    expect(skipped.chunks.join('')).toBe(
      await renderReport(skippedFile, { title: 'Skipped chunk' }),
    );
  });

  it('builds no full view, body or html strings on the chunk path', async () => {
    const file = messagesFixture('screenshot.ndjson');
    const history = await readHistory(fixturePath('history', 'two-runs.json'));
    const run = await loadedRunFor(file);
    vi.clearAllMocks();

    const result = await renderRunChunks(run, {
      title: 'Chunk seam',
      history,
    });

    expect(result.chunks.join('')).toContain('id="trends-view"');
    expect(renderReportView).not.toHaveBeenCalled();
    expect(renderAnalysisView).not.toHaveBeenCalled();
    expect(renderTrendsView).not.toHaveBeenCalled();
    expect(applyReportSize).not.toHaveBeenCalled();
  });

  it('streams the chunk sequence without calling the string view or document builders', async () => {
    const file = messagesFixture('screenshot.ndjson');
    const envelopes = await parseFile(file);
    const history = await readHistory(fixturePath('history', 'two-runs.json'));
    const expected = await renderHtml(envelopes, {
      title: 'Stream chunks',
      history,
    });
    vi.clearAllMocks();

    const stream = Readable.from(envelopes).pipe(
      new CucumberHtmlStream({ title: 'Stream chunks', history }),
    );
    const outputChunks: string[] = [];
    for await (const chunk of stream) outputChunks.push(String(chunk));

    expect(outputChunks.length).toBeGreaterThan(1);
    expect(outputChunks.join('')).toBe(expected);
    expect(renderRun).not.toHaveBeenCalled();
    expect(renderReportView).not.toHaveBeenCalled();
    expect(renderAnalysisView).not.toHaveBeenCalled();
    expect(renderTrendsView).not.toHaveBeenCalled();
    expect(applyReportSize).not.toHaveBeenCalled();
  });

  it('keeps report-size fixed point, marker and UTF-8 boundaries across chunks', async () => {
    const dir = await tempDir();
    const high = String.fromCodePoint(0xd800);
    const low = String.fromCodePoint(0xdc00);
    const marker = REPORT_BYTES_MARKER;
    const file = await writeChunkMessages(dir, 'boundary-rich.ndjson', {
      featureName: `Feature 😀 ${high}\r\nname`,
      scenarioName: `Boundary ${marker} <script>alert("nope")</script> 😀 café 漢字 ${high}${low} ${high} ${low}\r\nsecond line`,
      attachments: [
        {
          body: `body ${marker} </script><script>alert(1)</script> 😀 café 漢字 ${low} ${high}\r\nline two`,
          fileName: `marker-${marker}-😀-${high}.txt`,
          mediaType: 'text/plain',
        },
      ],
    });
    const resolved = await resolveInputFiles(file);
    const result = await generateReportChunksFromResolved(resolved, {
      title: 'Boundary 😀',
    });
    const expected = await renderReport(file, { title: 'Boundary 😀' });
    const joined = result.chunks.join('');

    expect(joined).toBe(expected);
    expect(result.bytes).toBe(Buffer.byteLength(expected, 'utf8'));
    expect(chunkBytes(result.chunks)).toBe(result.bytes);
    expect(result.chunks.length).toBeGreaterThan(1);
    assertNoSplitSurrogates(result.chunks);
    expect(joined).toContain('\r\n');
    expect(joined).toContain(high);
    expect(joined).toContain(low);
    expect(joined).not.toContain(marker);
    expect(joined).toContain(escapeHtml(marker));
    expect(joined).not.toContain('<script>alert');
    expect(joined).toContain('&lt;script&gt;alert(');
    expect(joined).toContain(
      `<dt>${escapeHtml(en.t('details.reportHtml'))}</dt>`,
    );
    expect(reportSizeRow(joined)).toBe(
      escapeHtml(exactSizeLabel(result.bytes, en)),
    );
    expect(applyReportSize(markerRoundTrip(joined), en)).toBe(joined);
    expect(cspContent(joined)).toContain(expectedDefaultCsp());

    const second = await generateReportChunksFromResolved(resolved, {
      title: 'Boundary 😀',
    });
    expect(second.chunks).toEqual(result.chunks);

    const staticResult = await generateReportChunksFromResolved(resolved, {
      title: 'Boundary 😀',
      static: true,
    });
    const staticHtml = await renderReport(file, {
      title: 'Boundary 😀',
      static: true,
    });
    expect(staticResult.chunks.join('')).toBe(staticHtml);
    expect(staticHtml).not.toMatch(/<script\b/i);
    expect(cspContent(staticHtml)).toContain("script-src 'none';");
  });

  it('matches applyReportSize at digit and MiB fixed-point boundaries', async () => {
    const dir = await tempDir();
    let counter = 0;

    async function reportWithBody(bodyLength: number) {
      counter += 1;
      const file = await writeChunkMessages(dir, `size-${counter}.ndjson`, {
        scenarioName: 'Size boundary',
        attachments: [
          {
            body: 'x'.repeat(bodyLength),
            fileName: 'size.txt',
            mediaType: 'text/plain',
          },
        ],
      });
      const result = await generateReportChunksFromResolved(
        await resolveInputFiles(file),
        { title: 'Boundary size' },
      );
      return result;
    }

    const zero = await reportWithBody(0);

    function assertSizeResult(
      result: ChunkReportResult,
      target: number,
    ): string {
      const joined = result.chunks.join('');
      const label = reportSizeRow(joined) ?? '';
      const marker = `target ${target}`;

      expect(result.bytes, `${marker} chunk sum`).toBe(
        chunkBytes(result.chunks),
      );
      expect(result.bytes, `${marker} UTF-8`).toBe(
        Buffer.byteLength(joined, 'utf8'),
      );
      expect(label, `${marker} label`).toBe(
        escapeHtml(exactSizeLabel(result.bytes, en)),
      );
      expect(Number(/^\d+/.exec(label)?.[0]), `${marker} count`).toBe(
        result.bytes,
      );
      expect(applyReportSize(markerRoundTrip(joined), en), marker).toBe(joined);
      expect(joined, marker).not.toContain(REPORT_BYTES_MARKER);
      if (result.bytes >= MIB) {
        expect(label, `${marker} MB`).toMatch(/\(\d+\.\d\u00a0MB\)$/);
      } else {
        expect(label, `${marker} no MB`).not.toContain('MB');
      }
      return joined;
    }

    for (const target of [100_000, MIB]) {
      const checked = new Map<number, ChunkReportResult>();
      let bodyLength = Math.max(0, target - zero.bytes);
      let lastBytes = -1;
      for (let round = 0; round < 6; round += 1) {
        const result = await reportWithBody(bodyLength);
        checked.set(result.bytes, result);
        assertSizeResult(result, target);
        if (result.bytes === lastBytes) break;
        lastBytes = result.bytes;
        bodyLength = Math.max(0, bodyLength + (target - result.bytes));
      }
      for (const delta of [-1, 1]) {
        const neighborLength = Math.max(0, bodyLength + delta);
        const result = await reportWithBody(neighborLength);
        checked.set(result.bytes, result);
        assertSizeResult(result, target);
      }
      const sizes = [...checked.keys()];
      expect(
        sizes.some((size) => size < target),
        `target ${target} below boundary`,
      ).toBe(true);
      expect(
        sizes.some((size) => size > target),
        `target ${target} above boundary`,
      ).toBe(true);
    }
  });

  it('keeps string report and generateReport bytes equal to the chunk sequence', async () => {
    const file = messagesFixture('screenshot.ndjson');
    const history = await readHistory(fixturePath('history', 'two-runs.json'));
    const run = await loadedRunFor(file);
    const options = { title: 'Chunk string seam', history };
    const chunks = await renderRunChunks(run, options);
    const stringHtml = await renderRun(run, options);

    expect(chunks.chunks.join('')).toBe(stringHtml);
    expect(chunks.chunks.join('')).toBe(
      await renderReport(file, {
        title: 'Chunk string seam',
        history,
      }),
    );
  });
});

describe('CSP helper and report meta', () => {
  it('hashes exact inline script chunks in order, deduping and skipping non-JS types', () => {
    const js = (content: string, attributes = '') =>
      `<script${attributes}>${content}</script>`;
    const chunks = [
      js('{"type":"application/json"}', ' type="application/json"'),
      js('const a = 1;'),
      js('const a = 1;'),
      js('const b = 2;', ' type="module"'),
      js('const c = 3;', ' type="text/javascript"'),
      js('const d = 4;', ' type="application/javascript"'),
      js('const e = 5;', ' type="application/ld+json"'),
      js('const s = "<\\/script>";'),
    ];

    expect(inlineScriptHashes(chunks)).toEqual([
      scriptHash('const a = 1;'),
      scriptHash('const b = 2;'),
      scriptHash('const c = 3;'),
      scriptHash('const d = 4;'),
      scriptHash('const s = "<\\/script>";'),
    ]);
  });

  it('keeps CSP meta bytes, hash order and static none unchanged', async () => {
    const file = messagesFixture('screenshot.ndjson');
    const html = await renderReport(file, { title: 'CSP' });
    const staticHtml = await renderReport(file, {
      title: 'CSP',
      static: true,
    });

    expect(html.match(/<script\b/g) ?? []).toHaveLength(3);
    expect(cspContent(html)).toContain(expectedDefaultCsp());
    expect(cspContent(html)).not.toContain(scriptHash('{"a":1}'));
    expect(staticHtml).not.toMatch(/<script\b/i);
    expect(cspContent(staticHtml)).toContain("script-src 'none';");
  });

  it('prevents user script-like text from changing CSP hashes', async () => {
    const dir = await tempDir();
    const file = await writeChunkMessages(dir, 'csp.ndjson', {
      scenarioName:
        'Hostile </script><script>alert(1)</script> <script type="module">bad()</script>',
      attachments: [
        {
          body: '</script><script>alert(2)</script>',
          fileName: '<script>alert(3)</script>.txt',
          mediaType: 'text/plain',
        },
      ],
    });
    const html = await renderReport(file, { title: 'CSP hostile' });

    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;alert(');
    expect(cspContent(html)).toContain(expectedDefaultCsp());
    expect(html.match(/<script\b/g) ?? []).toHaveLength(3);
  });
});
