// Local visual-history dev tooling. Run `npm run build` first: reports are
// rendered with the built dist/cli.js and captures use the existing Playwright
// Chromium install. Nothing here runs from npm test, check, e2e or CI.
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const VISUAL_HISTORY_DIR = '.tmp/visual-history';
export const VISUAL_MATRIX_VERSION = '1';
export const VISUAL_MATRIX_DESCRIPTION = 'Deterministic visual gallery matrix';

export const GALLERY_USAGE = `Usage: npm run visual:gallery -- [options]

Build first: npm run build

Options:
  --tag <change>      Optional change label recorded in manifest.json and index.html.
  --compare <prev>    Compare captures against a previous same-engine/OS/platform run directory
                      (or a run name under .tmp/visual-history) and write diff.json plus
                      highlighted diffs/<capture-id>.png files.
  -h, --help          Show this help.

Output: .tmp/visual-history/<YYYY-MM-DD>-<sha7>[-<suffix>]/ (gitignored; never commit).`;

const REPORT_CAPTURE_ACTIONS = [{ type: 'waitForSelector', selector: 'h1' }];
const WAIT_H1 = REPORT_CAPTURE_ACTIONS;
const DEFAULT_VIEWPORT = { width: 1440, height: 900 };

export const VISUAL_MATRIX = {
  version: VISUAL_MATRIX_VERSION,
  description: VISUAL_MATRIX_DESCRIPTION,
  reports: [
    {
      id: 'demo',
      category: 'demo',
      title: 'Visual gallery demo',
      inputs: [
        'test/fixtures/legacy/failed.json',
        'test/fixtures/legacy/screenshot.json',
        'test/fixtures/messages/screenshot.ndjson',
      ],
      args: [],
    },
    {
      id: 'empty-statuses',
      category: 'empty-statuses',
      title: 'Visual gallery empty statuses',
      inputs: ['test/fixtures/messages/empty-statuses.ndjson'],
      args: [],
    },
    {
      id: 'tag',
      category: 'tag',
      title: 'Visual gallery tags',
      inputs: ['test/fixtures/messages/tags.ndjson'],
      args: [],
    },
    {
      id: 'baseline',
      category: 'baseline',
      title: 'Visual gallery baseline changes',
      inputs: ['test/fixtures/legacy/failed.json'],
      args: [],
      baselineInputs: ['test/fixtures/legacy/screenshot.json'],
    },
    {
      id: 'failed-log',
      category: 'failed-log',
      title: 'Visual gallery failed log',
      inputs: ['test/fixtures/messages/attachments-presentation.ndjson'],
      args: [],
    },
    {
      id: 'static',
      category: 'static',
      title: 'Visual gallery static',
      inputs: ['test/fixtures/messages/screenshot.ndjson'],
      args: ['--static'],
    },
  ],
  captures: [
    {
      id: 'demo-default',
      reportId: 'demo',
      state: 'default',
      viewport: DEFAULT_VIEWPORT,
      colorScheme: 'light',
      media: 'screen',
      actions: WAIT_H1,
      repro: 'Open the demo report and capture the default 1440x900 view.',
      png: 'captures/demo-default.png',
    },
    {
      id: 'demo-failed-off',
      reportId: 'demo',
      state: 'failed-off',
      viewport: DEFAULT_VIEWPORT,
      colorScheme: 'light',
      media: 'screen',
      actions: [
        ...WAIT_H1,
        {
          type: 'click',
          selector: 'button.filter[data-filter-status="failed"]',
        },
        {
          type: 'waitForSelector',
          selector:
            'button.filter[data-filter-status="failed"][aria-pressed="false"]',
        },
      ],
      repro:
        'Click the failed filter chip (data-filter-status=failed) to hide failed rows.',
      png: 'captures/demo-failed-off.png',
    },
    {
      id: 'demo-preset',
      reportId: 'demo',
      state: 'preset',
      viewport: DEFAULT_VIEWPORT,
      colorScheme: 'light',
      media: 'screen',
      actions: [
        ...WAIT_H1,
        { type: 'click', selector: 'button[data-filter-preset="failed"]' },
        {
          type: 'waitForSelector',
          selector: 'button[data-filter-preset="failed"][aria-pressed="true"]',
        },
      ],
      repro: 'Activate the failed-only preset (data-filter-preset=failed).',
      png: 'captures/demo-preset.png',
    },
    {
      id: 'demo-search-hit',
      reportId: 'demo',
      state: 'search-hit',
      viewport: DEFAULT_VIEWPORT,
      colorScheme: 'light',
      media: 'screen',
      actions: [
        ...WAIT_H1,
        { type: 'fill', selector: 'input[data-search]', value: 'Fred' },
      ],
      repro:
        'Fill the search box (data-search) with Fred to show matching scenarios.',
      png: 'captures/demo-search-hit.png',
    },
    {
      id: 'demo-search-no-match',
      reportId: 'demo',
      state: 'search-no-match',
      viewport: DEFAULT_VIEWPORT,
      colorScheme: 'light',
      media: 'screen',
      actions: [
        ...WAIT_H1,
        {
          type: 'fill',
          selector: 'input[data-search]',
          value: 'zzzz-no-match',
        },
        { type: 'waitForSelector', selector: '#empty-results' },
      ],
      repro:
        'Fill the search box (data-search) with zzzz-no-match to show the empty state.',
      png: 'captures/demo-search-no-match.png',
    },
    {
      id: 'demo-dark',
      reportId: 'demo',
      state: 'dark',
      viewport: DEFAULT_VIEWPORT,
      colorScheme: 'dark',
      media: 'screen',
      actions: WAIT_H1,
      repro: 'Emulate prefers-color-scheme: dark and capture the demo report.',
      png: 'captures/demo-dark.png',
    },
    {
      id: 'demo-details',
      reportId: 'demo',
      state: 'details',
      viewport: DEFAULT_VIEWPORT,
      colorScheme: 'light',
      media: 'screen',
      actions: [
        ...WAIT_H1,
        { type: 'click', selector: '#view-analysis' },
        { type: 'waitForSelector', selector: '#analysis-view h1' },
      ],
      repro:
        'Open the Details tab (button[data-view=analysis]) and wait for the Run details heading.',
      png: 'captures/demo-details.png',
    },
    {
      id: 'demo-lightbox',
      reportId: 'demo',
      state: 'lightbox',
      viewport: DEFAULT_VIEWPORT,
      colorScheme: 'light',
      media: 'screen',
      actions: [
        ...WAIT_H1,
        { type: 'click', selector: '.shotButton' },
        { type: 'waitForSelector', selector: '#tolkira-lightbox' },
      ],
      repro:
        'Open the attachment lightbox from .shotButton and wait for #tolkira-lightbox.',
      png: 'captures/demo-lightbox.png',
    },
    {
      id: 'demo-mobile-390',
      reportId: 'demo',
      state: 'mobile-390',
      viewport: { width: 390, height: 844 },
      colorScheme: 'light',
      media: 'screen',
      actions: WAIT_H1,
      repro: 'Set viewport 390x844 and capture the mobile layout.',
      png: 'captures/demo-mobile-390.png',
    },
    {
      id: 'demo-mobile-320-zoom',
      reportId: 'demo',
      state: 'mobile-320-zoom',
      viewport: { width: 320, height: 700 },
      colorScheme: 'light',
      media: 'screen',
      actions: [...WAIT_H1, { type: 'setRootFontSize', value: '32px' }],
      repro: 'Set viewport 320x700 at 200% text zoom (font-size: 32px).',
      png: 'captures/demo-mobile-320-zoom.png',
    },
    {
      id: 'demo-print',
      reportId: 'demo',
      state: 'print',
      viewport: { width: 794, height: 1123 },
      colorScheme: 'light',
      media: 'print',
      actions: WAIT_H1,
      repro: 'Emulate print media at 794x1123 and capture the print layout.',
      png: 'captures/demo-print.png',
    },
    {
      id: 'empty-statuses-default',
      reportId: 'empty-statuses',
      state: 'default',
      viewport: DEFAULT_VIEWPORT,
      colorScheme: 'light',
      media: 'screen',
      actions: WAIT_H1,
      repro: 'Open the empty-statuses report and capture the default view.',
      png: 'captures/empty-statuses-default.png',
    },
    {
      id: 'tag-default',
      reportId: 'tag',
      state: 'default',
      viewport: DEFAULT_VIEWPORT,
      colorScheme: 'light',
      media: 'screen',
      actions: WAIT_H1,
      repro: 'Open the tags report and capture the default view.',
      png: 'captures/tag-default.png',
    },
    {
      id: 'failed-log-default',
      reportId: 'failed-log',
      state: 'default',
      viewport: DEFAULT_VIEWPORT,
      colorScheme: 'light',
      media: 'screen',
      actions: WAIT_H1,
      repro:
        'Open the failed-log attachment report and capture the default view.',
      png: 'captures/failed-log-default.png',
    },
    {
      id: 'baseline-default',
      reportId: 'baseline',
      state: 'default',
      viewport: DEFAULT_VIEWPORT,
      colorScheme: 'light',
      media: 'screen',
      actions: WAIT_H1,
      repro:
        'Open the baseline comparison report showing one new failure and one fixed scenario.',
      png: 'captures/baseline-default.png',
    },
    {
      id: 'baseline-fixed',
      reportId: 'baseline',
      state: 'baseline-fixed',
      viewport: DEFAULT_VIEWPORT,
      colorScheme: 'light',
      media: 'screen',
      actions: [
        ...WAIT_H1,
        {
          type: 'selectOption',
          selector: 'select[data-change-filter]',
          value: 'fixed',
        },
        { type: 'waitForSelector', selector: '[data-change="fixed"]' },
      ],
      repro:
        'Select change=fixed via select[data-change-filter] to show fixed scenarios.',
      png: 'captures/baseline-fixed.png',
    },
    {
      id: 'static-default',
      reportId: 'static',
      state: 'static',
      viewport: DEFAULT_VIEWPORT,
      colorScheme: 'light',
      media: 'screen',
      actions: WAIT_H1,
      repro: 'Open the static no-JS report and capture the default view.',
      png: 'captures/static-default.png',
    },
  ],
};

