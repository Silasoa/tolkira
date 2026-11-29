import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { parseMessages } from '../src/input/messages.js';
import { renderHtml } from '../src/render/html.js';
import { localeShellCss } from '../src/render/i18n.js';

const GERMAN_BLOCK_SHA256 =
  '5e35b7a5ac8fc0245f753becf6327002006ebc4b2459f7584a7b506f2a2122f8';
const screenshotFixture = fileURLToPath(
  new URL('./fixtures/messages/screenshot.ndjson', import.meta.url),
);

// The `fr`, `fr-CA`, `es` and `''` rows are the synthetic non-German class:
// `resolveLocale` rejects those locales today, so no shipped report reaches
// them. They are the Red rows on the unmodified tree and pin the gate.
const blockRows = [
  { lang: 'de' },
  { lang: 'de-AT' },
  { lang: 'de-DE' },
  { lang: 'DE' },
  { lang: 'De-at' },
  { lang: 'de-Latn-DE' },
];
const emptyRows = [
  { lang: 'en' },
  { lang: 'en-GB' },
  { lang: 'fr' },
  { lang: 'fr-CA' },
  { lang: 'es' },
  { lang: '' },
];

describe('locale shell CSS gate', () => {
  it.each(blockRows)('emits the German block for "$lang"', (input) => {
    expect(localeShellCss(input)).toBe(localeShellCss({ lang: 'de' }));
    expect(localeShellCss(input)).not.toBe('');
  });

  it.each(emptyRows)('emits no German block for "$lang"', (input) => {
    expect(localeShellCss(input)).toBe('');
  });
});

describe('German layout block', () => {
  it('is byte-identical to the pinned block', () => {
    const block = localeShellCss({ lang: 'de' });

    expect(Buffer.byteLength(block, 'utf8')).toBe(1168);
    expect(createHash('sha256').update(block, 'utf8').digest('hex')).toBe(
      GERMAN_BLOCK_SHA256,
    );
    for (const anchor of [
      ':lang(de) .statusText',
      '@container (max-width:10rem){:lang(de) .metaList{grid-template-columns:minmax(0,1fr)}}',
      '@media (max-width:560px){:lang(de) .sizeMeta{grid-template-columns:minmax(0,1fr)}}',
      '@media print{:lang(de) .featureTable th:first-child,:lang(de) .featureTable td:first-child{min-width:0}}',
      '@media (max-width:560px){.expand{flex-wrap:wrap}',
    ]) {
      expect(block).toContain(anchor);
    }
    expect(localeShellCss({ lang: 'de-AT' })).toBe(block);
  });
});

describe('report style wiring', () => {
  let englishStyle = '';
  let germanStyle = '';

  beforeAll(async () => {
    const content = await readFile(screenshotFixture, 'utf8');
    const style = (html: string): string => {
      const start = html.indexOf('<style>');
      const end = html.indexOf('</style>', start);
      expect(start).toBeGreaterThan(-1);
      expect(end).toBeGreaterThan(start);
      return html.slice(start + '<style>'.length, end);
    };

    englishStyle = style(
      await renderHtml(parseMessages(content, screenshotFixture)),
    );
    germanStyle = style(
      await renderHtml(parseMessages(content, screenshotFixture), {
        locale: 'de',
      }),
    );
  });

  it('keeps the German block out of the English report', () => {
    expect(englishStyle).not.toContain(':lang(de)');
  });

  it('includes the exact German block in the German report', () => {
    expect(germanStyle).toContain(localeShellCss({ lang: 'de' }));
  });
});
