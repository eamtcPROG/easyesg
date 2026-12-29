import type { CreateReportRequest, ReportScope } from '@easyesg/contracts';
import type { ReportingPeriodValue } from '@easyesg/ui';
import { legalDate } from '@/lib/legal-date';
import type { YearPeriod } from './offered-years';

/**
 * What *Create the report* sends (task 312; §12.5.6's task-312 row): the period where the year is open, or the year to
 * open where it is not — never both, which the api refuses. The company's details go beside either, where any was given
 * (task 314).
 *
 * **`null` where a date is missing**, which the form has already said by then: the type says a period cannot be opened
 * without its first and last day, and this is where that is true.
 */
export const creationRequest = (input: {
  readonly entityId: string;
  /** The period holding the year, where one does. */
  readonly open?: Pick<YearPeriod, 'id'>;
  readonly period: ReportingPeriodValue;
  readonly scope: ReportScope;
  readonly entityDetails?: CreateReportRequest['entityDetails'];
}): CreateReportRequest | null => {
  const { entityId, open, period, scope, entityDetails } = input;
  const beside = { scope, ...(entityDetails === undefined ? {} : { entityDetails }) };
  if (open !== undefined) return { reportingPeriodId: open.id, ...beside };

  const periodStart = legalDate(period.start);
  const periodEnd = legalDate(period.end);
  if (periodStart === null || periodEnd === null) return null;
  return {
    periodToOpen: {
      reportingEntityId: entityId,
      fiscalYear: Number(period.fiscalYear),
      periodStart,
      periodEnd,
      dueDate: legalDate(period.due),
    },
    ...beside,
  };
};
