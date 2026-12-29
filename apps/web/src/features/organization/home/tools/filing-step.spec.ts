import { describe, expect, it } from 'vitest';
import { ENTITY_STATUS, MEMBERSHIP_ROLE, REPORT_STATUS, type AccountMembership, type ListedReportingPeriod } from '@easyesg/contracts';
import { ROUTES } from '@/lib/routes';
import { FILING_STEP, filingStepOf } from './filing-step';
import { toOverviewRows, type OverviewRow } from './overview';

const CHISINAU = 'Europe/Chisinau';

const aPeriod = (over: Partial<ListedReportingPeriod> = {}): ListedReportingPeriod => ({
  id: 'p1',
  reportingEntityId: 'e1',
  entityName: 'Alfa SRL',
  entityStatus: ENTITY_STATUS.ACTIVE,
  fiscalYear: 2026,
  periodStart: { date: '2026-01-01', timezone: CHISINAU },
  periodEnd: { date: '2026-12-31', timezone: CHISINAU },
  dueDate: null,
  templateVersion: '1.3.0',
  taxonomyVersion: '2026-05-01',
  priorPeriodId: null,
  entitySnapshotId: 's1',
  lockedAt: null,
  lockedBy: null,
  createdAt: 0,
  updatedAt: 0,
  report: null,
  resumeModule: null,
  ...over,
});

const rowOf = (over: Partial<ListedReportingPeriod> = {}): OverviewRow =>
  toOverviewRows({ periods: [aPeriod(over)], now: new Date('2026-09-07T12:00:00.000Z') })[0];

const as = (role: AccountMembership['role']) => ({ role }) as AccountMembership;
const EDITOR = as(MEMBERSHIP_ROLE.EDITOR);
const VIEWER = as(MEMBERSHIP_ROLE.VIEWER);

const REPORT = { id: 'r1', status: REPORT_STATUS.OPEN, validation: null, lastActivityAt: 1_000 };

/** What a filing's row on S-05 offers (FR-25; UX-13; task 288). */
describe('a filing’s next step', () => {
  it('opens the report a period has, at the step its row names', () => {
    const step = filingStepOf({ row: rowOf({ report: REPORT, resumeModule: 'B3' }), membership: EDITOR });

    expect(step).toEqual({ kind: FILING_STEP.OPEN, href: expect.stringMatching(/r1.*B3/iu) as string });
  });

  it('opens it for a viewer, a locked period and an archived entity alike — opening is a read', () => {
    const row = rowOf({ report: REPORT, resumeModule: 'B1', lockedAt: 1, entityStatus: ENTITY_STATUS.ARCHIVED });

    expect(filingStepOf({ row, membership: VIEWER })?.kind).toBe(FILING_STEP.OPEN);
  });

  it('starts one where the period has none, with its company and its year already chosen', () => {
    expect(filingStepOf({ row: rowOf(), membership: EDITOR })).toEqual({
      kind: FILING_STEP.START,
      href: `${ROUTES.REPORT_NEW}?entity=e1&year=2026`,
    });
  });

  it('says the period is locked, and says the entity is archived first where both hold', () => {
    expect(filingStepOf({ row: rowOf({ lockedAt: 1 }), membership: EDITOR })).toEqual({ kind: FILING_STEP.PERIOD_LOCKED });
    expect(
      filingStepOf({ row: rowOf({ lockedAt: 1, entityStatus: ENTITY_STATUS.ARCHIVED }), membership: EDITOR }),
    ).toEqual({ kind: FILING_STEP.ENTITY_ARCHIVED });
  });

  it('offers a reader who may not write nothing, and explains nothing', () => {
    expect(filingStepOf({ row: rowOf(), membership: VIEWER })).toBeNull();
    expect(filingStepOf({ row: rowOf(), membership: null })).toBeNull();
  });
});