export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function sanitizeTag(value) {
  if (typeof value !== 'string') return '';
  let cleaned = '';
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    const control = code < 32 || code === 127 || (code >= 128 && code <= 159);
    cleaned += control ? ' ' : character;
  }
  return cleaned.trim().replaceAll(/\s+/g, ' ');
}

export function sha256Hex(value) {
  return createHash('sha256').update(value).digest('hex');
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

export function formatLocalDate(date) {
  if (!(date instanceof Date)) throw new TypeError('Invalid date');
  if (Number.isNaN(date.getTime())) throw new TypeError('Invalid date');
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function normalizeSha7(sha) {
  if (typeof sha !== 'string') throw new TypeError('Invalid git SHA');
  if (!/^[0-9a-fA-F]{7,40}$/.test(sha)) {
    throw new Error(`Invalid git SHA: ${sha}`);
  }
  return sha.slice(0, 7).toLowerCase();
}

export function baseRunDirName({ date, sha }) {
  return `${formatLocalDate(date)}-${normalizeSha7(sha)}`;
}

export function nextRunDirName(baseName, existing) {
  const taken = new Set(existing);
  if (!taken.has(baseName)) return baseName;
  let sequence = 2;
  while (taken.has(`${baseName}-${sequence}`)) sequence += 1;
  return `${baseName}-${sequence}`;
}

export async function allocateRunDirectory({ historyRoot, date, sha }) {
  const baseName = baseRunDirName({ date, sha });
  await mkdir(historyRoot, { recursive: true });
  let sequence = 1;
  for (;;) {
    const name = sequence === 1 ? baseName : `${baseName}-${sequence}`;
    const runDir = path.join(historyRoot, name);
    try {
      await mkdir(runDir);
      return {
        baseName,
        name,
        suffix: sequence === 1 ? null : `-${sequence}`,
        sequence,
        runDir,
      };
    } catch (error) {
      if (error && typeof error === 'object' && error.code === 'EEXIST') {
        sequence += 1;
        continue;
      }
      throw error;
    }
  }
}

export function buildManifest(input) {
  const sha7 = normalizeSha7(input.sha);
  const date = formatLocalDate(input.date);
  return {
    schemaVersion: 1,
    sha: input.sha,
    sha7,
    branch: input.branch,
    dirty: input.dirty,
    tag: sanitizeTag(input.tag ?? ''),
    date,
    createdAt: input.createdAt,
    runDir: input.runDir,
    runName: input.runName,
    runBase: input.runBase,
    runSuffix: input.runSuffix,
    engine: input.engine,
    os: input.os,
    platform: input.platform,
    node: input.node,
    playwright: input.playwright,
    matrix: {
      version: input.matrix.version,
      description: input.matrix.description,
    },
    reports: input.reports,
    captures: input.captures,
  };
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isLatestPointer(value) {
  if (!isObject(value) || value.schemaVersion !== 1) return false;
  return [
    'runDir',
    'runName',
    'engine',
    'os',
    'platform',
    'sha',
    'sha7',
    'tag',
    'createdAt',
  ].every((key) => typeof value[key] === 'string');
}

const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const SAFE_PNG_BASENAME = /^[A-Za-z0-9_-][A-Za-z0-9._-]*\.png$/;
const SHA256_HEX = /^[0-9a-f]{64}$/;
const REPORT_CATEGORIES = new Set([
  'demo',
  'empty-statuses',
  'tag',
  'baseline',
  'failed-log',
  'static',
]);
const VISUAL_STATES = new Set([
  'default',
  'failed-off',
  'preset',
  'search-hit',
  'search-no-match',
  'baseline-fixed',
  'dark',
  'mobile-390',
  'mobile-320-zoom',
  'details',
  'lightbox',
  'print',
  'static',
]);
const COLOR_SCHEMES = new Set(['light', 'dark']);
const MEDIA_VALUES = new Set(['screen', 'print']);

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasControlOrBackslash(value) {
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    if (
      character === '\\' ||
      code < 32 ||
      code === 127 ||
      (code >= 128 && code <= 159)
    ) {
      return true;
    }
  }
  return false;
}

function isSafeSegment(value) {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 255 &&
    SAFE_SEGMENT.test(value) &&
    !value.includes('..') &&
    !value.endsWith('.')
  );
}

function isSafeRelativePath(value) {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > 1024 ||
    hasControlOrBackslash(value)
  ) {
    return false;
  }
  return value.split('/').every((segment) => isSafeSegment(segment));
}

