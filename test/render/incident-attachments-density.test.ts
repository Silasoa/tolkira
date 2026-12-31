import { describe, expect, it } from 'vitest';
import { buildReportModel } from '../../src/report/model.js';
import { CLIENT_SCRIPT } from '../../src/render/client-bundle.js';
import { renderHtml } from '../../src/render/html.js';
import { createTranslator } from '../../src/render/i18n.js';
import { renderIncident } from '../../src/render/incident.js';
import {
  failedIncident,
  incidentEnvelopes,
  PNG_1X1,
  step,
  type IncidentRunSpec,
} from '../helpers/render-incident-fixtures.js';
import { featureList, sectionAt } from '../helpers/render-helpers.js';

const RAW_LOG = `\u001b[31mserver booted\u001b[0m\nGET /checkout -> 500\n<script>alert(1)</script>`;
const JSON_BODY = '{"ok":true,"html":"<script>alert(2)</script>"}';
const URI_LIST_BODY = 'https://example.com/one\njavascript:alert(1)';

function incidentSection(html: string): string {
  const match = /<section\b[^>]*\bid="incident"[^>]*>/.exec(html);
  return match?.index === undefined ? '' : sectionAt(html, match.index);
}

function incidentDetail(html: string): string {
  const panel = incidentSection(html);
  const detail = panel.indexOf('incidentDetail');
  return detail < 0 ? '' : panel.slice(detail);
}

function attachmentDetails(markup: string, fileName: string): string {
  const summary = markup.indexOf(`<summary>${fileName} (`);
  if (summary < 0) return '';
  const start = markup.lastIndexOf('<details class="attachmentText"', summary);
  const end = markup.indexOf('</details>', summary);
  return start < 0 || end < 0
    ? ''
    : markup.slice(start, end + '</details>'.length);
}

function logBox(markup: string, fileName: string): string {
  const summary = markup.indexOf(`<summary>${fileName} (`);
  if (summary < 0) return '';
  const start = markup.lastIndexOf('<div class="logBox">', summary);
  if (start < 0) return '';
  const detailsEnd = markup.indexOf('</details>', summary);
  const end = markup.indexOf('</div></div>', detailsEnd);
  return detailsEnd < 0 || end < 0
    ? ''
    : markup.slice(start, end + '</div></div>'.length);
}

function attachmentsRun(): IncidentRunSpec {
  return {
    features: [
      {
        name: 'Attachment feature',
        uri: 'features/attachments.feature',
        tags: ['@shop'],
        scenarios: [
          {
            name: 'has evidence',
            tags: ['@billing'],
            steps: [
              step('opens the page', { durationMs: 1000 }),
              step('the check fails', {
                status: 'failed',
                durationMs: 500,
                message: 'Expected 200 but got 500\n  at checkout.ts:42',
                attachments: [
                  {
                    fileName: 'failure.png',
                    mediaType: 'image/png',
                    body: PNG_1X1,
                  },
                  {
                    fileName: 'server.log',
                    mediaType: 'text/x.cucumber.log+plain',
                    body: RAW_LOG,
                  },
                  {
                    fileName: 'payload.json',
                    mediaType: 'application/json',
                    body: JSON_BODY,
                  },
                  {
                    fileName: 'links.txt',
                    mediaType: 'text/uri-list',
                    body: URI_LIST_BODY,
                  },
                  {
                    fileName: 'notes.txt',
                    mediaType: 'text/plain',
                    body: 'plain notes',
                  },
                ],
              }),
            ],
          },
          {
            name: 'row evidence',
            steps: [
              step('a row step', {
                attachments: [
                  {
                    fileName: 'row.log',
                    mediaType: 'text/x.cucumber.log+plain',
                    body: 'row booted',
                  },
                ],
              }),
            ],
          },
        ],
      },
    ],
  };
}

async function render(
  spec: IncidentRunSpec,
  options: { static?: boolean } = {},
): Promise<string> {
  return renderHtml(incidentEnvelopes(spec), {
    title: 'Attachments',
    ...(options.static === true ? { static: true } : {}),
  });
}

