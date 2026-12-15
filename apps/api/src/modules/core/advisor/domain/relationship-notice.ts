import {
  RELATIONSHIP_NOTICE,
  RELATIONSHIP_NOTICE_SIDE,
  type RelationshipNotice,
  type RelationshipNoticeSide,
} from '@api/contracts/advisor-relationship-notice';
import { NOTIFICATION_CATEGORY, type NotificationCategoryKey } from '@api/contracts/notification.port';
import { daysBetween } from '@api/modules/core/validation/domain/notice-days';
import { calendarDateIn, type LegalDate } from '@api/contracts/types/time';
import { ORGANIZATION_TYPE } from '@api/modules/core/organization/models/organization.model';
import { RELATIONSHIP_ACT, type RelationshipAct } from './relationship-transition';

/**
 * Whether a relationship's expiry, and the lead times before it, are told **as FR-203's notices** (§12.5.6's task-246
 * row (5)): an advisor's are. A monitor's are FR-228's, told in its own category and event since task 251.1 (§12.5.6's
 * task-251 row (2)). The one answer the night's use case and its directory both read.
 */
export const isToldOfExpiry = (relationship: { readonly organizationType: string }): boolean =>
  relationship.organizationType === ORGANIZATION_TYPE.ADVISOR;

/**
 * The category whose `leadTimesDays` a relationship's expiring notices are raised at: `advisor.relationship` for an
 * advisor's (182/154), `monitoring.relationship` for a monitor's (FR-219 behaviour 6; task 251.1) — each configuration
 * (AD-4), published on A-17.
 */
export const expiryCategoryOf = (relationship: { readonly organizationType: string }): NotificationCategoryKey =>
  isToldOfExpiry(relationship)
    ? NOTIFICATION_CATEGORY.ADVISOR_RELATIONSHIP
    : NOTIFICATION_CATEGORY.MONITORING_RELATIONSHIP;

/**
 * Which of FR-203's notices each act tells (task 121.1; 182/141, 182/140, 182/154). A `Record` over the act vocabulary,
 * so an act added to the transition table without a notice does not compile — no firm gains or loses access silently
 * (UC-211's goal). The request is not an act on a relationship but its creation, and tells `requested`.
 */
export const NOTICE_OF_ACT: Readonly<Record<RelationshipAct, RelationshipNotice>> = {
  [RELATIONSHIP_ACT.GRANT]: RELATIONSHIP_NOTICE.GRANTED,
  [RELATIONSHIP_ACT.CHANGE]: RELATIONSHIP_NOTICE.CHANGED,
  [RELATIONSHIP_ACT.DECLINE]: RELATIONSHIP_NOTICE.DECLINED,
  [RELATIONSHIP_ACT.REVOKE]: RELATIONSHIP_NOTICE.REVOKED,
  [RELATIONSHIP_ACT.END]: RELATIONSHIP_NOTICE.ENDED,
  [RELATIONSHIP_ACT.EXPIRE]: RELATIONSHIP_NOTICE.EXPIRED,
};

const CLIENT: readonly RelationshipNoticeSide[] = [RELATIONSHIP_NOTICE_SIDE.CLIENT];
const FIRM: readonly RelationshipNoticeSide[] = [RELATIONSHIP_NOTICE_SIDE.FIRM];
const BOTH: readonly RelationshipNoticeSide[] = [RELATIONSHIP_NOTICE_SIDE.CLIENT, RELATIONSHIP_NOTICE_SIDE.FIRM];

/**
 * Who each notice reaches — 182/154, as FR-203 behaviour 3 states it: **every Organization Administrator of the client**
 * of a request and of an ending by the firm; **the firm's Advisor Administrator** — its Organization Administrator, not a
 * role of its own (`actors.md` AD; 182/2, 182/8) — of a grant, a change, a decline and a revocation; **both** of an
 * expiring and an expired relationship. The side that acted is told nothing of its own act.
 */
export const SIDES_OF_NOTICE: Readonly<Record<RelationshipNotice, readonly RelationshipNoticeSide[]>> = {
  [RELATIONSHIP_NOTICE.REQUESTED]: CLIENT,
  [RELATIONSHIP_NOTICE.GRANTED]: FIRM,
  [RELATIONSHIP_NOTICE.CHANGED]: FIRM,
  [RELATIONSHIP_NOTICE.DECLINED]: FIRM,
  [RELATIONSHIP_NOTICE.REVOKED]: FIRM,
  [RELATIONSHIP_NOTICE.ENDED]: CLIENT,
  [RELATIONSHIP_NOTICE.EXPIRING]: BOTH,
  [RELATIONSHIP_NOTICE.EXPIRED]: BOTH,
};

/**
 * The lead time a grant's last day falls due at today, or null (UC-210 step 2; 182/154): the days from today's date in
 * the date's own zone to the last day — UC-170's count, 182/133 — equal to one of the configured lead times. **Each lead
 * time is its own notice, raised on its day and never again**, so a night the job did not run is a notice not sent,
 * as the deadline notice's is (§12.5.6's task-51.2 row (2)); a last day moved past a lead time already gone is told by
 * the change's own notice.
 */
export function dueLeadTime(input: {
  readonly expiresOn: LegalDate;
  readonly asOf: Date;
  readonly leadTimesDays: readonly number[];
}): number | null {
  const remaining = daysBetween({
    from: calendarDateIn({ instant: input.asOf, timezone: input.expiresOn.timezone }),
    to: input.expiresOn.date,
  });
  return input.leadTimesDays.includes(remaining) ? remaining : null;
}
