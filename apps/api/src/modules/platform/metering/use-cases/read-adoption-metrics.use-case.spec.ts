import type { TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import type { MetricThresholds } from '../domain/metric-thresholds';
import { MetricsPeriodInvalidError } from '../errors/adoption-metrics.errors';
import type { AdoptionMetricsStore, MeteredCounts, PeriodSegments } from '../interfaces/adoption-metrics-store.interface';
import { ReadAdoptionMetrics } from './read-adoption-metrics.use-case';

const SEGMENTS: PeriodSegments = { organizationIds: ['org-a', 'org-b'], locales: ['ro', 'ru'], legalForms: ['srl'] };
const COUNTS: MeteredCounts = {
  completing: { organizations: 12 },
  exports: { pdf: 30, xlsx: 10, organizations: 12 },
  completion: { averageMs: 3_600_000, organizations: 9 },
  funnel: [
    { step: 'B1', reached: 20, completed: 18, medianMs: 60_000, organizations: 15 },
    { step: 'review', reached: 12, completed: 11, medianMs: 120_000, organizations: 12 },
  ],
  tickets: new Map([['B1', 3]]),
  rules: [{ ruleKey: 'b8-headcount', firings: 42, organizations: 4 }],
};

const taxonomy = {
  pinFor: () => ({ standard: 'vsme', taxonomyVersion: '2026-05-01', templateVersion: '1.3.0' }),
  taxonomy: () => ({ modules: ['B1', 'B2', 'C1'] }),
} as unknown as TaxonomyRegistry;

const build = (over: { thresholds?: MetricThresholds; plans?: ReadonlyMap<string, string | null> } = {}) => {
  const asked: Parameters<AdoptionMetricsStore['read']>[0][] = [];
  const admitted: (readonly string[] | null)[] = [];
  const store: AdoptionMetricsStore = {
    read: async (query) => {
      asked.push(query);
      admitted.push(await query.admit(SEGMENTS));
      return { segments: SEGMENTS, counts: COUNTS };
    },
  };
  const plans = {
    planOf: () => Promise.resolve(over.plans ?? new Map<string, string | null>([['org-a', null], ['org-b', null]])),
  };
  const thresholds = over.thresholds ?? new Map([['completing_organizations', 10], ['module_funnel', 16], ['rule_firings', 10]]);
  const use = new ReadAdoptionMetrics(store, plans, taxonomy, { thresholds: () => thresholds }, () => '2026-11-30');
  return { use, asked, admitted };
};

describe('ReadAdoptionMetrics (tasks 69.1, 69.3, 69.4)', () => {
  it('reads the rolling 90 days by default, the Basic modules of the version in force as the funnel', async () => {
    const { use, asked } = build();
    const metrics = await use.execute({ requesterId: 'operator' });
    expect(metrics.period).toEqual({ from: '2026-09-02', to: '2026-11-30' });
    expect(asked[0]).toMatchObject({ funnelModules: ['B1', 'B2'], topRules: 10, locale: null, legalForm: null });
    expect(metrics.funnel.map((row) => row.step)).toEqual(['B1', 'B2', 'review']);
  });

  it('marks each figure against its own metric’s threshold, and every figure of a metric with none set', async () => {
    const { use } = build();
    const metrics = await use.execute({ requesterId: 'operator' });
    expect(metrics.completingOrganizations).toEqual({ value: 12, contributing: 12, lowConfidence: false });
    // No threshold set for exports, completion time or the rate.
    expect(metrics.exportsByFormat).toEqual({ pdf: 30, xlsx: 10, contributing: 12, lowConfidence: true });
    expect(metrics.averageCompletionMs).toEqual({ value: 3_600_000, contributing: 9, lowConfidence: true });
    expect(metrics.exportUsageRate).toEqual({ value: 0.25, contributing: 12, lowConfidence: true });
    expect(metrics.ruleFirings).toEqual([{ ruleKey: 'b8-headcount', firings: 42, contributing: 4, lowConfidence: true }]);
  });

  it('fills the funnel’s rows, stalled the difference, a row nobody reached as zeros, and no tickets on review', async () => {
    const { use } = build();
    const { funnel } = await use.execute({ requesterId: 'operator' });
    expect(funnel).toEqual([
      { step: 'B1', reached: 20, completed: 18, stalled: 2, medianMs: 60_000, supportTickets: 3, contributing: 15, lowConfidence: true },
      { step: 'B2', reached: 0, completed: 0, stalled: 0, medianMs: null, supportTickets: 0, contributing: 0, lowConfidence: true },
      { step: 'review', reached: 12, completed: 11, stalled: 1, medianMs: 120_000, supportTickets: null, contributing: 12, lowConfidence: true },
    ]);
  });

  it('offers the plans the period’s organizations are on — none while billing answers none — and narrows to one', async () => {
    const all = build();
    expect((await all.use.execute({ requesterId: 'operator' })).options.plans).toEqual(['none']);
    expect(all.admitted).toEqual([null]);

    const none = build();
    await none.use.execute({ requesterId: 'operator', plan: 'none' });
    expect(none.admitted).toEqual([['org-a', 'org-b']]);

    const other = build();
    await other.use.execute({ requesterId: 'operator', plan: 'pro' });
    expect(other.admitted).toEqual([[]]);
  });

  it('refuses a period that is not one', async () => {
    const { use } = build();
    await expect(use.execute({ requesterId: 'operator', from: '2026-05-01', to: '2026-04-01' })).rejects.toThrow(
      MetricsPeriodInvalidError,
    );
  });
});
