import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  de as generatedDe,
  en as generatedEn,
} from '../../src/i18n/catalogs.js';
import { CLIENT_SCRIPT } from '../../src/render/client-bundle.js';
import { orderFeatures } from '../../src/render/format.js';
import { renderHtml } from '../../src/render/html.js';
import { createTranslator } from '../../src/render/i18n.js';
import { renderIncident, selectIncident } from '../../src/render/incident.js';
import { PRINT_SCRIPT } from '../../src/render/print-script.js';
import { REPORT_CSS } from '../../src/render/styles.js';
import { buildReportModel } from '../../src/report/model.js';
import {
  failedIncident,
  incidentEnvelopes,
} from '../helpers/render-incident-fixtures.js';
import { sectionAt } from '../helpers/render-helpers.js';

const COLLAPSE_EN = 'Hide details';
const EXPAND_EN = 'Show details';
const COLLAPSE_DE = 'Details ausblenden';
const EXPAND_DE = 'Details einblenden';

interface EnglishEntry {
  message: string;
  description: string;
}

interface ToggleMarkup {
  attrs: string;
  inner: string;
}

const enSource = JSON.parse(
  readFileSync(
    new URL('../../src/i18n/locales/en.json', import.meta.url),
    'utf8',
  ),
) as Record<string, EnglishEntry>;
const deSource = JSON.parse(
  readFileSync(
    new URL('../../src/i18n/locales/de.json', import.meta.url),
    'utf8',
  ),
) as Record<string, string>;

function incidentSection(html: string): string {
  const match = /<section\b[^>]*\bid="incident"[^>]*>/.exec(html);
  return match ? sectionAt(html, match.index) : '';
}

function togglesFrom(markup: string): ToggleMarkup[] {
  return [...markup.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)]
    .map((match) => ({
      attrs: match[1] ?? '',
      inner: match[2] ?? '',
    }))
    .filter((toggle) => /\baria-expanded=/.test(toggle.attrs));
}

function embeddedClientMessages(html: string): Record<string, string> {
  const match =
    /<script type="application\/json" id="tolkira-messages">([\s\S]*?)<\/script>/.exec(
      html,
    );
  expect(match, 'embedded client messages').not.toBeNull();
  return JSON.parse(match?.[1] ?? '{}') as Record<string, string>;
}

function failedIncidentMarkup(staticMode: boolean, locale = 'en'): string {
  const model = buildReportModel(incidentEnvelopes(failedIncident()));
  const incident = selectIncident(orderFeatures(model.features));
  if (!incident) throw new Error('fixture has no incident');
  return renderIncident(incident, createTranslator(locale), staticMode);
}

