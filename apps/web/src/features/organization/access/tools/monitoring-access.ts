import type { GrantMonitoringAccessRequest } from '@easyesg/contracts';
import { legalDate } from '@/lib/legal-date';

/**
 * S-16's *Monitoring access* as decisions (task 246.2; FR-218 … FR-220; `architecture.md` §12.5.6's task-246 row (3)):
 * the grant a review sends, and the record's page size. Pure, so each is a unit case. Which entry a dialogue
 * acts on is `advisor-access.ts`'s `entryFor`, read by both regions; the decline's bound is its
 * `DECLINE_REASON_MAX_LENGTH`, the same 500 characters on both routes.
 */

/** How many openings a page of the record shows — a record read, not a list worked, so the size is fixed. */
export const MONITORING_OPENINGS_PER_PAGE = 10;

/**
 * The grant a review sends: the last day in the reporter's zone, or none (`legal-date.ts` says why the zone is the
 * reporter's). A monitor reads no entity set (the row's (6)), so the last day is the whole of it.
 */
export const monitoringGrantRequest = (input: { readonly lastDay: string }): GrantMonitoringAccessRequest => ({
  expiresOn: legalDate(input.lastDay),
});
