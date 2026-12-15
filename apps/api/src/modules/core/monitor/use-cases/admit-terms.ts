import { isLegalDate } from '@api/contracts/types/time';
import { isBeforeToday } from '@api/modules/core/advisor/domain/relationship-expiry';
import { ReportRequestDueBeforeTodayError, ReportRequestDueInvalidError } from '../errors/monitor.errors';
import type { RequestTerms } from '../interfaces/report-request-store.interface';

/**
 * The due date an ask or a change states (OQ-12; `architecture.md` §12.5.6's task-247 row (3)): a real day in Chișinău,
 * and not before today there — as a grant's last day is judged, today itself admitted.
 */
export const admitTerms = (input: { readonly terms: RequestTerms; readonly now: Date }): void => {
  if (!isLegalDate(input.terms.dueDate)) throw new ReportRequestDueInvalidError();
  if (isBeforeToday({ expiresOn: input.terms.dueDate, now: input.now })) throw new ReportRequestDueBeforeTodayError();
};
