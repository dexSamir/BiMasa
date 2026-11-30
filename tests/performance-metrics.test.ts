import {expect, it} from 'vitest';
import {performanceMetrics} from '../apps/server/src/performance-metrics';

it('aggregates a bounded sample and logs only numeric performance fields', () => {
  const lines: string[] = [];
  const metrics = performanceMetrics(line => lines.push(line));
  for (let index = 0; index < 600; index++) {
    const sample = {
      kind: 'serialize' as const,
      ms: 4, depth: 2, rooms: 3, bytes: 10_000,
      payload: 'must never be recorded',
    };
    metrics.observe(sample);
  }
  metrics.close();
  expect(lines).toHaveLength(1);
  expect(lines[0]).not.toContain('must never be recorded');
  expect(JSON.parse(lines[0]!)).toMatchObject({
    event: 'bimasa.performance',
    roomCount: 3,
    peakDepth: 2,
    timingsMs: {serialize: {count: 600, samples: 512, p50: 4, p95: 4, max: 4}},
    snapshotBytes: {count: 600, samples: 512, p50: 10_000, p95: 10_000, max: 10_000},
  });
});
