import { constants } from 'node:fs';
import { open, type FileHandle } from 'node:fs/promises';
import path from 'node:path';
import type { ReportSummary } from '../summary.js';
import { isFeatureLike } from '../input/detect.js';
import { collectReportFiles } from '../input/files.js';
import { addInputBytes, MAX_TOTAL_INPUT_BYTES } from '../input/load.js';

export interface CompatResult {
  output: string;
  warnings: string[];
  summary: ReportSummary;
}

export interface CucumberHtmlReporterOptions {
  jsonFile?: string;
  jsonDir?: string;
  output?: string;
  theme?: string;
  name?: string;
  brandTitle?: string;
  metadata?: Record<string, unknown>;
  storeScreenshots?: boolean;
  screenshotsDirectory?: string;
  noInlineScreenshots?: boolean;
  launchReport?: boolean;
  ignoreBadJsonFile?: boolean;
  reportSuiteAsScenarios?: boolean;
  scenarioTimestamp?: boolean;
  columnLayout?: boolean;
  failedSummaryReport?: boolean;
  attachmentRoots?: string[];
  [key: string]: unknown;
}

const HANDLED_OPTIONS = new Set([
  'jsonFile',
  'jsonDir',
  'output',
  'name',
  'brandTitle',
  'metadata',
  'ignoreBadJsonFile',
  'attachmentRoots',
]);

const IGNORED_OPTIONS: Record<string, string> = {
  theme: 'ignored; Tolkira uses its own theme',
  reportSuiteAsScenarios: 'ignored; Tolkira uses its own scenario grouping',
  scenarioTimestamp: 'ignored; Tolkira shows the run timestamp',
  columnLayout: 'ignored; Tolkira uses its own layout',
  failedSummaryReport: 'ignored; Tolkira has its own failed-first view',
  storeScreenshots: 'ignored; attachments stay inline',
  screenshotsDirectory: 'ignored; attachments stay inline',
  noInlineScreenshots: 'ignored; attachments stay inline',
  launchReport: 'ignored; Tolkira never opens a browser',
};

export function warnIgnoredOptions(
  options: CucumberHtmlReporterOptions,
  warnings: string[],
): void {
  for (const key of Object.keys(options)) {
    if (HANDLED_OPTIONS.has(key)) continue;
    const value = options[key];
    if (value === undefined || value === false || value === '') continue;
    warnings.push(
      `${key}: ${IGNORED_OPTIONS[key] ?? 'not supported by Tolkira; ignored'}`,
    );
  }
}

/** The configured input root: jsonFile wins over jsonDir, as in resolveInputs. */
export function inputRoot(
  options: CucumberHtmlReporterOptions,
): string | undefined {
  const jsonFile =
    typeof options.jsonFile === 'string' && options.jsonFile.trim()
      ? options.jsonFile.trim()
      : undefined;
  if (jsonFile) return jsonFile;
  return typeof options.jsonDir === 'string' && options.jsonDir.trim()
    ? options.jsonDir.trim()
    : undefined;
}

export function requireOutput(options: CucumberHtmlReporterOptions): string {
  const output =
    typeof options.output === 'string' ? options.output.trim() : '';
  if (!output) throw new Error('compat: output is required');
  return output;
}

export function mapTitle(
  options: CucumberHtmlReporterOptions,
  warnings: string[],
): string {
  const brand =
    typeof options.brandTitle === 'string' ? options.brandTitle.trim() : '';
  const name = typeof options.name === 'string' ? options.name.trim() : '';
  if (brand && name && brand !== name) {
    warnings.push('brandTitle and name differ; using brandTitle');
  }
  return brand || name || 'Tolkira report';
}

export function flattenMetadata(
  value: unknown,
  warnings: string[],
): Record<string, string> {
  if (value === undefined) return {};
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    warnings.push('metadata: expected an object; ignored');
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (typeof raw === 'string') {
      result[key] = raw;
    } else if (typeof raw === 'number' || typeof raw === 'boolean') {
      result[key] = String(raw);
    } else {
      warnings.push(
        `metadata.${key}: only string, number or boolean values are supported; ignored`,
      );
    }
  }
  return result;
}

/** Strips one leading UTF-8 BOM, as the core loader does. */
export function stripBom(content: string): string {
  return content.replace(/^\uFEFF/, '');
}

export async function resolveInputs(
  options: CucumberHtmlReporterOptions,
  warnings: string[],
): Promise<string[]> {
  const jsonFile =
    typeof options.jsonFile === 'string' ? options.jsonFile.trim() : '';
  const jsonDir =
    typeof options.jsonDir === 'string' ? options.jsonDir.trim() : '';

  if (jsonFile && jsonDir) {
    warnings.push('jsonFile and jsonDir are both set; using jsonFile');
  }
  if (!jsonFile && !jsonDir) {
    throw new Error('compat: jsonFile or jsonDir is required');
  }
  if (jsonFile) return [jsonFile];

  const files = (await collectReportFiles(jsonDir)).filter(
    (file) => path.extname(file).toLowerCase() === '.json',
  );
  if (files.length === 0) {
    throw new Error('No supported report files found.');
  }
  if (!options.ignoreBadJsonFile) return files;

  const valid: string[] = [];
  let totalBytes = 0;
  const bad = (file: string, error: unknown) =>
    warnings.push(
      `skipped invalid JSON file ${file}: ${error instanceof Error ? error.message : String(error)}`,
    );
  for (const f of files) {
    let handle: FileHandle | undefined,
      size = 0;
    try {
      try {
        handle = await open(f, constants.O_RDONLY | constants.O_NONBLOCK);
        const info = await handle.stat();
        if (!info.isFile()) throw new Error('not a regular file');
        size = info.size;
      } catch (error) {
        bad(f, error);
        continue;
      }
      if (size > MAX_TOTAL_INPUT_BYTES) {
        warnings.push(`skipped oversized JSON file ${f}: over 100 MB`);
        continue;
      }
      totalBytes = addInputBytes(totalBytes, size);
      try {
        const buffer = Buffer.alloc(size);
        let pos = 0;
        while (pos < size) {
          const { bytesRead } = await handle.read(buffer, pos, size - pos, pos);
          if (!bytesRead) break;
          pos += bytesRead;
        }
        const parsed: unknown = JSON.parse(
          stripBom(buffer.toString('utf8', 0, pos)),
        );
        if (
          !Array.isArray(parsed) ||
          !parsed.every((entry) => isFeatureLike(entry))
        ) {
          throw new Error('not a feature array');
        }
        valid.push(f);
      } catch (error) {
        bad(f, error);
      }
    } finally {
      if (handle) await handle.close().catch(() => undefined);
    }
  }
  if (valid.length === 0) {
    throw new Error(`No valid JSON reports in ${jsonDir}.`);
  }
  return valid;
}