describe('S25 collapsible incident panel markup', () => {
  it('emits a server-hidden toggle with expanded state, controls and detail id', async () => {
    const html = await renderHtml(incidentEnvelopes(failedIncident()), {
      title: 'S25 markup',
    });
    const panel = incidentSection(html);
    expect(panel).not.toBe('');

    const toggles = togglesFrom(panel);
    expect(toggles).toHaveLength(1);
    const toggle = toggles[0];
    if (!toggle) throw new Error('missing incident toggle');

    expect(toggle.attrs).toMatch(/\btype="button"/);
    expect(toggle.attrs).toContain('aria-expanded="true"');
    expect(toggle.attrs).toMatch(/(?:^|\s)hidden(?:\s|=|$)/);
    expect(toggle.inner).toContain(COLLAPSE_EN);
    expect(toggle.inner).not.toContain(EXPAND_EN);

    const ariaLabel = /\baria-label="([^"]*)"/.exec(toggle.attrs)?.[1];
    if (ariaLabel !== undefined) expect(ariaLabel).toContain(COLLAPSE_EN);

    const detailId = /\baria-controls="([^"]+)"/.exec(toggle.attrs)?.[1];
    expect(detailId, 'aria-controls detail id').toBeTruthy();
    if (!detailId) throw new Error('missing detail id');
    expect(detailId).not.toBe('incident');

    const detailIndex = panel.indexOf(`id="${detailId}"`);
    expect(detailIndex, 'detail region with aria-controls id').toBeGreaterThan(
      -1,
    );
    expect(panel.indexOf('aria-expanded')).toBeLessThan(detailIndex);

    const tagStart = panel.lastIndexOf('<', detailIndex);
    const tagEnd = panel.indexOf('>', detailIndex);
    expect(panel.slice(tagStart, tagEnd + 1)).not.toMatch(/\bhidden\b/);

    const detailRegion = panel.slice(tagStart);
    expect(detailRegion).toContain('data-copy-scope');
    expect(detailRegion).toContain('Expected 200 but got 500');
    expect(detailRegion).toContain('at checkout.ts:42');
  });

  it('renders both locales from their catalogs and embeds both client keys', async () => {
    const cases = [
      {
        locale: 'en',
        collapse: COLLAPSE_EN,
        expand: EXPAND_EN,
        otherCollapse: COLLAPSE_DE,
        otherExpand: EXPAND_DE,
      },
      {
        locale: 'de',
        collapse: COLLAPSE_DE,
        expand: EXPAND_DE,
        otherCollapse: COLLAPSE_EN,
        otherExpand: EXPAND_EN,
      },
    ] as const;

    for (const entry of cases) {
      const html = await renderHtml(incidentEnvelopes(failedIncident()), {
        title: 'S25 locale',
        locale: entry.locale,
      });
      const panel = incidentSection(html);
      const [toggle] = togglesFrom(panel);
      expect(toggle, entry.locale).toBeDefined();
      expect(toggle?.inner).toContain(entry.collapse);
      expect(toggle?.inner).not.toContain(entry.expand);
      expect(panel, entry.locale).not.toContain(entry.otherCollapse);
      expect(panel, entry.locale).not.toContain(entry.otherExpand);

      const messages = embeddedClientMessages(html);
      expect(messages['client.incidentToggleCollapse'], entry.locale).toBe(
        entry.collapse,
      );
      expect(messages['client.incidentToggleExpand'], entry.locale).toBe(
        entry.expand,
      );
    }
  });

  it('omits toggle, new attributes and the detail id in static mode while keeping detail expanded', async () => {
    const interactivePanel = incidentSection(
      await renderHtml(incidentEnvelopes(failedIncident()), {
        title: 'Interactive',
      }),
    );
    const interactiveToggle = togglesFrom(interactivePanel)[0];
    const detailId = interactiveToggle
      ? /\baria-controls="([^"]+)"/.exec(interactiveToggle.attrs)?.[1]
      : undefined;
    expect(detailId).toBeTruthy();
    if (!detailId) throw new Error('interactive detail id missing');

    const staticHtml = await renderHtml(incidentEnvelopes(failedIncident()), {
      title: 'Static',
      static: true,
    });
    const panel = incidentSection(staticHtml);
    expect(panel).not.toBe('');
    expect(panel).not.toMatch(/\baria-expanded=/);
    expect(panel).not.toMatch(/\baria-controls=/);
    expect(panel).not.toContain(`id="${detailId}"`);
    expect(panel).not.toContain(COLLAPSE_EN);
    expect(panel).not.toContain(EXPAND_EN);
    expect(panel).not.toContain(COLLAPSE_DE);
    expect(panel).not.toContain(EXPAND_DE);
    expect(panel).toContain('Expected 200 but got 500');
    expect(panel).toContain('at checkout.ts:42');
    expect(staticHtml).not.toContain('client.incidentToggle');

    for (const locale of ['en', 'de'] as const) {
      const markup = failedIncidentMarkup(true, locale);
      expect(markup, locale).not.toMatch(/\baria-expanded=/);
      expect(markup, locale).not.toMatch(/\baria-controls=/);
      expect(markup, locale).not.toContain(`id="${detailId}"`);
      expect(markup, locale).not.toMatch(/<button\b/);
      expect(markup, locale).toContain('Expected 200 but got 500');
    }
  });
});

