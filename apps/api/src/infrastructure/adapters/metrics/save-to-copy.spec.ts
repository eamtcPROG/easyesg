import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NFR_111_THRESHOLD_SECONDS, SAVE_TO_COPY } from './save-to-copy';

/**
 * NFR-111's instrument (task 249): the buckets, and the rules that read the series by name — `raise-to-dispatch.spec.ts`'s
 * hold, for its reason: a rename here that left the rules reading nothing would pass every other gate.
 */
describe('save-to-copy (task 249)', () => {
  it('has a bucket boundary at exactly NFR-111’s threshold, in ascending order', () => {
    expect(SAVE_TO_COPY.buckets).toContain(NFR_111_THRESHOLD_SECONDS);
    expect([...SAVE_TO_COPY.buckets].sort((a, b) => a - b)).toEqual(SAVE_TO_COPY.buckets);
  });

  /** Comment lines are not read: the header names the series too, and a check matching it would pass an empty rule. */
  const rules = readFileSync(join(__dirname, '../../../../../../infra/compose/prometheus/rules/monitor-shared-copy.yml'), 'utf8')
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('#'))
    .join('\n');

  it('has the recording rules read the series this instrument writes and no other', () => {
    const named = [...rules.matchAll(/\beasyesg_\w+?_(?:bucket|count|sum)\b/g)].map((match) =>
      match[0].replace(/_(?:bucket|count|sum)$/, ''),
    );
    expect(named.length).toBeGreaterThan(0);
    expect(new Set(named)).toEqual(new Set([SAVE_TO_COPY.name]));
  });

  // Prometheus 3 stores a classic histogram's bound as a float, so `le="10"` would select no series at all.
  it('has the recording rules read the share within NFR-111’s threshold at its own bucket, as Prometheus stores it', () => {
    expect(rules).toContain(`_bucket{le="${NFR_111_THRESHOLD_SECONDS.toFixed(1)}"}`);
  });
});
