import type { LegalDate, ListedReportingPeriod } from '@easyesg/contracts';
import { fiscalYearChoices } from '@/lib/period-fields';

/**
 * What S-39 needs to know of a period: whose year it is, whether a report can still be started in it, and what the
 * screen states of it — its dates, and the versions a report on it would pin. The rest of the row stays on the server.
 */
export interface YearPeriod {
  readonly id: string;
  readonly entityId: string;
  readonly fiscalYear: number;
  readonly start: LegalDate;
  readonly end: LegalDate;
  readonly due: LegalDate | null;
  readonly templateVersion: string;
  readonly taxonomyVersion: string;
  readonly reported: boolean;
  readonly locked: boolean;
}

export const yearPeriod = (period: ListedReportingPeriod): YearPeriod => ({
  id: period.id,
  entityId: period.reportingEntityId,
  fiscalYear: period.fiscalYear,
  start: period.periodStart,
  end: period.periodEnd,
  due: period.dueDate,
  templateVersion: period.templateVersion,
  taxonomyVersion: period.taxonomyVersion,
  reported: period.report !== null,
  locked: period.lockedAt !== null,
});

/** Where a year stands for a new report: two it can be started in, and two it cannot, each saying which. */
export const YEAR_STANDING = {
  /** No period holds it: creating the report opens it. */
  TO_OPEN: 'to_open',
  /** Its period is open and holds no report. */
  OPEN: 'open',
  REPORTED: 'reported',
  LOCKED: 'locked',
} as const;

export type YearStanding = (typeof YEAR_STANDING)[keyof typeof YEAR_STANDING];

export interface OfferedYear {
  readonly year: number;
  readonly standing: YearStanding;
  /** The period holding the year — absent where none does, and while it is not known whose year it is. */
  readonly period?: YearPeriod;
}

/** Whether a report can be started for the year. */
export const isChoosable = ({ standing }: OfferedYear): boolean =>
  standing === YEAR_STANDING.TO_OPEN || standing === YEAR_STANDING.OPEN;

/**
 * **A report is said before a lock**: a filed year is usually both, and *it has a report* is the one of the two a reader
 * can act on — the report is in the list.
 */
const standingOf = (period: YearPeriod | undefined): YearStanding => {
  if (period === undefined) return YEAR_STANDING.TO_OPEN;
  if (period.reported) return YEAR_STANDING.REPORTED;
  return period.locked ? YEAR_STANDING.LOCKED : YEAR_STANDING.OPEN;
};

/**
 * The years S-39 lists, newest first (task 312; `design_spec.md` S-39 as amended 29 Dec 2026).
 *
 * **An Administrator is offered S-14's years** — the last five and the next — and any other the company already has open,
 * since a year outside the range that is waiting for its report must not be unreachable here. **An editor is offered the
 * years that exist**, because opening one is the Administrator's (FR-21). In both lists a year that cannot take a report
 * stays, and says why (UX-13).
 *
 * **Before a company is chosen** nobody's periods apply. The Administrator reads the plain range; the editor reads the
 * years open in any of the companies, which is as much as can be true of all of them. Choosing the company settles it.
 */
export const offeredYears = (input: {
  /** Chișinău's year, read on the server. */
  readonly currentYear: number;
  /** Every period the organization has, whichever company's. */
  readonly periods: readonly YearPeriod[];
  readonly entityId?: string;
  /** Whether the reader may open a year (FR-21). */
  readonly mayOpen: boolean;
}): readonly OfferedYear[] => {
  const { currentYear, periods, entityId, mayOpen } = input;
  const range = mayOpen ? fiscalYearChoices({ currentYear, takenYears: [] }).map(({ year }) => year) : [];

  if (entityId === undefined) {
    if (mayOpen) return range.map((year) => ({ year, standing: YEAR_STANDING.TO_OPEN }));
    const open = periods.filter((period) => standingOf(period) === YEAR_STANDING.OPEN);
    return newestFirst(open.map(({ fiscalYear }) => fiscalYear)).map((year) => ({ year, standing: YEAR_STANDING.OPEN }));
  }

  const ofCompany = new Map(
    periods.filter((period) => period.entityId === entityId).map((period) => [period.fiscalYear, period]),
  );
  const beyond = [...ofCompany.values()]
    .filter((period) => !mayOpen || standingOf(period) === YEAR_STANDING.OPEN)
    .map(({ fiscalYear }) => fiscalYear);

  return newestFirst([...range, ...beyond]).map((year) => {
    const period = ofCompany.get(year);
    return { year, standing: standingOf(period), period };
  });
};

const newestFirst = (years: readonly number[]): readonly number[] =>
  [...new Set(years)].toSorted((left, right) => right - left);
