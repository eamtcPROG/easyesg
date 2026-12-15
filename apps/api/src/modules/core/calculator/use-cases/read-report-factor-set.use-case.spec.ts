import type { FactorSet } from '../models/factor-set.model';
import {
  FY2026_REPORT,
  FakeCalcReports,
  FakeCalcRunStore,
  FakeCalcSourceStore,
  FakeFactorSets,
  SHIPPED_LIKE_SET,
} from '../testing/calculator.fakes';
import { ReadReportFactorSet } from './read-report-factor-set.use-case';

describe('ReadReportFactorSet (task 236; §12.5.6’s task-236 row (3))', () => {
  const build = (set: FactorSet | null = SHIPPED_LIKE_SET) => {
    const runs = new FakeCalcRunStore(new FakeCalcSourceStore());
    const factorSets = new FakeFactorSets(set);
    return { runs, factorSets, read: new ReadReportFactorSet(new FakeCalcReports(), runs, factorSets) };
  };

  it('answers the set in force for the period’s start before any run — the one a run would use', async () => {
    const { read, factorSets } = build();
    await expect(read.execute({ reportId: FY2026_REPORT.reportId })).resolves.toEqual({
      report: FY2026_REPORT,
      factorSet: SHIPPED_LIKE_SET,
    });
    expect(factorSets.asked).toEqual([{ country: 'MD', periodStart: '2026-01-01' }]);
  });

  it('answers the latest run’s pinned set once there is a run, asking nothing of the set in force', async () => {
    const { read, runs, factorSets } = build();
    await runs.record({ reportId: FY2026_REPORT.reportId, factorSet: SHIPPED_LIKE_SET.pin });
    await expect(read.execute({ reportId: FY2026_REPORT.reportId })).resolves.toMatchObject({ factorSet: SHIPPED_LIKE_SET });
    expect(factorSets.asked).toEqual([]);
  });

  it('answers no set where the run’s pin no longer reads, never the set in force in its place', async () => {
    const { read, runs, factorSets } = build();
    await runs.record({ reportId: FY2026_REPORT.reportId, factorSet: { country: 'md', revision: 99 } });
    await expect(read.execute({ reportId: FY2026_REPORT.reportId })).resolves.toMatchObject({ factorSet: null });
    expect(factorSets.asked).toEqual([]);
  });

  it('answers no set where none serves the period, and nothing for a report the tenant cannot see', async () => {
    await expect(build(null).read.execute({ reportId: FY2026_REPORT.reportId })).resolves.toMatchObject({ factorSet: null });
    await expect(build().read.execute({ reportId: 'elsewhere' })).resolves.toBeNull();
  });
});
