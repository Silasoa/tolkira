import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';

const ciDocs = readFileSync(new URL('../docs/CI.md', import.meta.url), 'utf8');
const agentInterface = readFileSync(
  new URL('../docs/AGENT-INTERFACE.md', import.meta.url),
  'utf8',
);
const architecture = readFileSync(
  new URL('../docs/ARCHITECTURE.md', import.meta.url),
  'utf8',
);

function normalized(text: string): string {
  return text.replaceAll(/\s+/g, ' ');
}

function jsonExampleAfter(marker: string): string {
  const start = agentInterface.indexOf(marker);
  if (start < 0) throw new Error(`Missing ${marker} in AGENT-INTERFACE.md`);
  const block = /```json\n([\s\S]*?)```/.exec(agentInterface.slice(start));
  if (block === null) {
    throw new Error(`Missing JSON block after ${marker}`);
  }
  return block[1] ?? '';
}

async function cli(argv: string[]) {
  let stdout = '';
  let stderr = '';
  const code = await runCli(argv, {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  });
  return { code, stdout, stderr };
}

describe('S5 index documentation and machine surfaces', () => {
  it('lists --index in --help with its details, baseline and output-surface roles', async () => {
    const help = await cli(['--help']);

    expect(help.code, help.stderr).toBe(0);
    expect(help.stderr).toBe('');
    expect(help.stdout).toContain('--index <file>');
    const indexLine =
      help.stdout.split('\n').find((line) => line.includes('--index <file>')) ??
      '';
    expect(indexLine).toMatch(/markdown/i);
    expect(indexLine).toMatch(/index/i);

    const detailsLine =
      help.stdout.split('\n').find((line) => line.includes('--details')) ?? '';
    expect(detailsLine).toContain('--index');

    const baselineLine =
      help.stdout
        .split('\n')
        .find((line) => line.includes('--baseline <file>')) ?? '';
    expect(baselineLine).toContain('--index');

    expect(normalized(help.stdout)).toMatch(/At least one of.{0,240}--index/);
  });

  it('adds index to --capabilities and keeps the documented capabilities example in sync', async () => {
    const first = await cli(['--capabilities']);
    const second = await cli(['--capabilities']);

    expect(first.code, first.stderr).toBe(0);
    expect(first.stderr).toBe('');
    expect(second.code, second.stderr).toBe(0);
    expect(second.stderr).toBe('');
    expect(second.stdout).toBe(first.stdout);
    expect(Buffer.byteLength(first.stdout, 'utf8')).toBeLessThan(4096);
    const document = JSON.parse(first.stdout) as {
      schemaVersion: number;
      outputs: Array<{ kind: string; flag: string; fileFlag?: string }>;
    };
    expect(document.schemaVersion).toBe(1);
    const indexOutput = document.outputs.find(
      (output) => output.kind === 'index',
    );
    expect(indexOutput).toEqual({ kind: 'index', flag: '--index' });
    expect(Object.keys(indexOutput ?? {})).toEqual(['kind', 'flag']);

    expect(agentInterface).toContain('"kind": "index"');
    expect(agentInterface).toContain('"flag": "--index"');
    const documented = JSON.parse(jsonExampleAfter('## Capabilities')) as {
      outputs: Array<{ kind: string; flag: string; fileFlag?: string }>;
    };
    expect(documented.outputs).toContainEqual({
      kind: 'index',
      flag: '--index',
    });
  });

  it('documents the --index contract in AGENT-INTERFACE.md', () => {
    const text = normalized(agentInterface);

    expect(agentInterface).toContain('--index <file>');
    expect(text).toMatch(/Markdown artifact index|artifact index/i);
    expect(agentInterface).toContain('## Artifacts');
    expect(text).toMatch(/RFC 3986|percent-encod/i);
    expect(text).toMatch(/No file artifacts were written before this index\./i);
    expect(text).toMatch(/At least one of.{0,240}--index/);
    expect(text).toMatch(/machine\/CI surface.{0,200}--index/i);
    expect(text).toMatch(
      /--index.{0,300}--baseline|--baseline.{0,300}--index/i,
    );
    expect(text).toMatch(/--index.{0,300}--details|--details.{0,300}--index/i);
    expect(text).toMatch(/planned manifest|requested manifest|manifest link/i);
    expect(text).toMatch(
      /manifest.{0,240}(?:fail|failure)|(?:fail|failure).{0,240}manifest/i,
    );
    expect(agentInterface).toContain('Index written to');
    expect(agentInterface).toContain('Cannot write index to');
    expect(text).toMatch(
      /cross[\s-]?(?:volume|drive)|different[\s-](?:volume|drive)|cannot be expressed relative/i,
    );
    expect(text).toMatch(/0600/);
    expect(text).toMatch(/atomic/i);

    const manifestStart = agentInterface.indexOf('## Run manifest');
    const manifestEnd = agentInterface.indexOf('## CI output');
    expect(manifestStart).toBeGreaterThanOrEqual(0);
    expect(manifestEnd).toBeGreaterThan(manifestStart);
    const manifestSection = normalized(
      agentInterface.slice(manifestStart, manifestEnd),
    );
    expect(manifestSection).toMatch(
      /`ci-markdown`.{0,160}`index`|`index`.{0,160}`ci-markdown`/i,
    );
  });

  it('documents the --index body, links, write order and failures in docs/CI.md', () => {
    const text = normalized(ciDocs);

    expect(ciDocs).toContain('--index <file>');
    expect(ciDocs).toContain('## Artifacts');
    expect(text).toMatch(/RFC 3986|percent-encod/i);
    expect(text).toMatch(/planned manifest|requested manifest|manifest link/i);
    expect(text).toMatch(
      /manifest.{0,240}(?:fail|failure)|(?:fail|failure).{0,240}manifest/i,
    );
    expect(ciDocs).toContain('Index written to');
    expect(ciDocs).toContain('Cannot write index to');
    expect(text).toMatch(/(?:ci file|--ci-out).{0,200}index.{0,200}manifest/i);
    expect(text).toMatch(
      /cross[\s-]?(?:volume|drive)|different[\s-](?:volume|drive)|cannot be expressed relative/i,
    );
    expect(text).toMatch(/0600/);
    expect(text).toMatch(/atomic/i);
    expect(text).toMatch(
      /--index.{0,300}--baseline|--baseline.{0,300}--index/i,
    );
    expect(text).toMatch(/--index.{0,300}--details|--details.{0,300}--index/i);
  });

  it('updates the CLI architecture notes for --index', () => {
    const text = normalized(architecture);

    expect(architecture).toContain('--index <file>');
    expect(text).not.toMatch(/not implemented yet/i);
    expect(text).toMatch(/(?:ci file|--ci-out).{0,200}index.{0,200}manifest/i);
  });
});