describe('incident attachment density (Slice 2)', () => {
  it('closes every non-screenshot incident disclosure while keeping screenshots inline', async () => {
    const html = await render(attachmentsRun());
    const panel = incidentSection(html);
    const detail = incidentDetail(html);

    expect(
      panel.match(/<details class="attachmentText" open/g) ?? [],
    ).toHaveLength(0);
    const detailsTags = detail.match(/<details class="attachmentText"[^>]*>/g);
    expect(detailsTags).toHaveLength(4);
    for (const tag of detailsTags ?? []) {
      expect(tag).toBe('<details class="attachmentText">');
    }
    for (const summary of [
      'server.log (text/x.cucumber.log+plain)',
      'payload.json (application/json)',
      'links.txt (text/uri-list)',
      'notes.txt (text/plain)',
    ]) {
      expect(detail).toContain(`<summary>${summary}</summary>`);
    }

    expect(detail).toContain(
      '<figure class="attachment"><button class="shotButton" type="button"',
    );
    expect(detail).toContain('<img class="shot" src="data:image/png;base64,');
    expect(panel.match(/<button class="shotButton"/g) ?? []).toHaveLength(1);
    expect(attachmentDetails(detail, 'failure.png')).toBe('');
  });

  it('wraps scripted logs in a logBox with the hidden copy button outside details', async () => {
    const html = await render(attachmentsRun());
    const panel = incidentSection(html);
    const detail = incidentDetail(html);
    const box = logBox(detail, 'server.log');

    expect(box).not.toBe('');
    expect(
      box.startsWith(
        '<div class="logBox"><details class="attachmentText"><summary>server.log (text/x.cucumber.log+plain)</summary><pre class="ansiLog">',
      ),
    ).toBe(true);
    expect(box).toContain('ansi-fg-1');
    const detailsEnd = box.indexOf('</details>');
    const toolsStart = box.indexOf('<div class="logTools">');
    expect(detailsEnd).toBeGreaterThan(-1);
    expect(toolsStart).toBeGreaterThan(detailsEnd);
    expect(box.slice(detailsEnd)).toMatch(
      /^<\/details><div class="logTools"><button\b(?=[^>]*\bclass="copyLog")(?=[^>]*\btype="button")(?=[^>]*\bdata-copy-log)(?=[^>]*\baria-label="Copy log server\.log")(?=[^>]*\bhidden\b)[^>]*>Copy log<\/button><\/div><\/div>$/,
    );
    expect(box.match(/<details class="attachmentText"/g) ?? []).toHaveLength(1);
    expect(box.indexOf('<button')).toBeGreaterThan(detailsEnd);

    const rowBox = logBox(featureList(html), 'row.log');
    expect(rowBox).toContain('<div class="logBox">');
    expect(rowBox).toContain('data-copy-log');
    expect(rowBox).toContain('aria-label="Copy log row.log"');
    expect(rowBox).toContain(' hidden>Copy log</button>');
    expect(logBox(panel, 'row.log')).toBe('');
  });

  it('keeps log and JSON bodies escaped in scripted and static markup', async () => {
    const interactive = incidentSection(await render(attachmentsRun()));
    const staticPanel = incidentSection(
      await render(attachmentsRun(), { static: true }),
    );

    for (const [name, panel] of [
      ['interactive', interactive],
      ['static', staticPanel],
    ] as const) {
      const log = attachmentDetails(panel, 'server.log');
      const json = attachmentDetails(panel, 'payload.json');
      const links = attachmentDetails(panel, 'links.txt');
      expect(log, name).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
      expect(log, name).not.toContain('<script>alert(1)</script>');
      expect(json, name).toContain('&lt;script&gt;alert(2)&lt;/script&gt;');
      expect(json, name).not.toContain('<script>alert(2)</script>');
      expect(links, name).toContain(
        'href="https://example.com/one" rel="noopener noreferrer"',
      );
      expect(links, name).not.toContain('href="javascript:');
      expect(panel, name).not.toContain('<script>alert');
    }
  });

  it('opens every static attachment disclosure and omits log wrappers and controls', async () => {
    const html = await render(attachmentsRun(), { static: true });
    const panel = incidentSection(html);
    const detail = incidentDetail(html);

    expect(panel.match(/class="attachmentText" open/g) ?? []).toHaveLength(4);
    expect(
      detail.match(/<details class="attachmentText">/g) ?? [],
    ).toHaveLength(0);
    for (const name of [
      'server.log',
      'payload.json',
      'links.txt',
      'notes.txt',
    ]) {
      expect(attachmentDetails(detail, name)).toMatch(
        /^<details class="attachmentText" open>/,
      );
    }
    expect(attachmentDetails(detail, 'server.log')).toContain(
      '<pre class="ansiLog">',
    );
    expect(html).not.toContain('class="logBox"');
    expect(html).not.toContain('class="logTools"');
    expect(html).not.toContain('data-copy-log');
    expect(html).not.toContain('data-copy-failure');
    expect(panel).not.toContain('<button');
    expect(panel).not.toContain('class="shotButton"');
    expect(panel).not.toContain('class="detailMeta"');
    expect(detail).toContain('<img class="shot" src="data:image/png;base64,');
    expect(
      [...html.matchAll(/<details class="attachmentText"[^>]*>/g)].every(
        (match) => match[0].includes(' open'),
      ),
    ).toBe(true);
  });

  it('follows the closed-default and static-open rules for earlier-attempt text attachments', () => {
    const model = buildReportModel(incidentEnvelopes(failedIncident()));
    const feature = model.features[0];
    const scenario = model.scenarios[0];
    if (!feature || !scenario) throw new Error('fixture has no incident');
    const earlierScenario = {
      ...scenario,
      earlierAttempts: [
        {
          attempt: 1,
          status: 'failed' as const,
          durationMs: 5,
          attachments: [
            {
              fileName: 'earlier.log',
              mediaType: 'text/x.cucumber.log+plain',
              kind: 'text' as const,
              textFormat: 'log' as const,
              text: 'earlier log',
              bytes: 10,
            },
            {
              fileName: 'earlier.txt',
              mediaType: 'text/plain',
              kind: 'text' as const,
              textFormat: 'plain' as const,
              text: 'earlier text evidence',
              bytes: 21,
            },
          ],
        },
      ],
    };
    const t = createTranslator('en');
    const interactive = renderIncident(
      { feature, scenario: earlierScenario, count: 1 },
      t,
    );
    expect(interactive).toContain('class="earlierAttempts"');
    const earlier = attachmentDetails(interactive, 'earlier.txt');
    expect(earlier.startsWith('<details class="attachmentText">')).toBe(true);
    expect(earlier).not.toContain(' open');
    expect(earlier).toContain('earlier text evidence');
    const earlierLog = logBox(interactive, 'earlier.log');
    expect(earlierLog).not.toBe('');
    expect(earlierLog).toContain(
      '<details class="attachmentText"><summary>earlier.log (text/x.cucumber.log+plain)</summary>',
    );
    expect(earlierLog).toContain('data-copy-log');
    expect(earlierLog.indexOf('</details>')).toBeLessThan(
      earlierLog.indexOf('<div class="logTools">'),
    );

    const staticIncident = renderIncident(
      { feature, scenario: earlierScenario, count: 1 },
      t,
      true,
    );
    const staticEarlier = attachmentDetails(staticIncident, 'earlier.txt');
    expect(
      staticEarlier.startsWith('<details class="attachmentText" open>'),
    ).toBe(true);
    expect(staticEarlier).toContain('earlier text evidence');
    expect(attachmentDetails(staticIncident, 'earlier.log')).toMatch(
      /^<details class="attachmentText" open>/,
    );
    expect(staticIncident).not.toContain('class="logBox"');
    expect(staticIncident).not.toContain('data-copy-log');
  });

  it('keeps the client copy-log hidden initializer and switches the selector to logBox within budget', () => {
    expect(CLIENT_SCRIPT).toMatch(
      /querySelectorAll\("\[data-copy-log\]"\)\)[A-Za-z_$][\w$]*\.hidden=!1/,
    );
    expect(CLIENT_SCRIPT).toContain('closest(".logBox")');
    expect(CLIENT_SCRIPT).not.toContain('closest("details")');
    expect(CLIENT_SCRIPT.length).toBeLessThan(17_500);
    expect(CLIENT_SCRIPT).toContain('data-copy-log');
  });
});
