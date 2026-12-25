import { type Page } from '@playwright/test';
import { type ReportFile } from './helpers.js';

export function report(file: ReportFile | undefined): ReportFile {
  if (!file) throw new Error('report was not written');
  return file;
}

export function slowestList(page: Page, label = 'Slowest scenarios') {
  return page.locator(`ol[aria-label="${label}"], ul[aria-label="${label}"]`);
}

export function panelSection(page: Page, label = 'Slowest scenarios') {
  return slowestList(page, label).locator('xpath=ancestor::section[1]');
}

export function pageOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
}

export function collapse(value: string): string {
  return value.replaceAll(/\s+/g, ' ').trim();
}

export async function slowestFeatureStyle(page: Page) {
  return slowestList(page)
    .locator('li a.triageFeature')
    .first()
    .evaluate((anchor) => {
      const spans = anchor.querySelectorAll(':scope > span');
      const label = spans[1];
      const feature = spans[2];
      if (!label || !feature) throw new Error('slowest row spans missing');
      const labelComputed = getComputedStyle(label);
      const featureComputed = getComputedStyle(feature);
      const px = (value: string): number => Number(value.replace(/px$/u, ''));
      return {
        labelColor: labelComputed.color,
        featureColor: featureComputed.color,
        labelSize: px(labelComputed.fontSize),
        featureSize: px(featureComputed.fontSize),
        featureClass: feature.className,
      };
    });
}
