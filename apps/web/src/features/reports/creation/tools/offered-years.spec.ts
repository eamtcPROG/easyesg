import { describe, expect, it } from 'vitest';
import type { ListedReportingPeriod } from '@easyesg/contracts';
import { isChoosable, offeredYears, YEAR_STANDING, yearPeriod, type YearPeriod } from './offered-years';

const day = (date: string) => ({ date, timezone: 'Europe/Chisinau' });

const held = (fiscalYear: number, over: Partial<YearPeriod> = {}): YearPeriod => ({
  id: `p${String(fiscalYear)}`,
  entityId: 'e1',
  fiscalYear,
  start: day(`${String(fiscalYear)}-01-01`),
  end: day(`${String(fiscalYear)}-12-31`),
  due: null,
  templateVersion: '1.3.0',
  taxonomyVersion: '2026-05-01',
  reported: false,
  locked: false,
  ...over,
});

const administrator = { currentYear: 2026, mayOpen: true } as const;
const editor = { currentYear: 2026, mayOpen: false } as const;
const listed = (years: ReturnType<typeof offeredYears>) => years.map(({ year, standing }) => [year, standing]);

describe('the years an Administrator is offered (S-39, task 312)', () => {
  it('are the next year and the last five, newest first, each to be opened', () => {
    const years = offeredYears({ ...administrator, periods: [], entityId: 'e1' });
    expect(years.map(({ year }) => year)).toEqual([2027, 2026, 2025, 2024, 2023, 2022, 2021]);
    expect(years.every(({ standing }) => standing === YEAR_STANDING.TO_OPEN)).toBe(true);
  });

  it('say which are open, which have a report and which are locked — a report before a lock', () => {
    const years = offeredYears({
      ...administrator,
      entityId: 'e1',
      periods: [
        held(2026),
        held(2025, { reported: true }),
        held(2024, { reported: true, locked: true }),
        held(2023, { locked: true }),
      ],
    });
    expect(listed(years).slice(1, 5)).toEqual([
      [2026, YEAR_STANDING.OPEN],
      [2025, YEAR_STANDING.REPORTED],
      [2024, YEAR_STANDING.REPORTED],
      [2023, YEAR_STANDING.LOCKED],
    ]);
    expect(years.filter(isChoosable).map(({ year }) => year)).toEqual([2027, 2026, 2022, 2021]);
    expect(years.find(({ year }) => year === 2026)?.period?.id).toBe('p2026');
  });

  it('take in an open year outside the range, and leave out one that can take no report', () => {
    const years = offeredYears({
      ...administrator,
      entityId: 'e1',
      periods: [held(2018), held(2017, { reported: true }), held(2016, { locked: true })],
    });
    expect(years.at(-1)).toMatchObject({ year: 2018, standing: YEAR_STANDING.OPEN });
    expect(years).toHaveLength(8);
  });

  it('read nothing from another company’s periods', () => {
    const years = offeredYears({ ...administrator, entityId: 'e1', periods: [held(2026, { entityId: 'e2' })] });
    expect(years.find(({ year }) => year === 2026)?.standing).toBe(YEAR_STANDING.TO_OPEN);
  });

  it('are the plain range until a company is chosen', () => {
    const years = offeredYears({ ...administrator, periods: [held(2026, { reported: true }), held(2018)] });
    expect(years).toHaveLength(7);
    expect(years.every(({ standing }) => standing === YEAR_STANDING.TO_OPEN)).toBe(true);
  });
});

describe('the years an editor is offered', () => {
  it('are the ones that exist, whatever their distance, those that take no report saying so', () => {
    const years = offeredYears({
      ...editor,
      entityId: 'e1',
      periods: [held(2018, { locked: true }), held(2025, { reported: true }), held(2026)],
    });
    expect(listed(years)).toEqual([
      [2026, YEAR_STANDING.OPEN],
      [2025, YEAR_STANDING.REPORTED],
      [2018, YEAR_STANDING.LOCKED],
    ]);
  });

  it('are none where the company has none', () => {
    expect(offeredYears({ ...editor, entityId: 'e1', periods: [held(2026, { entityId: 'e2' })] })).toEqual([]);
  });

  it('are the years open in any company until one is chosen, each once and nobody’s yet', () => {
    const years = offeredYears({
      ...editor,
      periods: [held(2025), held(2026), held(2026, { entityId: 'e2' }), held(2024, { reported: true })],
    });
    expect(years).toEqual([
      { year: 2026, standing: YEAR_STANDING.OPEN },
      { year: 2025, standing: YEAR_STANDING.OPEN },
    ]);
  });
});

describe('yearPeriod', () => {
  const row = {
    id: 'p1',
    reportingEntityId: 'e1',
    fiscalYear: 2026,
    periodStart: day('2026-04-01'),
    periodEnd: day('2027-03-31'),
    dueDate: day('2027-06-30'),
    templateVersion: '1.3.0',
    taxonomyVersion: '2026-05-01',
    lockedAt: null,
    report: null,
  } as ListedReportingPeriod;

  it('keeps what the screen states, and reads a report and a lock from the row', () => {
    expect(yearPeriod(row)).toEqual(
      held(2026, { id: 'p1', start: day('2026-04-01'), end: day('2027-03-31'), due: day('2027-06-30') }),
    );
    expect(yearPeriod({ ...row, lockedAt: 1 }).locked).toBe(true);
    expect(yearPeriod({ ...row, report: {} as ListedReportingPeriod['report'] }).reported).toBe(true);
  });
});
