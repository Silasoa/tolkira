import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const logoSource = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'src',
  'cli',
  'logo.ts',
);

let bundlePromise: Promise<string> | undefined;

function logoBundle(): Promise<string> {
  bundlePromise ??= build({
    entryPoints: [logoSource],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    logLevel: 'silent',
  }).then((result) => {
    const text = result.outputFiles?.[0]?.text;
    if (text === undefined) throw new Error('esbuild produced no logo bundle');
    return text;
  });
  return bundlePromise;
}

type LogoChildOutcome =
  | { ok: true; uri: string; ms: number }
  | { ok: false; message: string; ms: number };

export interface LogoChildResult {
  timedOut: boolean;
  status: number | null;
  elapsedMs: number;
  outcome: LogoChildOutcome | undefined;
  stderr: string;
}

export async function runReadLogoInChild(
  file: string,
  timeoutMs = 2000,
): Promise<LogoChildResult> {
  const code = await logoBundle();
  const script = `${code}
const file = ${JSON.stringify(file)};
const started = performance.now();
try {
  const uri = await readLogo(file);
  console.log(JSON.stringify({ ok: true, uri, ms: performance.now() - started }));
} catch (error) {
  console.log(JSON.stringify({
    ok: false,
    message: error instanceof Error ? error.message : String(error),
    ms: performance.now() - started,
  }));
}
`;
  const started = performance.now();
  const result = spawnSync(
    process.execPath,
    ['--input-type=module', '-e', script],
    {
      encoding: 'utf8',
      timeout: timeoutMs,
      killSignal: 'SIGKILL',
    },
  );
  const elapsedMs = performance.now() - started;
  const error = result.error as NodeJS.ErrnoException | undefined;
  const timedOut = error?.code === 'ETIMEDOUT';
  const stdout = result.stdout ?? '';
  let outcome: LogoChildOutcome | undefined;
  if (!timedOut && result.status === 0 && stdout.trim() !== '') {
    outcome = JSON.parse(stdout.trim()) as LogoChildOutcome;
  }
  return {
    timedOut,
    status: result.status,
    elapsedMs,
    outcome,
    stderr: result.stderr ?? '',
  };
}
