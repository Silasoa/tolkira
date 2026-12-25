import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { afterEach, describe, expect, it } from 'vitest';
import { renderReport } from '../../src/index.js';
import { CLIENT_SCRIPT } from '../../src/render/client-bundle.js';
import { PRINT_SCRIPT } from '../../src/render/print-script.js';
import { BASELINE_CSS, REPORT_CSS } from '../../src/render/styles.js';
import {
  cleanupTempDirs,
  makeTempDir,
  mixedBaseline,
  mixedFeatures,
  styleBlock,
  writeLegacyRun,
  type BaselineSummary,
} from '../helpers/baseline-helpers.js';
import {
  javascriptScripts,
  scriptBlocks,
} from '../helpers/baseline-s4-helpers.js';

afterEach(cleanupTempDirs);

const CLIENT_SCRIPT_SHA256 =
  '68d10a207e1b519218acc68fcdc3234e4049cabaa4ae333872d3982451c45604';
const REPORT_CSS_SHA256 =
  '45e9071847cc5be5ada5ed7cf61b1623bb39ea8a5cbf7732ba9827f9cc25c492';
const BASELINE_CSS_CEILING = 6_000;
const BASELINE_SCRIPT_CEILING = 6_000;
const BASELINE_ASSETS_CEILING = 12_000;

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function scriptHash(content: string): string {
  return `'sha256-${createHash('sha256').update(content, 'utf8').digest('base64')}'`;
}

function cspContent(html: string): string {
  return (
    /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(
      html,
    )?.[1] ?? ''
  );
}

function toolbarOf(html: string): string {
  const start = html.indexOf('<div class="toolbar">');
  if (start < 0) return '';
  const live = html.indexOf('id="tolkira-live"', start);
  return html.slice(start, live > start ? live : html.length);
}