function isSafePngPath(value, directory) {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > 260 ||
    hasControlOrBackslash(value)
  ) {
    return false;
  }
  const parts = value.split('/');
  if (parts.length !== 2 || parts[0] !== directory) return false;
  const basename = parts[1];
  return SAFE_PNG_BASENAME.test(basename) && !basename.includes('..');
}

function isCapturePngPath(value) {
  return isSafePngPath(value, 'captures');
}

function isDiffPngPath(value) {
  return isSafePngPath(value, 'diffs');
}

function isValidDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isParseableTimestamp(value) {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    Number.isFinite(Date.parse(value))
  );
}

function isInputHash(value) {
  return (
    isObject(value) &&
    isSafeRelativePath(value.path) &&
    typeof value.sha256 === 'string' &&
    SHA256_HEX.test(value.sha256) &&
    Number.isInteger(value.bytes) &&
    value.bytes >= 0
  );
}

function isCaptureAction(value) {
  return (
    isObject(value) &&
    isNonEmptyString(value.type) &&
    (value.selector === undefined || isNonEmptyString(value.selector)) &&
    (value.value === undefined || isNonEmptyString(value.value))
  );
}

function isManifestReport(value) {
  return (
    isObject(value) &&
    isSafeSegment(value.id) &&
    REPORT_CATEGORIES.has(value.category) &&
    isNonEmptyString(value.title) &&
    Array.isArray(value.args) &&
    value.args.every((arg) => typeof arg === 'string') &&
    Array.isArray(value.inputs) &&
    value.inputs.every(isInputHash) &&
    (value.baselineInputs === undefined ||
      (Array.isArray(value.baselineInputs) &&
        value.baselineInputs.every(isInputHash))) &&
    isObject(value.output) &&
    isSafeRelativePath(value.output.path) &&
    typeof value.output.sha256 === 'string' &&
    SHA256_HEX.test(value.output.sha256) &&
    Number.isInteger(value.output.bytes) &&
    value.output.bytes >= 0
  );
}

function isManifestCapture(value) {
  return (
    isObject(value) &&
    isSafeSegment(value.id) &&
    isSafeSegment(value.reportId) &&
    VISUAL_STATES.has(value.state) &&
    isObject(value.viewport) &&
    Number.isInteger(value.viewport.width) &&
    value.viewport.width > 0 &&
    Number.isInteger(value.viewport.height) &&
    value.viewport.height > 0 &&
    COLOR_SCHEMES.has(value.colorScheme) &&
    MEDIA_VALUES.has(value.media) &&
    Array.isArray(value.actions) &&
    value.actions.every(isCaptureAction) &&
    isNonEmptyString(value.repro) &&
    isCapturePngPath(value.png) &&
    typeof value.pngSha256 === 'string' &&
    SHA256_HEX.test(value.pngSha256) &&
    Number.isInteger(value.pngBytes) &&
    value.pngBytes >= 0
  );
}

function isRunManifest(value) {
  if (!isObject(value) || value.schemaVersion !== 1) return false;
  if (
    typeof value.sha !== 'string' ||
    !/^[0-9a-fA-F]{7,40}$/.test(value.sha) ||
    typeof value.sha7 !== 'string' ||
    !/^[0-9a-f]{7}$/.test(value.sha7) ||
    value.sha7 !== value.sha.slice(0, 7).toLowerCase()
  ) {
    return false;
  }
  if (!isNonEmptyString(value.branch) || typeof value.dirty !== 'boolean') {
    return false;
  }
  if (typeof value.tag !== 'string') return false;
  if (!isValidDateOnly(value.date) || !isParseableTimestamp(value.createdAt)) {
    return false;
  }
  if (
    !isSafeSegment(value.runName) ||
    !isSafeSegment(value.runBase) ||
    value.runDir !== `${VISUAL_HISTORY_DIR}/${value.runName}`
  ) {
    return false;
  }
  if (
    value.runSuffix !== null &&
    (typeof value.runSuffix !== 'string' || !/^-\d+$/.test(value.runSuffix))
  ) {
    return false;
  }
  for (const key of ['engine', 'os', 'platform', 'node', 'playwright']) {
    if (!isNonEmptyString(value[key])) return false;
  }
  if (
    !isObject(value.matrix) ||
    !isNonEmptyString(value.matrix.version) ||
    typeof value.matrix.description !== 'string'
  ) {
    return false;
  }
  return (
    Array.isArray(value.reports) &&
    value.reports.every(isManifestReport) &&
    Array.isArray(value.captures) &&
    value.captures.every(isManifestCapture)
  );
}

function isInsideRoot(root, target) {
  const relative = path.relative(root, target);
  return (
    relative.length > 0 &&
    relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  );
}

async function resolveContainedFile(runDir, relativePath) {
  if (!isSafeRelativePath(relativePath)) {
    throw new Error(`Unsafe run file path: ${String(relativePath)}`);
  }
  const runDirAbs = path.resolve(runDir);
  const rootReal = await realpath(runDirAbs);
  const targetAbs = path.resolve(runDirAbs, ...relativePath.split('/'));
  if (!isInsideRoot(runDirAbs, targetAbs)) {
    throw new Error(`Run file path escapes run directory: ${relativePath}`);
  }
  const targetReal = await realpath(targetAbs);
  if (!isInsideRoot(rootReal, targetReal)) {
    throw new Error(`Run file path escapes run directory: ${relativePath}`);
  }
  return targetReal;
}

async function assertCapturesContained(runDir, manifest) {
  for (const capture of manifest.captures) {
    if (!isCapturePngPath(capture.png)) {
      throw new Error(`Unsafe capture path: ${capture.png}`);
    }
    try {
      await resolveContainedFile(runDir, capture.png);
    } catch (error) {
      const code = error && typeof error === 'object' ? error.code : undefined;
      if (code === 'ENOENT' || code === 'ENOTDIR') continue;
      throw error;
    }
  }
}

