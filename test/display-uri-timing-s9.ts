import { displayUri } from '../src/summary.js';

export interface TimedDisplay {
  /** Median duration in milliseconds after one warmup call. */
  ms: number;
  display: string;
}

export function measured(uri: string, runs = 5): TimedDisplay {
  displayUri(uri);
  const samples: number[] = [];
  let display = '';
  for (let run = 0; run < runs; run += 1) {
    const started = performance.now();
    display = displayUri(uri);
    samples.push(performance.now() - started);
  }
  samples.sort((left, right) => left - right);
  return { ms: samples[Math.floor(samples.length / 2)]!, display };
}
