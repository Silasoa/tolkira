import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { capabilitiesJson } from './cli/capabilities.js';
import { executePlan, type CliIO } from './cli/execute.js';
import { planCli } from './cli/plan.js';
import { HISTORY_LIMIT, HISTORY_LIMIT_MAX } from './history.js';
import { version } from './index.js';

export type { CliIO } from './cli/execute.js';

const USAGE = `Usage: tolkira <input...> [--out <file>] [--pdf <file>] [--email <file>] [options]

Generate one self-contained HTML report from Cucumber JSON, Messages, JUnit XML or Playwright JSON.

Options:
  -o, --out <file>     Output HTML file
      --static         Script-free static report with every view and detail open; needs --out or --pdf
      --pdf <file>     Write a PDF through the optional Playwright engine (default A4)
      --pdf-format <a4|letter> PDF paper format, exact lowercase (default a4); needs --pdf
      --pdf-paper <width>x<height> Custom PDF paper in millimetres (30-5000 each, up to 2 decimals, e.g. 100x150); needs --pdf, not --pdf-format
      --pdf-timeout <ms> PDF render deadline in milliseconds (default 300000); needs --pdf
      --pdf-header     Print the report title in the PDF header (default Tolkira report); off by default, needs --pdf
      --pdf-page-numbers Print page numbers in the PDF footer (language-neutral); off by default, needs --pdf
      --pdf-footer <text> Print custom literal footer text in the PDF; off by default, needs --pdf
      --pdf-sandbox    Launch Chromium with the OS sandbox (no silent fallback); off by default, needs --pdf
      --pdf-tagged     Generate best-effort tagged PDF structure with Chromium (off by default; needs --pdf; no compliance claim)
      --email <file>   Write an HTML email summary
      --email-limit <n> Failed rows (1 to 50, default 5); needs --email
      --email-errors   Opt-in short failure snippets (off by default); needs --email
      --email-meta     Include --meta entries in the email (off by default); needs --email
      --json           Print a stable JSON summary to stdout
      --details        Add JSON summary details, GitHub/generic source locations and Markdown detail lines; needs --json, --ci, --manifest or --index
      --fail-on <list> Exit 3 when a listed status matches; see below
      --ci <format>    Print a CI summary: github, azure, generic or markdown
      --ci-out <file>  Write the markdown CI summary to a file
      --history <file> Read and append an aggregate run history; needs --out
      --history-limit <n> Runs kept in that history (default ${HISTORY_LIMIT}, range 1 to ${HISTORY_LIMIT_MAX}); needs --history
      --baseline <file> Compare with an earlier schema-2 summary; needs --out, --pdf, --json, --ci markdown or --index
      --manifest <file> Write a JSON manifest of the run
      --index <file>   Write a Markdown artifact index linking the run's outputs
      --attachment-root <dir> Restrict Playwright attachment reads to this directory (repeatable)
      --playwright-group-by <project|file> Playwright grouping
      --slowest <n>    Show the n slowest executed, non-skipped scenarios (1 to 50); needs --out or --pdf
      --redact-paths   Opt-in home/absolute path redaction in producer failure, log and attachment text; off by default
      --title <text>   Report title, email subject/heading and Markdown CI heading
      --locale <tag>   Report, PDF and email language: en or de (default en); needs --out, --pdf or --email
      --meta key=value Add metadata (repeatable)
      --logo <file>    Embed a PNG, JPEG, GIF, WebP or SVG logo; needs --out
      --accent <color> Header accent as a hex colour, e.g. #1b5e20
      --max-size <mb>  Warn when the report or PDF exceeds this size (default 10)
      --capabilities   Print the JSON capabilities document and exit
  -h, --help           Show this help
  -v, --version        Show the version

At least one of --out, --pdf, --json, --ci, --email, --manifest or --index is required. --ci-out requires
--ci markdown. --history requires --out. --details with --history requires
--json, --ci, --manifest or --index; --out --history --details alone exits 2.
Without --ci-out, --ci writes only the
CI summary to stdout. --json and --ci markdown share stdout only with --ci-out;
--ci github, azure and generic always own stdout. Without --fail-on, failing tests
still exit 0. --fail-on takes a comma-separated list of failed, undefined,
ambiguous, pending, skipped or unknown and exits 3 after writing all outputs
when any executed scenario or the run status matches; exit precedence is 2, 1,
3, 0.`;

const DEFAULT_IO: CliIO = {
  stdout: (text) => process.stdout.write(text),
  stderr: (text) => process.stderr.write(text),
};

export async function runCli(
  argv: string[],
  io: CliIO = DEFAULT_IO,
): Promise<number> {
  const planned = await planCli(argv);
  if (!planned.ok) {
    io.stderr(
      planned.kind === 'usage'
        ? USAGE
        : `tolkira: ${planned.message}\n\n${USAGE}`,
    );
    return 2;
  }
  const action = planned.action;
  if (action.kind === 'help') {
    io.stdout(USAGE);
    return 0;
  }
  if (action.kind === 'version') {
    io.stdout(`${version}\n`);
    return 0;
  }
  if (action.kind === 'capabilities') {
    io.stdout(capabilitiesJson());
    return 0;
  }
  return executePlan(action.plan, io);
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(entry);
  } catch {
    return false;
  }
}

if (isMainModule()) {
  void runCli(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
    return code;
  });
}
