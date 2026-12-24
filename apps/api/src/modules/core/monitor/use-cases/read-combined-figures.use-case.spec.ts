import { REPORT_SCOPE } from '@api/modules/core/disclosure/models/report.model';
import { COMPLETION_STATUS } from '@api/modules/core/validation/models/roll-up.model';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { SHARED_REPORT_STATE, type SharedReport } from '../models/shared-copy.model';
import { aReportRequest } from '../testing/monitor.fakes';
import { FakeFigureVocabulary, FakePortfolioReads, FakePrecision, listingOf } from '../testing/portfolio.fakes';
import { ReadCombinedFigures } from './read-combined-figures.use-case';

const NOW = new Date('2027-01-15T10:00:00.000Z');
const named = (reportId: string) => ({ reportId, scope: REPORT_SCOPE.BASIC, namedAt: NOW });
const progress = (state: SharedReport['state']): SharedReport => ({
  state,
  completionStatus: COMPLETION_STATUS.IN_PROGRESS,
  completionPercent: 50,
  filedOn: state === SHARED_REPORT_STATE.FILED ? { date: '2027-01-10', timezone: 'Europe/Chisinau' } : null,
});
const scope1 = (requestId: string, value: string) => ({
  requestId,
  figure: { elementKey: 'GrossScope1GreenhouseGasEmissions', dimensionKey: '', ordinal: 0, value, unitCode: 'tCO2e' },
});

const world = () => {
  const requests = [
    aReportRequest({ id: 'zeta', clientName: 'Zeta SRL', clientOrganizationId: 'client-z', named: named('rz') }),
    aReportRequest({ id: 'alfa', clientName: 'Alfa SA', clientOrganizationId: 'client-a', named: named('ra') }),
    aReportRequest({ id: 'old', clientName: 'Alfa SA', clientOrganizationId: 'client-a', fiscalYear: 2025, named: named('ro') }),
    aReportRequest({ id: 'waiting', clientName: 'Beta', clientOrganizationId: 'client-b' }),
  ];
  const reads = new FakePortfolioReads(
    new Map([
      ['zeta', progress(SHARED_REPORT_STATE.DRAFT)],
      ['alfa', progress(SHARED_REPORT_STATE.FILED)],
      ['old', progress(SHARED_REPORT_STATE.FILED)],
    ]),
    [
      scope1('zeta', '4'),
      scope1('alfa', '6'),
      scope1('old', '100'),
      {
        requestId: 'alfa',
        figure: { elementKey: 'EnergyConsumptionFromFuels', dimensionKey: 'RenewableEnergyMember', ordinal: 0, value: '3', unitCode: 'MWh' },
      },
    ],
  );
  return { requests, reads };
};
const administrator = { accountId: 'admin', role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR, locale: 'en' } as const;

const read = (input: { limits?: Map<string, readonly string[]> } = {}) => {
  const { requests, reads } = world();
  return {
    reads,
    use: new ReadCombinedFigures(listingOf({ requests, limits: input.limits, now: NOW }), reads, new FakeFigureVocabulary(), new FakePrecision(), new FakePrecision()),
  };
};

describe('ReadCombinedFigures (task 250.2; FR-224)', () => {
  it('shows the newest year by default, a row per client by name, the seven defaults and totals of that year alone', async () => {
    const figures = await read().use.execute(administrator);
    expect(figures.years).toEqual([2026, 2025]);
    expect(figures.year).toBe(2026);
    expect(figures.rows.map((row) => row.clientName)).toEqual(['Alfa SA', 'Zeta SRL']);
    expect(figures.columns).toHaveLength(7);
    expect(figures.totals[0]).toEqual([{ unit: 'tCO2e', value: '10', places: 2, rows: 2, draftRows: 1, fromDrafts: '4' }]);
  });

  it('shows the year asked, and a member the copy holds is offered and may be shown (AC-1)', async () => {
    const { use } = read();
    expect((await use.execute({ ...administrator, year: 2025 })).totals[0][0].value).toBe('100');
    const asked = await use.execute({ ...administrator, columns: ['EnergyConsumptionFromFuels~RenewableEnergyMember', 'Nope', '~'] });
    expect(asked.columns.map((column) => [column.element, column.member])).toEqual([
      ['EnergyConsumptionFromFuels', 'RenewableEnergyMember'],
    ]);
    expect(asked.rows.map((row) => row.figures[0]?.value ?? null)).toEqual(['3', null]);
  });

  it('filters by the state the figures come from and by the client’s name, the totals following', async () => {
    const { use } = read();
    const drafts = await use.execute({ ...administrator, from: SHARED_REPORT_STATE.DRAFT });
    expect(drafts.rows.map((row) => row.clientName)).toEqual(['Zeta SRL']);
    expect(drafts.totals[0][0]).toMatchObject({ value: '4', rows: 1 });
    expect((await use.execute({ ...administrator, q: 'zeta' })).rows.map((row) => row.requestId)).toEqual(['zeta']);
  });

  it('gives an officer’s table and totals no figure of a client not assigned to them (AC-5)', async () => {
    const { use, reads } = read({ limits: new Map([['officer', ['client-z']]]) });
    const figures = await use.execute({ accountId: 'officer', role: MEMBERSHIP_ROLE.VIEWER, locale: 'en' });
    expect(figures.rows.map((row) => row.requestId)).toEqual(['zeta']);
    expect(figures.totals[0][0]).toMatchObject({ value: '4', rows: 1 });
    expect(figures.years).toEqual([2026]);
    expect(reads.asked.flat()).toEqual(['zeta']);
  });

  it('answers no year and no rows where nothing is shared, without reading figures', async () => {
    const reads = new FakePortfolioReads();
    const use = new ReadCombinedFigures(listingOf({ requests: [aReportRequest()], now: NOW }), reads, new FakeFigureVocabulary(), new FakePrecision(), new FakePrecision());
    expect(await use.execute(administrator)).toMatchObject({ years: [], year: null, rows: [] });
    expect(reads.asked).toEqual([]);
  });
});
