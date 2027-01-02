import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const MOVED_MODULES: Array<[from: string, to: string]> = [
  ['src/result-message.ts', 'src/report/result-message.ts'],
  ['src/artifacts.ts', 'src/report/artifacts.ts'],
  ['src/attempt-diagnostics.ts', 'src/report/attempt-diagnostics.ts'],
  ['src/capabilities.ts', 'src/cli/capabilities.ts'],
  ['src/warnings.ts', 'src/cli/warnings.ts'],
];

const FINAL_SRC_ROOT = [
  'attachment.ts',
  'baseline.ts',
  'ci.ts',
  'cli.ts',
  'display-path.ts',
  'email.ts',
  'history.ts',
  'index.ts',
  'loaded-run.ts',
  'options.ts',
  'output.ts',
  'path-identity.ts',
  'pdf.ts',
  'run.ts',
  'sidecar.ts',
  'stream.ts',
  'summary.ts',
  'text.ts',
  'validation.ts',
  'version.ts',
];

const RENDER_MODULES = [
  'ansi.ts',
  'attachments.ts',
  'baseline.ts',
  'chunks.ts',
  'ci.ts',
  'client-bundle.ts',
  'client-i18n.ts',
  'details.ts',
  'dom-contract.ts',
  'escape.ts',
  'feature-layout.ts',
  'format.ts',
  'html.ts',
  'i18n.ts',
  'incident.ts',
  'markdown.ts',
  'matrix.ts',
  'print-script.ts',
  'report-client.ts',
  'report.ts',
  'scenarios.ts',
  'search.ts',
  'steps.ts',
  'styles.ts',
  'tags.ts',
  'third-party-notice.ts',
  'trends.ts',
  'triage.ts',
  'types.ts',
];

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

function repoFile(relative: string): URL {
  return new URL(`../../${relative}`, import.meta.url);
}

function sourceOf(relative: string): string {
  return readFileSync(repoFile(relative), 'utf8');
}

function namedImports(source: string, specifier: string): string[] {
  const names: string[] = [];
  const pattern = /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/g;
  for (const match of source.matchAll(pattern)) {
    if (match[2] !== specifier) continue;
    for (const entry of (match[1] ?? '').split(',')) {
      const name = entry
        .trim()
        .replace(/^type\s+/, '')
        .split(/\s+as\s+/)[0];
      if (name !== undefined && name.length > 0) names.push(name);
    }
  }
  return names;
}

