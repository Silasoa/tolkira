import type { Locator, Page } from '@playwright/test';
import {
  LOG_BODY,
  PNG_1X1,
  step,
  type IncidentRunSpec,
} from '../helpers/render-incident-fixtures.js';
import { luminance } from './incident-helpers.js';

const ANSI_LOG = `\u001b[31mserver booted\u001b[0m\nGET /checkout -> 500`;

export function densityRun(): IncidentRunSpec {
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
            steps: [
              step('opens the checkout page', { durationMs: 1000 }),
              step('the payment fails', {
                keyword: 'Then',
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
                    body: ANSI_LOG,
                  },
                  {
                    fileName: 'payload.json',
                    mediaType: 'application/json',
                    body: '{"ok":true,"html":"<b>escaped</b>"}',
                  },
                  {
                    fileName: 'links.txt',
                    mediaType: 'text/uri-list',
                    body: 'https://example.com/one\njavascript:alert(1)',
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
            name: 'checkout receipt',
            status: 'passed',
            tags: ['@receipt'],
          },
        ],
      },
    ],
  };
}

export function oldDensityRun(): IncidentRunSpec {
  return {
    features: [
      {
        name: 'Checkout',
        uri: 'features/checkout.feature',
        scenarios: [
          { name: 'pays an invoice', status: 'passed' },
          { name: 'checkout receipt', status: 'passed' },
        ],
      },
    ],
  };
}

export function germanDensityRun(): IncidentRunSpec {
  return {
    features: [
      {
        name: 'Kasse',
        uri: 'features/kasse.feature',
        scenarios: [
          {
            name: 'erste Zahlung',
            tags: ['@kasse'],
            steps: [
              step('öffnet die Kasse', { durationMs: 1000 }),
              step('die Zahlung', {
                status: 'failed',
                durationMs: 500,
                message: 'Zahlung fehlgeschlagen\n  at kasse.ts:1',
                attachments: [
                  {
                    fileName: 'kasse.log',
                    mediaType: 'text/x.cucumber.log+plain',
                    body: LOG_BODY,
                  },
                ],
              }),
            ],
          },
          {
            name: 'zweite Zahlung',
            status: 'failed',
            message: 'noch ein Fehler',
          },
        ],
      },
    ],
  };
}

export function logBox(page: Page, name: string): Locator {
  return page.locator('.logBox').filter({ hasText: name });
}

export async function contrast(page: Page, selector: string): Promise<number> {
  const background = await luminance(page, selector, 'backgroundColor');
  const foreground = await luminance(page, selector, 'color');
  const lighter = Math.max(background, foreground);
  const darker = Math.min(background, foreground);
  return (lighter + 0.05) / (darker + 0.05);
}