describe('S25 catalog, bundle, print and docs contract', () => {
  it('ships both incident toggle keys in en and de with descriptions, parity and the 21-key client catalog', () => {
    const enCollapse = enSource['client.incidentToggleCollapse'];
    const enExpand = enSource['client.incidentToggleExpand'];
    expect(enCollapse?.message).toBe(COLLAPSE_EN);
    expect(enExpand?.message).toBe(EXPAND_EN);
    expect((enCollapse?.description ?? '').trim().length).toBeGreaterThan(0);
    expect((enExpand?.description ?? '').trim().length).toBeGreaterThan(0);
    expect(deSource['client.incidentToggleCollapse']).toBe(COLLAPSE_DE);
    expect(deSource['client.incidentToggleExpand']).toBe(EXPAND_DE);

    const generatedEnMessages = generatedEn as unknown as Record<
      string,
      string
    >;
    const generatedDeMessages = generatedDe as unknown as Record<
      string,
      string
    >;
    expect(generatedEnMessages['client.incidentToggleCollapse']).toBe(
      COLLAPSE_EN,
    );
    expect(generatedEnMessages['client.incidentToggleExpand']).toBe(EXPAND_EN);
    expect(generatedDeMessages['client.incidentToggleCollapse']).toBe(
      COLLAPSE_DE,
    );
    expect(generatedDeMessages['client.incidentToggleExpand']).toBe(EXPAND_DE);

    const enClientKeys = Object.keys(enSource)
      .filter((key) => key.startsWith('client.'))
      .sort();
    const deClientKeys = Object.keys(deSource)
      .filter((key) => key.startsWith('client.'))
      .sort();
    expect(enClientKeys).toHaveLength(21);
    expect(deClientKeys).toEqual(enClientKeys);
    expect(enClientKeys).toEqual(
      expect.arrayContaining([
        'client.incidentToggleCollapse',
        'client.incidentToggleExpand',
      ]),
    );

    for (const [locale, collapse, expand] of [
      ['en', COLLAPSE_EN, EXPAND_EN],
      ['de', COLLAPSE_DE, EXPAND_DE],
    ] as const) {
      const messages = JSON.parse(
        createTranslator(locale).clientMessages(),
      ) as Record<string, string>;
      expect(messages['client.incidentToggleCollapse'], locale).toBe(collapse);
      expect(messages['client.incidentToggleExpand'], locale).toBe(expand);
    }
  });

  it('uses both catalog keys in the client bundle without hardcoded English toggle copy', () => {
    expect(CLIENT_SCRIPT).toContain('client.incidentToggleCollapse');
    expect(CLIENT_SCRIPT).toContain('client.incidentToggleExpand');
    expect(CLIENT_SCRIPT).not.toContain(COLLAPSE_EN);
    expect(CLIENT_SCRIPT).not.toContain(EXPAND_EN);
    expect(CLIENT_SCRIPT.length).toBeLessThan(17_500);
  });

  it('keeps the collapsed incident expanded in print through CSS or the print lifecycle', () => {
    const printStart = REPORT_CSS.indexOf('@media print');
    expect(printStart, 'print block').toBeGreaterThan(-1);
    const printBlock = REPORT_CSS.slice(printStart);
    const handledInPrintCss = /incident/i.test(printBlock);
    const handledInPrintLifecycle = /incident/i.test(PRINT_SCRIPT);
    expect(
      handledInPrintCss || handledInPrintLifecycle,
      'incident print handling',
    ).toBe(true);
  });

  it('documents the toggle keys and exact copy in I18N.md', () => {
    const doc = readFileSync(
      new URL('../../docs/I18N.md', import.meta.url),
      'utf8',
    ).replaceAll(/\s+/g, ' ');
    expect(doc).toContain('client.incidentToggleCollapse');
    expect(doc).toContain('client.incidentToggleExpand');
    expect(doc).toContain(COLLAPSE_EN);
    expect(doc).toContain(EXPAND_EN);
    expect(doc).toContain(COLLAPSE_DE);
    expect(doc).toContain(EXPAND_DE);
  });

  it('documents the collapsible incident panel and static-mode omission in ARCHITECTURE.md', () => {
    const doc = readFileSync(
      new URL('../../docs/ARCHITECTURE.md', import.meta.url),
      'utf8',
    ).replaceAll(/\s+/g, ' ');
    expect(doc).toContain('client.incidentToggleCollapse');
    expect(doc).toContain('client.incidentToggleExpand');
    expect(doc).toContain('staticMode');
    expect(doc).toMatch(/collaps|toggle/i);
  });
});
