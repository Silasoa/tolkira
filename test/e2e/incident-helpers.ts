import { expect, type Locator, type Page } from '@playwright/test';
import { writeInput, writeReport, type ReportFile } from './helpers.js';
import {
  incidentJson,
  LOG_BODY,
  PNG_1X1,
  step,
  type IncidentRunSpec,
} from '../helpers/render-incident-fixtures.js';

const TITLE = 'Incident E2E';
export const HEADING = 'What happened';
export const ROW_LABEL = 'Shown above';
export const TOGGLE_COLLAPSE = 'Hide details';
export const TOGGLE_EXPAND = 'Show details';
export const GERMAN_TOGGLE_COLLAPSE = 'Details ausblenden';
export const GERMAN_TOGGLE_EXPAND = 'Details einblenden';
const LONG_ERROR = `AssertionError: expected the request to settle\n${'  at frame\n'.repeat(30)}`;

export function mainRun(): IncidentRunSpec {
  return {
    features: [
      {
        name: 'Checkout',
        uri: 'features/checkout.feature',
        tags: ['@shop'],
        scenarios: [
          {
            name: 'pays an invoice',
            tags: ['@billing'],
            before: [{ at: 'before' }],
            steps: [
              step('opens the checkout page', { durationMs: 1000 }),
              step('the payment fails', {
                keyword: 'Then',
                status: 'failed',
                durationMs: 500,
                message: 'Expected 200 but got 500\n  at checkout.ts:42',
                attachments: [
                  {
                    fileName: 'server.log',
                    mediaType: 'text/x.cucumber.log+plain',
                    body: LOG_BODY,
                  },
                ],
              }),
            ],
          },
          { name: 'second failure', status: 'failed' },
          { name: 'skipped row', status: 'skipped' },
        ],
      },
    ],
  };
}

export function longRun(count = 8): IncidentRunSpec {
  return {
    features: [
      {
        name: 'Long scenario',
        uri: 'features/long.feature',
        scenarios: [
          {
            name: 'many steps',
            steps: [
              ...Array.from({ length: count - 1 }, (_, index) =>
                step(`opens panel ${index + 1}`),
              ),
              step('the final check fails', {
                status: 'failed',
                message: LONG_ERROR,
              }),
            ],
          },
        ],
      },
    ],
  };
}

export function germanRun(): IncidentRunSpec {
  return {
    features: [
      {
        name: 'Kasse',
        uri: 'features/kasse.feature',
        scenarios: [
          { name: 'erste Zahlung', status: 'failed' },
          { name: 'zweite Zahlung', status: 'failed' },
        ],
      },
    ],
  };
}

export function filterRun(): IncidentRunSpec {
  return {
    features: [
      {
        name: 'Filter Checkout',
        uri: 'features/filter-checkout.feature',
        scenarios: [
          {
            name: 'pays an invoice',
            status: 'failed',
            message: 'Expected 200 but got 500',
            tags: ['@billing'],
          },
          { name: 'checkout receipt', status: 'passed', tags: ['@receipt'] },
        ],
      },
    ],
  };
}

export function evidenceRun(): IncidentRunSpec {
  return {
    features: [
      {
        name: 'Evidence',
        uri: 'features/evidence.feature',
        scenarios: [
          {
            name: 'shows evidence',
            steps: [
              step('the check fails', {
                status: 'failed',
                message: 'Expected 200 but got 500',
                attachments: [
                  {
                    fileName: 'failure.png',
                    mediaType: 'image/png',
                    body: PNG_1X1,
                  },
                  {
                    fileName: 'server.log',
                    mediaType: 'text/x.cucumber.log+plain',
                    body: LOG_BODY,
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

export async function writeIncident(
  spec: IncidentRunSpec,
  options: { title?: string; locale?: string; extraArgs?: string[] } = {},
): Promise<{ report: ReportFile; inputDir: string }> {
  const input = await writeInput(
    'incident.json',
    incidentJson(spec),
    'tolkira-incident-input-',
  );
  const written = await writeReport(
    [input.file],
    options.title ?? TITLE,
    'tolkira-incident-e2e-',
    options.locale ?? '',
    options.extraArgs ?? [],
  );
  return { report: written, inputDir: input.dir };
}

export function report(file: { report: ReportFile } | undefined): ReportFile {
  if (!file) throw new Error('report was not written');
  return file.report;
}

export function incidentToggle(page: Page): Locator {
  return page.locator('#incident button[aria-expanded]');
}

export async function detailRegion(
  page: Page,
  toggle: Locator,
): Promise<Locator> {
  const controls = await toggle.getAttribute('aria-controls');
  expect(controls, 'aria-controls detail id').toBeTruthy();
  return page.locator(`[id="${controls ?? ''}"]`);
}

export function documentOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
}

export async function luminance(
  page: Page,
  selector: string,
  property: 'backgroundColor' | 'color',
): Promise<number> {
  return page
    .locator(selector)
    .first()
    .evaluate((element, prop) => {
      const style = getComputedStyle(element);
      const value =
        prop === 'backgroundColor' ? style.backgroundColor : style.color;
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('2d canvas is unavailable');
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      const data = context.getImageData(0, 0, 1, 1).data;
      const channel = (component: number): number => {
        const normalized = component / 255;
        return normalized <= 0.04045
          ? normalized / 12.92
          : ((normalized + 0.055) / 1.055) ** 2.4;
      };
      return (
        0.2126 * channel(data[0] ?? 0) +
        0.7152 * channel(data[1] ?? 0) +
        0.0722 * channel(data[2] ?? 0)
      );
    }, property);
}
