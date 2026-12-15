import {
  RELATIONSHIP_STATE,
  type ClientReportRequest,
  type GrantMonitoringAccessRequest,
  type MonitoringAccessEntry,
} from '@easyesg/contracts';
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

/** A report request and the monitoring organization that asked it, as a naming dialogue reads them (task 247). */
export interface NamingSubject {
  readonly monitorName: string;
  readonly request: ClientReportRequest;
}

/**
 * The open request a naming dialogue is about (task 247.2; FR-222): one of a granted monitor's, as the region was read —
 * or none, for a request since withdrawn, a monitor no longer granted or an address naming nothing here, which the
 * dialogue says in one sentence rather than offering a naming the api would refuse.
 */
export const namingSubject = (input: {
  readonly entries: readonly MonitoringAccessEntry[];
  readonly requestId: string | null;
}): NamingSubject | null => {
  if (input.requestId === null) return null;
  for (const entry of input.entries) {
    if (entry.state !== RELATIONSHIP_STATE.ACTIVE) continue;
    const request = entry.requests.find((candidate) => candidate.id === input.requestId);
    if (request !== undefined) return { monitorName: entry.monitorName, request };
  }
  return null;
};