export async function readLatestPointer(historyRoot) {
  try {
    const text = await readFile(path.join(historyRoot, 'latest.json'), 'utf8');
    const parsed = JSON.parse(text);
    return isLatestPointer(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function writeLatestPointer(historyRoot, manifest) {
  const pointer = {
    schemaVersion: 1,
    runDir: manifest.runDir,
    runName: manifest.runName,
    engine: manifest.engine,
    os: manifest.os,
    platform: manifest.platform,
    sha: manifest.sha,
    sha7: manifest.sha7,
    tag: manifest.tag,
    createdAt: manifest.createdAt,
  };
  await mkdir(historyRoot, { recursive: true });
  const target = path.join(historyRoot, 'latest.json');
  const temporary = path.join(
    historyRoot,
    `.latest.json-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}.tmp`,
  );
  try {
    await writeFile(temporary, `${JSON.stringify(pointer, null, 2)}\n`, 'utf8');
    await rename(temporary, target);
  } catch (error) {
    await rm(temporary, { force: true }).catch(() => undefined);
    throw error;
  }
  return pointer;
}

export async function finalizeGalleryRun({
  historyRoot,
  runDir,
  manifest,
  indexHtml,
}) {
  await writeFile(
    path.join(runDir, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8',
  );
  await writeFile(path.join(runDir, 'index.html'), indexHtml, 'utf8');
  return writeLatestPointer(historyRoot, manifest);
}

export function selectPreviousRun({ runs, current }) {
  const candidates = runs
    .filter((run) => isRunManifest(run))
    .filter(
      (run) =>
        run.runDir !== current.runDir &&
        run.engine === current.engine &&
        run.os === current.os &&
        run.platform === current.platform,
    )
    .map((run) => ({ run, time: Date.parse(run.createdAt) }))
    .filter((candidate) => Number.isFinite(candidate.time));
  if (candidates.length === 0) return null;
  candidates.sort((left, right) => {
    if (right.time !== left.time) return right.time - left.time;
    if (left.run.runName < right.run.runName) return 1;
    if (left.run.runName > right.run.runName) return -1;
    return 0;
  });
  return candidates[0]?.run ?? null;
}

export async function findPreviousRun({ historyRoot, current }) {
  let entries;
  try {
    entries = await readdir(historyRoot, { withFileTypes: true });
  } catch (error) {
    if (error && typeof error === 'object' && error.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
  const runs = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.isSymbolicLink()) continue;
    if (!isSafeSegment(entry.name)) continue;
    const entryDir = path.join(historyRoot, entry.name);
    try {
      const manifestPath = await resolveContainedFile(
        entryDir,
        'manifest.json',
      );
      const text = await readFile(manifestPath, 'utf8');
      const parsed = JSON.parse(text);
      if (!isRunManifest(parsed)) continue;
      if (parsed.runName !== entry.name) continue;
      await assertCapturesContained(entryDir, parsed);
      runs.push(parsed);
    } catch {
      continue;
    }
  }
  return selectPreviousRun({ runs, current });
}

export function validateComparePair(current, previous) {
  if (current.engine !== previous.engine) {
    throw new Error(
      `Cannot compare runs with different engine values: ${current.engine} vs ${previous.engine}`,
    );
  }
  if (current.os !== previous.os) {
    throw new Error(
      `Cannot compare runs with different OS values: ${current.os} vs ${previous.os}`,
    );
  }
  if (current.platform !== previous.platform) {
    throw new Error(
      `Cannot compare runs with different platform values: ${current.platform} vs ${previous.platform}`,
    );
  }
}

export function summarizeDiff({ width, height, changedPixels, bbox }) {
  if (!Number.isInteger(width) || width <= 0) {
    throw new Error('Diff width must be a positive integer');
  }
  if (!Number.isInteger(height) || height <= 0) {
    throw new Error('Diff height must be a positive integer');
  }
  const totalPixels = width * height;
  if (
    !Number.isInteger(changedPixels) ||
    changedPixels < 0 ||
    changedPixels > totalPixels
  ) {
    throw new Error(
      `Diff changedPixels must be an integer between 0 and ${totalPixels}`,
    );
  }
  return {
    width,
    height,
    totalPixels,
    changedPixels,
    changedPercent: (changedPixels / totalPixels) * 100,
    bbox,
  };
}

export function parseGalleryArgs(argv) {
  const options = { help: false, tag: null, compare: null };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--help' || argument === '-h') {
      options.help = true;
      continue;
    }
    if (argument === '--tag' || argument.startsWith('--tag=')) {
      const parsed = parseFlagValue(argv, index, '--tag');
      const cleaned = sanitizeTag(parsed.value);
      if (cleaned.length === 0) {
        throw new Error('--tag requires a non-empty value');
      }
      options.tag = cleaned;
      index = parsed.index;
      continue;
    }
    if (argument === '--compare' || argument.startsWith('--compare=')) {
      const parsed = parseFlagValue(argv, index, '--compare');
      const cleaned = parsed.value.trim();
      if (cleaned.length === 0) {
        throw new Error('--compare requires a non-empty value');
      }
      options.compare = cleaned;
      index = parsed.index;
      continue;
    }
    throw new Error(`Unknown argument: ${argument}`);
  }
  return options;
}

function parseFlagValue(argv, index, flag) {
  const argument = argv[index] ?? '';
  let value;
  let nextIndex = index;
  if (argument === flag) {
    const next = argv[index + 1];
    if (
      next === undefined ||
      next.trim().length === 0 ||
      next.startsWith('--')
    ) {
      throw new Error(`${flag} requires a non-empty value`);
    }
    value = next;
    nextIndex = index + 1;
  } else {
    value = argument.slice(flag.length + 1);
    if (value.trim().length === 0 || value.startsWith('--')) {
      throw new Error(`${flag} requires a non-empty value`);
    }
  }
  return { value, index: nextIndex };
}

export function assertBuiltCli(cliPath) {
  let info;
  try {
    info = statSync(cliPath);
  } catch {
    throw new Error(
      `Built CLI is missing at ${cliPath}. Run "npm run build" first to create dist/cli.js.`,
    );
  }
  if (!info.isFile()) {
    throw new Error(
      `Built CLI is not a file at ${cliPath}. Run "npm run build" first to create dist/cli.js.`,
    );
  }
  return cliPath;
}

export function renderGalleryHtml({
  current,
  previous = null,
  compare = null,
}) {
  const safePrevious =
    previous !== null && isRunManifest(previous) ? previous : null;
  const previousCaptures = new Map(
    (safePrevious?.captures ?? []).map((capture) => [capture.id, capture]),
  );
  const compareCaptures = new Map(
    (compare?.captures ?? []).map((capture) => [capture.captureId, capture]),
  );
  const reportTitles = new Map(
    current.reports.map((report) => [report.id, report.title]),
  );
  function reportTable(label, manifest) {
    if (!manifest) return '';
    const rows = manifest.reports
      .map(
        (report) =>
          `<tr><td>${escapeHtml(report.id)}</td><td>${escapeHtml(report.category)}</td><td>${escapeHtml(report.title)}</td><td><code>${escapeHtml(report.args.join(' ') || '-')}</code></td><td><code>${escapeHtml(report.output.sha256)}</code><br>${escapeHtml(String(report.output.bytes))} B</td></tr>`,
      )
      .join('\n');
    return `<section class="panel"><h2>${escapeHtml(label)} reports <code>${escapeHtml(manifest.runName)}</code></h2><table><thead><tr><th>Id</th><th>Category</th><th>Title</th><th>Args</th><th>Output SHA-256</th></tr></thead><tbody>${rows}</tbody></table></section>`;
  }
  const captureSections = current.captures
    .map((capture) => {
      const previousCapture = previousCaptures.get(capture.id);
      const diff = compareCaptures.get(capture.id);
      const latestSource = isCapturePngPath(capture.png) ? capture.png : null;
      const previousSource =
        safePrevious && previousCapture && isCapturePngPath(previousCapture.png)
          ? `../${safePrevious.runName}/${previousCapture.png}`
          : null;
      const diffSource =
        diff && typeof diff.diffPng === 'string' && isDiffPngPath(diff.diffPng)
          ? diff.diffPng
          : null;
      const latestFigure = latestSource
        ? `<figure><figcaption>Latest <code>${escapeHtml(current.runName)}</code></figcaption><img src="${escapeHtml(latestSource)}" alt="Latest ${escapeHtml(capture.id)}"></figure>`
        : '';
      const previousFigure = previousSource
        ? `<figure><figcaption>Previous <code>${escapeHtml(safePrevious.runName)}</code></figcaption><img src="${escapeHtml(previousSource)}" alt="Previous ${escapeHtml(capture.id)}"></figure>`
        : '';
      const diffFigure = diffSource
        ? `<figure><figcaption>Diff (${escapeHtml(diff?.status ?? 'changed')})</figcaption><img src="${escapeHtml(diffSource)}" alt="Diff ${escapeHtml(capture.id)}"></figure>`
        : '';
      const diffSummary = diff?.summary
        ? `<p class="diffMeta">Diff: ${escapeHtml(String(diff.summary.changedPixels))} of ${escapeHtml(String(diff.summary.totalPixels))} pixels changed (${diff.summary.changedPercent.toFixed(2)}%)${diff.summary.bbox ? `, bbox x=${diff.summary.bbox.x} y=${diff.summary.bbox.y} ${diff.summary.bbox.width}x${diff.summary.bbox.height}` : ', no bounding box'}</p>`
        : diff
          ? `<p class="diffMeta">Diff status: ${escapeHtml(diff.status)}</p>`
          : '';
      const actions = capture.actions
        .map(
          (action) =>
            `${action.type}${action.selector ? ` ${action.selector}` : ''}${action.value !== undefined ? ` = ${action.value}` : ''}`,
        )
        .join('; ');
      return `<article class="capture" data-capture-id="${escapeHtml(capture.id)}">
<h3>${escapeHtml(capture.id)} <span class="state">${escapeHtml(capture.state)}</span></h3>
<p class="meta">Report: ${escapeHtml(capture.reportId)} — ${escapeHtml(reportTitles.get(capture.reportId) ?? capture.reportId)} · Viewport ${escapeHtml(String(capture.viewport.width))}x${escapeHtml(String(capture.viewport.height))} · Color scheme ${escapeHtml(capture.colorScheme)} · Media ${escapeHtml(capture.media)}</p>
<div class="shots">
${latestFigure}
${previousFigure}
${diffFigure}
</div>
<p><strong>Repro:</strong> ${escapeHtml(capture.repro)}</p>
<p class="meta">Actions: <code>${escapeHtml(actions)}</code><br>PNG: <code>${escapeHtml(capture.png)}</code> · <code>${escapeHtml(capture.pngSha256)}</code> · ${escapeHtml(String(capture.pngBytes))} B</p>
${diffSummary}
</article>`;
    })
    .join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Visual gallery ${escapeHtml(current.runName)}</title>
<style>
:root { color-scheme: light; font-family: system-ui, sans-serif; }
body { margin: 0; padding: 1.5rem; color: #1d2430; background: #f4f1ea; line-height: 1.45; }
header, .panel, .capture { max-width: 1200px; margin: 0 auto 1.25rem; }
header { background: #fff; border: 1px solid #c9c3b6; border-radius: 8px; padding: 1rem 1.25rem; }
h1 { margin: 0 0 .5rem; font-size: 1.5rem; }
h2 { margin: 0 0 .75rem; font-size: 1.15rem; }
h3 { margin: 0 0 .5rem; font-size: 1rem; }
.panel, .capture { background: #fff; border: 1px solid #c9c3b6; border-radius: 8px; padding: 1rem 1.25rem; }
.meta, figcaption { color: #596273; font-size: .8rem; }
.state { display: inline-block; margin-left: .5rem; padding: .1rem .45rem; border-radius: 999px; background: #e8e2d5; font-size: .75rem; }
.shots { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; margin: .75rem 0; }
figure { margin: 0; }
figure img { display: block; width: 100%; height: auto; border: 1px solid #c9c3b6; border-radius: 4px; background: #fff; }
code { font-family: ui-monospace, monospace; font-size: .78rem; overflow-wrap: anywhere; }
table { width: 100%; border-collapse: collapse; font-size: .8rem; }
th, td { padding: .4rem .5rem; border-top: 1px solid #e2ddd2; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
.diffMeta { margin: .5rem 0 0; font-size: .8rem; color: #596273; }
</style>
</head>
<body>
<header>
<h1>Visual history gallery</h1>
<p>Latest run <code>${escapeHtml(current.runName)}</code> · tag <code>${escapeHtml(current.tag)}</code> · ${escapeHtml(current.sha7)} · ${escapeHtml(current.engine)} · ${escapeHtml(current.os)} · ${escapeHtml(current.platform)}</p>
${safePrevious ? `<p>Previous run <code>${escapeHtml(safePrevious.runName)}</code> · tag <code>${escapeHtml(safePrevious.tag)}</code> · ${escapeHtml(safePrevious.sha7)} · ${escapeHtml(safePrevious.engine)} · ${escapeHtml(safePrevious.os)} · ${escapeHtml(safePrevious.platform)}</p>` : '<p>No previous same-engine/OS run.</p>'}
${compare ? `<p>Explicit diff against <code>${escapeHtml(compare.previousRun)}</code> (same engine/OS/platform).</p>` : ''}
</header>
${reportTable('Current', current)}
${reportTable('Previous', safePrevious)}
<main>
<h2>Captures</h2>
${captureSections}
</main>
</body>
</html>
`;
}

function isDirectRun() {
  if (process.argv[1] === undefined) return false;
  try {
    return (
      realpathSync(path.resolve(process.argv[1])) ===
      realpathSync(fileURLToPath(import.meta.url))
    );
  } catch {
    return false;
  }
}

async function runCli(cliPath, args, cwd) {
  try {
    const result = await execFileAsync(process.execPath, [cliPath, ...args], {
      cwd,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    return { stdout: result.stdout ?? '' };
  } catch (error) {
    const stderr =
      error && typeof error === 'object' && typeof error.stderr === 'string'
        ? error.stderr.trim()
        : '';
    const message =
      stderr || (error instanceof Error ? error.message : String(error));
    throw new Error(`Built CLI failed: ${message}`, { cause: error });
  }
}

function applyScenarioStatus(document, index, status) {
  const feature = Array.isArray(document) ? document[0] : document;
  const element = feature?.elements?.[index];
  if (!element) {
    throw new Error('Baseline fixture is missing the expected scenario');
  }
  for (const step of element.steps ?? []) {
    if (step && typeof step === 'object' && step.result) {
      step.result.status = status;
    }
  }
}

async function prepareBaselineFiles(report, repoRoot, tempDir) {
  const currentSource = path.join(repoRoot, report.inputs[0]);
  const baselineSource = path.join(repoRoot, report.baselineInputs[0]);
  const currentData = JSON.parse(readFileSync(currentSource, 'utf8'));
  const baselineData = JSON.parse(readFileSync(baselineSource, 'utf8'));
  applyScenarioStatus(currentData, 0, 'failed');
  applyScenarioStatus(baselineData, 1, 'failed');
  const currentFile = path.join(tempDir, 'baseline-current.json');
  const oldFile = path.join(tempDir, 'baseline-old.json');
  await writeFile(
    currentFile,
    `${JSON.stringify(currentData, null, 2)}\n`,
    'utf8',
  );
  await writeFile(
    oldFile,
    `${JSON.stringify(baselineData, null, 2)}\n`,
    'utf8',
  );
  return { currentFile, oldFile };
}

async function generateReport({
  report,
  repoRoot,
  cliPath,
  outputPath,
  tempDir,
}) {
  await mkdir(path.dirname(outputPath), { recursive: true });
  if (report.category === 'baseline') {
    const { currentFile, oldFile } = await prepareBaselineFiles(
      report,
      repoRoot,
      tempDir,
    );
    const baseline = await runCli(cliPath, [oldFile, '--json'], repoRoot);
    const baselineFile = path.join(tempDir, 'baseline-summary.json');
    await writeFile(baselineFile, baseline.stdout, 'utf8');
    await runCli(
      cliPath,
      [
        currentFile,
        '--out',
        outputPath,
        '--title',
        report.title,
        '--baseline',
        baselineFile,
        ...report.args,
      ],
      repoRoot,
    );
    return;
  }
  const inputs = report.inputs.map((input) => path.join(repoRoot, input));
  await runCli(
    cliPath,
    [...inputs, '--out', outputPath, '--title', report.title, ...report.args],
    repoRoot,
  );
}

async function hashInput(repoRoot, relativePath) {
  const bytes = await readFile(path.join(repoRoot, relativePath));
  return {
    path: relativePath,
    sha256: sha256Hex(bytes),
    bytes: bytes.length,
  };
}

async function generateReports({ repoRoot, cliPath, reports, tempDir }) {
  const reportDir = path.join(tempDir, 'reports');
  await mkdir(reportDir, { recursive: true });
  const files = new Map();
  const manifestReports = [];
  for (const report of reports) {
    const outputPath = path.join(reportDir, `${report.id}.html`);
    await generateReport({ report, repoRoot, cliPath, outputPath, tempDir });
    const outputBytes = await readFile(outputPath);
    files.set(report.id, outputPath);
    const manifestReport = {
      id: report.id,
      category: report.category,
      title: report.title,
      args: [...report.args],
      inputs: await Promise.all(
        report.inputs.map((input) => hashInput(repoRoot, input)),
      ),
      ...(report.baselineInputs
        ? {
            baselineInputs: await Promise.all(
              report.baselineInputs.map((input) => hashInput(repoRoot, input)),
            ),
          }
        : {}),
      output: {
        path: `reports/${report.id}.html`,
        sha256: sha256Hex(outputBytes),
        bytes: outputBytes.length,
      },
    };
    manifestReports.push(manifestReport);
  }
  return { files, manifestReports };
}

function requireSelector(action) {
  if (typeof action.selector !== 'string' || action.selector.length === 0) {
    throw new Error(`Visual action ${action.type} needs a selector`);
  }
  return action.selector;
}

async function runCaptureActions(page, actions) {
  for (const action of actions) {
    if (action.type === 'waitForSelector') {
      await page
        .locator(requireSelector(action))
        .first()
        .waitFor({ state: 'visible', timeout: 20_000 });
    } else if (action.type === 'click') {
      await page.locator(requireSelector(action)).first().click();
    } else if (action.type === 'fill') {
      if (typeof action.value !== 'string' || action.value.length === 0) {
        throw new Error('Visual fill action needs a value');
      }
      await page.locator(requireSelector(action)).first().fill(action.value);
    } else if (action.type === 'selectOption') {
      if (typeof action.value !== 'string' || action.value.length === 0) {
        throw new Error('Visual selectOption action needs a value');
      }
      await page
        .locator(requireSelector(action))
        .first()
        .selectOption(action.value);
    } else if (action.type === 'setRootFontSize') {
      const value = action.value ?? '';
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = size;
      }, value);
    } else {
      throw new Error(`Unknown visual action type: ${action.type}`);
    }
  }
}

async function waitForImages(page) {
  await page.evaluate(() =>
    Promise.all(
      Array.from(document.images, (image) => {
        image.loading = 'eager';
        return image.decode().catch(() => undefined);
      }),
    ),
  );
}

async function captureMatrix({
  chromium,
  reports,
  reportFiles,
  captures,
  runDirAbs,
}) {
  const reportById = new Map(reports.map((report) => [report.id, report]));
  const browser = await chromium.launch();
  try {
    const manifestCaptures = [];
    for (const capture of captures) {
      const report = reportById.get(capture.reportId);
      const reportPath = reportFiles.get(capture.reportId);
      if (!report || !reportPath) {
        throw new Error(`No generated report for capture ${capture.id}`);
      }
      const pngAbsPath = path.join(runDirAbs, capture.png);
      await mkdir(path.dirname(pngAbsPath), { recursive: true });
      const context = await browser.newContext({
        viewport: capture.viewport,
        colorScheme: capture.colorScheme,
        deviceScaleFactor: 1,
        locale: 'en-US',
      });
      try {
        const page = await context.newPage();
        await page.emulateMedia({
          media: capture.media,
          colorScheme: capture.colorScheme,
        });
        await page.goto(pathToFileURL(reportPath).href, {
          waitUntil: 'load',
        });
        await runCaptureActions(page, capture.actions);
        await waitForImages(page);
        await page.screenshot({
          path: pngAbsPath,
          animations: 'disabled',
          caret: 'hide',
        });
      } finally {
        await context.close();
      }
      const pngBytes = await readFile(pngAbsPath);
      manifestCaptures.push({
        ...capture,
        pngSha256: sha256Hex(pngBytes),
        pngBytes: pngBytes.length,
      });
    }
    return manifestCaptures;
  } finally {
    await browser.close();
  }
}

async function resolveCompareDirectory(value, repoRoot, historyRoot) {
  const candidates = [
    path.resolve(process.cwd(), value),
    path.resolve(repoRoot, value),
    path.join(historyRoot, value),
  ];
  for (const candidate of candidates) {
    try {
      const info = await stat(candidate);
      if (info.isDirectory()) return candidate;
    } catch {
      continue;
    }
  }
  throw new Error(`Compare run directory not found: ${value}`);
}

export async function readRunManifest(runDir) {
  let text;
  try {
    const manifestPath = await resolveContainedFile(runDir, 'manifest.json');
    text = await readFile(manifestPath, 'utf8');
  } catch {
    throw new Error(
      `Compare run directory has no readable manifest.json: ${runDir}`,
    );
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(
      `Compare run directory has an invalid manifest.json: ${runDir}`,
    );
  }
  if (!isRunManifest(parsed)) {
    throw new Error(
      `Compare run directory has an invalid manifest.json: ${runDir}`,
    );
  }
  try {
    await assertCapturesContained(runDir, parsed);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Compare run directory has an invalid manifest.json: ${runDir} (${detail})`,
      { cause: error },
    );
  }
  return parsed;
}

function pngDataUrl(bytes) {
  return `data:image/png;base64,${bytes.toString('base64')}`;
}

async function compareRuns({
  chromium,
  currentManifest,
  previousManifest,
  currentRunDirAbs,
  previousRunDirAbs,
}) {
  const previousById = new Map(
    previousManifest.captures.map((capture) => [capture.id, capture]),
  );
  const currentById = new Map(
    currentManifest.captures.map((capture) => [capture.id, capture]),
  );
  const orderedIds = [
    ...currentManifest.captures.map((capture) => capture.id),
    ...previousManifest.captures
      .filter((capture) => !currentById.has(capture.id))
      .map((capture) => capture.id),
  ];
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const results = [];
    for (const captureId of orderedIds) {
      const latest = currentById.get(captureId);
      const previous = previousById.get(captureId);
      if (!latest) {
        results.push({
          captureId,
          reportId: previous.reportId,
          state: previous.state,
          status: 'missing-latest',
          summary: null,
          diffPng: null,
        });
        continue;
      }
      if (!previous) {
        results.push({
          captureId,
          reportId: latest.reportId,
          state: latest.state,
          status: 'missing-previous',
          summary: null,
          diffPng: null,
        });
        continue;
      }
      let latestBytes;
      let previousBytes;
      try {
        latestBytes = await readFile(
          await resolveContainedFile(currentRunDirAbs, latest.png),
        );
      } catch {
        results.push({
          captureId,
          reportId: latest.reportId,
          state: latest.state,
          status: 'missing-latest',
          summary: null,
          diffPng: null,
        });
        continue;
      }
      try {
        previousBytes = await readFile(
          await resolveContainedFile(previousRunDirAbs, previous.png),
        );
      } catch {
        results.push({
          captureId,
          reportId: latest.reportId,
          state: latest.state,
          status: 'missing-previous',
          summary: null,
          diffPng: null,
        });
        continue;
      }
      const comparison = await page.evaluate(
        async ({ latestSrc, previousSrc }) => {
          function loadImage(src) {
            return new Promise((resolve, reject) => {
              const image = new Image();
              image.addEventListener('load', () => resolve(image), {
                once: true,
              });
              image.addEventListener(
                'error',
                () => reject(new Error('Failed to load PNG')),
                { once: true },
              );
              image.src = src;
            });
          }
          const [latestImage, previousImage] = await Promise.all([
            loadImage(latestSrc),
            loadImage(previousSrc),
          ]);
          const width = latestImage.naturalWidth;
          const height = latestImage.naturalHeight;
          if (
            width !== previousImage.naturalWidth ||
            height !== previousImage.naturalHeight
          ) {
            return { sizeMismatch: true };
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext('2d', {
            willReadFrequently: true,
          });
          if (!context) throw new Error('Canvas 2D context unavailable');
          context.drawImage(previousImage, 0, 0);
          const previousData = context.getImageData(0, 0, width, height).data;
          context.clearRect(0, 0, width, height);
          context.drawImage(latestImage, 0, 0);
          const latestData = context.getImageData(0, 0, width, height).data;
          const outputCanvas = document.createElement('canvas');
          outputCanvas.width = width;
          outputCanvas.height = height;
          const outputContext = outputCanvas.getContext('2d');
          if (!outputContext) throw new Error('Canvas 2D context unavailable');
          const outputImage = outputContext.createImageData(width, height);
          const outputData = outputImage.data;
          let changedPixels = 0;
          let minX = width;
          let minY = height;
          let maxX = -1;
          let maxY = -1;
          for (let y = 0; y < height; y += 1) {
            for (let x = 0; x < width; x += 1) {
              const index = (y * width + x) * 4;
              const changed =
                latestData[index] !== previousData[index] ||
                latestData[index + 1] !== previousData[index + 1] ||
                latestData[index + 2] !== previousData[index + 2] ||
                latestData[index + 3] !== previousData[index + 3];
              outputData[index + 3] = 255;
              if (changed) {
                changedPixels += 1;
                if (x < minX) minX = x;
                if (y < minY) minY = y;
                if (x > maxX) maxX = x;
                if (y > maxY) maxY = y;
                outputData[index] = 230;
                outputData[index + 1] = 0;
                outputData[index + 2] = 60;
              } else {
                const red = latestData[index] ?? 255;
                const green = latestData[index + 1] ?? 255;
                const blue = latestData[index + 2] ?? 255;
                const luminance = Math.round(
                  0.299 * red + 0.587 * green + 0.114 * blue,
                );
                const faded = 255 - Math.round((255 - luminance) * 0.18);
                outputData[index] = faded;
                outputData[index + 1] = faded;
                outputData[index + 2] = faded;
              }
            }
          }
          outputContext.putImageData(outputImage, 0, 0);
          return {
            sizeMismatch: false,
            width,
            height,
            changedPixels,
            bbox:
              changedPixels > 0
                ? {
                    x: minX,
                    y: minY,
                    width: maxX - minX + 1,
                    height: maxY - minY + 1,
                  }
                : null,
            diffDataUrl:
              changedPixels > 0 ? outputCanvas.toDataURL('image/png') : null,
          };
        },
        {
          latestSrc: pngDataUrl(latestBytes),
          previousSrc: pngDataUrl(previousBytes),
        },
      );
      if (comparison.sizeMismatch) {
        results.push({
          captureId,
          reportId: latest.reportId,
          state: latest.state,
          status: 'size-mismatch',
          summary: null,
          diffPng: null,
        });
        continue;
      }
      const summary = summarizeDiff({
        width: comparison.width,
        height: comparison.height,
        changedPixels: comparison.changedPixels,
        bbox: comparison.bbox,
      });
      if (summary.changedPixels === 0 || !comparison.diffDataUrl) {
        results.push({
          captureId,
          reportId: latest.reportId,
          state: latest.state,
          status: 'unchanged',
          summary,
          diffPng: null,
        });
        continue;
      }
      const safeId = captureId.replaceAll(/[^a-zA-Z0-9._-]/g, '_');
      const diffPng = `diffs/${safeId}.png`;
      const data = comparison.diffDataUrl.slice(
        comparison.diffDataUrl.indexOf(',') + 1,
      );
      await mkdir(path.join(currentRunDirAbs, 'diffs'), { recursive: true });
      await writeFile(
        path.join(currentRunDirAbs, diffPng),
        Buffer.from(data, 'base64'),
      );
      results.push({
        captureId,
        reportId: latest.reportId,
        state: latest.state,
        status: 'changed',
        summary,
        diffPng,
      });
    }
    const compareReport = {
      schemaVersion: 1,
      engine: currentManifest.engine,
      os: currentManifest.os,
      platform: currentManifest.platform,
      latestRun: currentManifest.runDir,
      previousRun: previousManifest.runDir,
      captures: results,
    };
    await writeFile(
      path.join(currentRunDirAbs, 'diff.json'),
      `${JSON.stringify(compareReport, null, 2)}\n`,
      'utf8',
    );
    return compareReport;
  } finally {
    await browser.close();
  }
}

function readGitState(repoRoot) {
  const git = (...args) =>
    execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' }).trim();
  const sha = git('rev-parse', 'HEAD');
  normalizeSha7(sha);
  let branch = 'HEAD';
  try {
    const current = git('rev-parse', '--abbrev-ref', 'HEAD');
    if (current.length > 0) branch = current;
  } catch {
    branch = 'HEAD';
  }
  const dirty = git('status', '--porcelain').length > 0;
  return { sha, branch, dirty };
}

function readPlaywrightVersion(repoRoot) {
  try {
    const raw = readFileSync(
      path.join(repoRoot, 'node_modules', 'playwright', 'package.json'),
      'utf8',
    );
    const parsed = JSON.parse(raw);
    return typeof parsed.version === 'string' ? parsed.version : 'unknown';
  } catch {
    return 'unknown';
  }
}

function hostFacts(repoRoot) {
  return {
    engine: 'chromium',
    os: `${os.version()} ${os.release()}`,
    platform: `${os.platform()} ${os.arch()}`,
    node: process.version,
    playwright: readPlaywrightVersion(repoRoot),
  };
}

async function main() {
  const options = parseGalleryArgs(process.argv.slice(2));
  if (options.help) {
    console.log(GALLERY_USAGE);
    return;
  }
  const repoRoot = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '..',
  );
  const cliPath = path.join(repoRoot, 'dist', 'cli.js');
  assertBuiltCli(cliPath);
  const gitState = readGitState(repoRoot);
  const host = hostFacts(repoRoot);
  const historyRoot = path.join(repoRoot, VISUAL_HISTORY_DIR);
  let compareTarget = null;
  if (options.compare !== null) {
    const compareDir = await resolveCompareDirectory(
      options.compare,
      repoRoot,
      historyRoot,
    );
    const compareManifest = await readRunManifest(compareDir);
    validateComparePair(
      {
        engine: host.engine,
        os: host.os,
        platform: host.platform,
        sha: gitState.sha,
        runDir: `${VISUAL_HISTORY_DIR}/pending`,
      },
      compareManifest,
    );
    compareTarget = { compareDir, compareManifest };
  }
  const tempDir = await mkdtemp(
    path.join(os.tmpdir(), 'tolkira-visual-gallery-'),
  );
  let allocation = null;
  let finalized = false;
  try {
    const runDate = new Date();
    allocation = await allocateRunDirectory({
      historyRoot,
      date: runDate,
      sha: gitState.sha,
    });
    const { files: reportFiles, manifestReports } = await generateReports({
      repoRoot,
      cliPath,
      reports: VISUAL_MATRIX.reports,
      tempDir,
    });
    const { chromium } = await import('playwright');
    const manifestCaptures = await captureMatrix({
      chromium,
      reports: VISUAL_MATRIX.reports,
      reportFiles,
      captures: VISUAL_MATRIX.captures,
      runDirAbs: allocation.runDir,
    });
    const manifest = buildManifest({
      sha: gitState.sha,
      branch: gitState.branch,
      dirty: gitState.dirty,
      tag: options.tag ?? '',
      date: runDate,
      createdAt: runDate.toISOString(),
      runDir: path.posix.join(VISUAL_HISTORY_DIR, allocation.name),
      runName: allocation.name,
      runBase: allocation.baseName,
      runSuffix: allocation.suffix,
      engine: host.engine,
      os: host.os,
      platform: host.platform,
      node: host.node,
      playwright: host.playwright,
      matrix: {
        version: VISUAL_MATRIX_VERSION,
        description: VISUAL_MATRIX_DESCRIPTION,
      },
      reports: manifestReports,
      captures: manifestCaptures,
    });
    let compareReport = null;
    if (compareTarget !== null) {
      validateComparePair(manifest, compareTarget.compareManifest);
      compareReport = await compareRuns({
        chromium,
        currentManifest: manifest,
        previousManifest: compareTarget.compareManifest,
        currentRunDirAbs: allocation.runDir,
        previousRunDirAbs: compareTarget.compareDir,
      });
    }
    const previous = await findPreviousRun({
      historyRoot,
      current: manifest,
    });
    const indexHtml = renderGalleryHtml({
      current: manifest,
      previous,
      compare: compareReport,
    });
    const pointer = await finalizeGalleryRun({
      historyRoot,
      runDir: allocation.runDir,
      manifest,
      indexHtml,
    });
    finalized = true;
    console.log(
      [
        `Visual gallery written to ${manifest.runDir}`,
        `Captures: ${manifest.captures.length}`,
        `Previous: ${previous ? previous.runDir : 'none'}`,
        ...(compareReport
          ? [`Compare: ${compareReport.previousRun} -> diff.json`]
          : []),
        `Latest pointer: ${VISUAL_HISTORY_DIR}/latest.json (${pointer.runName})`,
      ].join('\n'),
    );
  } catch (error) {
    if (allocation !== null && !finalized) {
      await rm(allocation.runDir, { recursive: true, force: true }).catch(
        () => undefined,
      );
    }
    throw error;
  } finally {
    await rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

if (isDirectRun()) {
  try {
    await main();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`visual-gallery: ${message}`);
    process.exitCode = 1;
  }
}
