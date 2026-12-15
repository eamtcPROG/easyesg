import { stateAsRead } from '@api/modules/core/advisor/domain/state-as-read';
import { RELATIONSHIP_STATE } from '@api/modules/core/advisor/models/advisor-relationship.model';
import type { ReportRequest } from '../models/report-request.model';

/**
 * Whether a request is open to either side today (`architecture.md` §12.5.6's task-247 row (c)): not withdrawn, and its
 * relationship active and not past its last day — read as `stateAsRead` reads it, before the night records the expiry.
 * A relationship that leaves active takes its requests out of both lists, a later grant being a new relationship. The
 * two lists, the acts on a request and S-07's notice all ask this.
 */
export const isOpenRequest = (input: { readonly request: ReportRequest; readonly now: Date }): boolean =>
  input.request.withdrawnAt === null &&
  stateAsRead({ relationship: input.request.relationship, now: input.now }) === RELATIONSHIP_STATE.ACTIVE;