describe('src internal module layout', () => {
  it('moves the five internal modules to their domain folders', () => {
    for (const [from, to] of MOVED_MODULES) {
      expect(existsSync(repoFile(to)), `${to} exists`).toBe(true);
      expect(existsSync(repoFile(from)), `${from} is absent`).toBe(false);
    }
  });

  it('enforces the final 20-file src root allowlist and physical root', () => {
    const allowlist = JSON.parse(
      readFileSync(
        new URL('../../scripts/size-ratchet-allowlist.json', import.meta.url),
        'utf8',
      ),
    ) as { rootEntries?: { src?: string[] } };
    const rootSrc = allowlist.rootEntries?.src ?? [];
    expect(rootSrc).toEqual(FINAL_SRC_ROOT);
    expect(rootSrc).toEqual([...rootSrc].sort());
    expect(new Set(rootSrc).size).toBe(rootSrc.length);
    expect(rootSrc).toHaveLength(20);

    const tracked = execFileSync('git', ['ls-files', 'src'], {
      cwd: repoRoot,
      encoding: 'utf8',
    });
    const physicalRoot = tracked
      .split(/\r?\n/)
      .filter((line) => line.length > 0)
      .filter((line) => line.split('/').length === 2)
      .map((line) => line.split('/')[1] ?? '')
      .sort();
    expect(physicalRoot).toEqual(FINAL_SRC_ROOT);
  });

  it('keeps the exact src/render module set without additions', () => {
    const renderDir = new URL('../../src/render/', import.meta.url);
    const files = readdirSync(renderDir)
      .filter((name) => name.endsWith('.ts'))
      .sort();
    expect(files).toEqual(RENDER_MODULES);
  });

  it('updates report result-message and attempt-diagnostics imports', () => {
    const modelSource = sourceOf('src/report/model.ts');
    expect(namedImports(modelSource, './result-message.js')).toContain(
      'stepResultMessage',
    );
    const modelDiagnostics = namedImports(
      modelSource,
      './attempt-diagnostics.js',
    );
    expect(modelDiagnostics).toContain('isRetryEvidence');
    expect(modelDiagnostics).toContain('skippedAttachmentEntriesOf');
    expect(modelDiagnostics).toContain('skippedAttachmentsOf');
    expect(modelSource).not.toContain("'../result-message.js'");
    expect(modelSource).not.toContain("'../attempt-diagnostics.js'");

    const typesSource = sourceOf('src/report/types.ts');
    expect(namedImports(typesSource, './attempt-diagnostics.js')).toContain(
      'SkippedAttachment',
    );
    expect(typesSource).not.toContain("'../attempt-diagnostics.js'");

    const summarySource = sourceOf('src/summary.ts');
    expect(namedImports(summarySource, './report/result-message.js')).toContain(
      'stepResultMessage',
    );
    expect(summarySource).not.toContain("'./result-message.js'");
  });

  it('updates CLI artifacts, warnings and capabilities imports', () => {
    const executeSource = sourceOf('src/cli/execute.ts');
    const executeArtifacts = namedImports(
      executeSource,
      '../report/artifacts.js',
    );
    expect(executeArtifacts).toContain('buildRunManifest');
    expect(executeArtifacts).toContain('serializeRunManifest');
    const executeWarnings = namedImports(executeSource, './warnings.js');
    expect(executeWarnings).toContain('ATTACHMENT_HINT');
    expect(executeWarnings).toContain('INPUT_WARN_BYTES');
    expect(executeSource).not.toContain("'../artifacts.js'");
    expect(executeSource).not.toContain("'../warnings.js'");

    const argsSource = sourceOf('src/cli/args.ts');
    expect(namedImports(argsSource, './warnings.js')).toContain(
      'DEFAULT_MAX_SIZE_MB',
    );
    expect(argsSource).not.toContain("'../warnings.js'");

    const capabilitiesSource = sourceOf('src/cli/capabilities.ts');
    const capabilitiesWarnings = namedImports(
      capabilitiesSource,
      './warnings.js',
    );
    expect(capabilitiesWarnings).toContain('DEFAULT_MAX_SIZE_MB');
    expect(capabilitiesWarnings).toContain('INPUT_WARN_BYTES');
    expect(capabilitiesSource).not.toContain("'../warnings.js'");
    expect(capabilitiesSource).not.toContain("'./capabilities.js'");

    const cliSource = sourceOf('src/cli.ts');
    expect(namedImports(cliSource, './cli/capabilities.js')).toContain(
      'capabilitiesJson',
    );
    expect(cliSource).not.toContain("'./capabilities.js'");

    const compatSource = sourceOf('src/compat/cucumber-html-reporter.ts');
    const compatWarnings = namedImports(compatSource, '../cli/warnings.js');
    expect(compatWarnings).toContain('ATTACHMENT_HINT');
    expect(compatWarnings).toContain('attachmentWarning');
    expect(compatSource).not.toContain("'../warnings.js'");
  });

  it('updates Playwright and render attempt-diagnostics imports', () => {
    const entrySource = sourceOf('src/input/playwright.ts');
    const entryDiagnostics = namedImports(
      entrySource,
      '../report/attempt-diagnostics.js',
    );
    expect(entryDiagnostics).toContain('markRetryEvidence');
    expect(entryDiagnostics).toContain('recordSkippedAttachments');
    expect(entrySource).not.toContain("'../attempt-diagnostics.js'");

    const typesSource = sourceOf('src/input/playwright/types.ts');
    expect(
      namedImports(typesSource, '../../report/attempt-diagnostics.js'),
    ).toContain('SkippedAttachment');
    expect(typesSource).not.toContain("'../../attempt-diagnostics.js'");

    const attachmentsSource = sourceOf('src/input/playwright/attachments.ts');
    const attachmentDiagnostics = namedImports(
      attachmentsSource,
      '../../report/attempt-diagnostics.js',
    );
    expect(attachmentDiagnostics).toContain('AttachmentSkipReason');
    expect(attachmentDiagnostics).toContain('SkippedAttachment');
    expect(attachmentsSource).not.toContain("'../../attempt-diagnostics.js'");

    const scenariosSource = sourceOf('src/render/scenarios.ts');
    expect(
      namedImports(scenariosSource, '../report/attempt-diagnostics.js'),
    ).toContain('SkippedAttachment');
    expect(scenariosSource).not.toContain("'../attempt-diagnostics.js'");
  });
});