function escapeRegex(value: string): string {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function assertLabelsInOrder(toolbar: string, labels: readonly string[]): void {
  let previous = -1;
  for (const label of labels) {
    const pattern = new RegExp(
      `(?:>|aria-label=")${escapeRegex(label)}(?:<|")`,
    );
    const match = pattern.exec(toolbar);
    expect(match, `filter label: ${label}`).not.toBeNull();
    const index = match?.index ?? -1;
    expect(index, `${label} order`).toBeGreaterThan(previous);
    previous = index;
  }
}

async function mixedRun(): Promise<{
  file: string;
  baseline: BaselineSummary;
}> {
  const dir = await makeTempDir();
  return {
    file: await writeLegacyRun(dir, 'mixed.json', mixedFeatures()),
    baseline: mixedBaseline(),
  };
}

describe('baseline localisation catalog copy', () => {
  it('ships the required baseline list and filter keys in English and German', async () => {
    const en = JSON.parse(
      await readFile(
        new URL('../../src/i18n/locales/en.json', import.meta.url),
        'utf8',
      ),
    ) as Record<string, { message: string; description: string }>;
    const de = JSON.parse(
      await readFile(
        new URL('../../src/i18n/locales/de.json', import.meta.url),
        'utf8',
      ),
    ) as Record<string, string>;
    const required: Record<string, [string, string]> = {
      'baseline.newFailuresList': ['New failures', 'Neue Fehler'],
      'baseline.fixedList': ['Fixed', 'Behoben'],
      'baseline.filterLabel': ['Baseline change', 'Baseline-Änderung'],
      'baseline.filterAll': ['All', 'Alle'],
      'baseline.filterNewFailures': ['New failures', 'Neue Fehler'],
      'baseline.filterFixed': ['Fixed', 'Behoben'],
      'baseline.filterChanged': ['Changed', 'Geändert'],
    };

    for (const [key, [english, german]] of Object.entries(required)) {
      expect(en[key]?.message, `en: ${key}`).toBe(english);
      expect(
        en[key]?.description?.trim(),
        `en description: ${key}`,
      ).toBeTruthy();
      expect(de[key], `de: ${key}`).toBe(german);
    }
    expect(en['baseline.more']?.description).toContain(
      'new failures, fixed or not in this run',
    );
    expect(en['baseline.moreCapped']?.description).toContain(
      '50-entry JSON cap',
    );
    expect(en['baseline.moreCapped']?.description).toContain(
      'new failures, fixed or not in this run',
    );
  });
});

describe('baseline change filter control', () => {
  it('renders the localized filter labels in order only when a baseline exists', async () => {
    const { file, baseline } = await mixedRun();
    const plain = await renderReport(file, { title: 'Filter' });
    const compared = await renderReport(file, { title: 'Filter', baseline });
    const plainToolbar = toolbarOf(plain);
    const toolbar = toolbarOf(compared);

    expect(plainToolbar).not.toContain('Baseline change');
    expect(plainToolbar).not.toMatch(/>\s*All\s*</);
    expect(plainToolbar).not.toMatch(/>\s*New failures\s*</);
    expect(plainToolbar).not.toMatch(/>\s*Fixed\s*</);
    expect(plainToolbar).not.toMatch(/>\s*Changed\s*</);
    expect(toolbar).toContain('Baseline change');
    assertLabelsInOrder(toolbar, ['All', 'New failures', 'Fixed', 'Changed']);
    expect(compared).not.toContain('Baseline-Änderung');
  });

  it('uses the German catalog labels in the toolbar', async () => {
    const { file, baseline } = await mixedRun();
    const html = await renderReport(file, {
      title: 'Filter',
      baseline,
      locale: 'de',
    });
    const toolbar = toolbarOf(html);

    expect(toolbar).toContain('Baseline-Änderung');
    assertLabelsInOrder(toolbar, [
      'Alle',
      'Neue Fehler',
      'Behoben',
      'Geändert',
    ]);
    expect(toolbar).not.toContain('Baseline change');
  });

  it('omits the control in static baseline reports', async () => {
    const { file, baseline } = await mixedRun();
    const html = await renderReport(file, {
      title: 'Static filter',
      baseline,
      static: true,
    });

    expect(html).not.toContain('Baseline change');
    expect(html).not.toContain('Baseline-Änderung');
    expect(html).not.toContain('class="toolbar"');
    expect(html).not.toMatch(/>\s*Changed\s*</);
  });
});

describe('conditional baseline assets', () => {
  it('keeps the shared default client bundle and stylesheet byte-identical', () => {
    expect(CLIENT_SCRIPT.length).toBeLessThan(17_500);
    expect(sha256(CLIENT_SCRIPT)).toBe(CLIENT_SCRIPT_SHA256);
    expect(sha256(REPORT_CSS)).toBe(REPORT_CSS_SHA256);
  });

  it('adds a separate baseline script and baseline CSS only with a baseline', async () => {
    const { file, baseline } = await mixedRun();
    const plain = await renderReport(file, { title: 'Assets' });
    const compared = await renderReport(file, { title: 'Assets', baseline });
    const plainScripts = javascriptScripts(plain);
    const comparedScripts = javascriptScripts(compared);

    expect(plainScripts).toEqual([CLIENT_SCRIPT, PRINT_SCRIPT]);
    expect(plainScripts).toHaveLength(2);
    expect(styleBlock(plain)).toBe(REPORT_CSS);
    expect(styleBlock(compared)).toBe(REPORT_CSS + BASELINE_CSS);
    expect(BASELINE_CSS.length).toBeLessThanOrEqual(BASELINE_CSS_CEILING);

    expect(comparedScripts).toHaveLength(3);
    expect(comparedScripts).toContain(CLIENT_SCRIPT);
    expect(comparedScripts).toContain(PRINT_SCRIPT);
    const baselineScripts = comparedScripts.filter(
      (script) => script !== CLIENT_SCRIPT && script !== PRINT_SCRIPT,
    );
    expect(baselineScripts).toHaveLength(1);
    const baselineScript = baselineScripts[0] ?? '';
    expect(comparedScripts).toEqual([
      CLIENT_SCRIPT,
      baselineScript,
      PRINT_SCRIPT,
    ]);
    expect(baselineScript.length).toBeGreaterThan(0);
    expect(baselineScript.length).toBeLessThanOrEqual(BASELINE_SCRIPT_CEILING);
    expect(BASELINE_CSS.length + baselineScript.length).toBeLessThanOrEqual(
      BASELINE_ASSETS_CEILING,
    );

    const csp = cspContent(compared);
    const scriptSrc = /script-src ([^;]*);/.exec(csp)?.[1]?.split(/\s+/) ?? [];
    expect(scriptSrc).toContain(scriptHash(CLIENT_SCRIPT));
    expect(scriptSrc).toContain(scriptHash(PRINT_SCRIPT));
    expect(scriptSrc).toContain(scriptHash(baselineScript));
    for (const script of comparedScripts) {
      expect(scriptSrc, 'CSP script hash').toContain(scriptHash(script));
    }
  });

  it('keeps the default script and CSS shape for baseline static mode', async () => {
    const { file, baseline } = await mixedRun();
    const staticHtml = await renderReport(file, {
      title: 'Static assets',
      baseline,
      static: true,
    });

    expect(scriptBlocks(staticHtml)).toEqual([]);
    expect(styleBlock(staticHtml)).toBe(REPORT_CSS + BASELINE_CSS);
    expect(BASELINE_CSS).toContain('.baselinePanel{');
  });

  it('lets the baseline panel break across print pages while keeping rows whole', async () => {
    const { file, baseline } = await mixedRun();
    const html = await renderReport(file, {
      title: 'Print CSS',
      baseline,
    });
    const printRules =
      '@media print{.baselinePanel{break-inside:auto}.baselineList li{break-inside:avoid}}';

    expect(BASELINE_CSS).toContain(printRules);
    expect(styleBlock(html)).toContain(printRules);
  });

  it('keeps the baseline script conditional on a baseline report', async () => {
    const { file, baseline } = await mixedRun();
    const plain = await renderReport(file, { title: 'Conditional' });
    const compared = await renderReport(file, {
      title: 'Conditional',
      baseline,
    });

    const plainJs = javascriptScripts(plain);
    const comparedJs = javascriptScripts(compared);
    expect(plainJs).toEqual([CLIENT_SCRIPT, PRINT_SCRIPT]);
    expect(compared).not.toBe(plain);
    expect(comparedJs.some((script) => !plainJs.includes(script))).toBe(true);
  });
});
