import compat = require('tolkira/compat/cucumber-html-reporter');
import type {
  CompatResult,
  CucumberHtmlReporterOptions,
} from 'tolkira/compat/cucumber-html-reporter';

async function main(): Promise<void> {
  const options: compat.CucumberHtmlReporterOptions = {
    jsonFile: 'report.json',
    output: 'report.html',
  };
  const alsoOptions: CucumberHtmlReporterOptions = options;

  const result: compat.CompatResult = await compat.generate(
    alsoOptions,
    (error) => {
      const typed: Error | null | undefined = error;
      void String(typed);
    },
  );
  const alsoResult: CompatResult = result;

  const output: string = alsoResult.output;
  const warnings: string[] = alsoResult.warnings;
  const schema: number = alsoResult.summary.schemaVersion;
  void output.trim();
  void String(warnings);
  void String(schema);

  // @ts-expect-error -- the compat subpath has no default export
  void String(compat.default);
}

void main();
