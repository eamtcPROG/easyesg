import { instantOfWallClock } from '@easyesg/i18n';
import { calendarDateIn, type LegalDate } from '@api/contracts/types/time';
import { RELATIONSHIP_STATE, type AdvisorRelationship } from '../models/advisor-relationship.model';

/**
 * The one definition of a grant's expiry (182/142; §12.5.6's task-116 row (3)): **the last day is included, and access
 * ends at the start of the following day in the zone recorded with the date.** The scheduled job (116.3) and the entry
 * check (117.1) read these functions and nothing else, so the two cannot disagree about which instant a date names.
 */

/** The instant access under a grant ending on `expiresOn` ends: the next day's midnight on that zone's wall clock. */
export const accessEndsAt = (expiresOn: LegalDate): Date =>
  instantOfWallClock({ day: expiresOn.date, minutes: 1_440, timeZone: expiresOn.timezone });

/** Whether a grant ending on `expiresOn` has run out at `now`. A grant with no date never does. */
export const hasExpired = (input: { readonly expiresOn: LegalDate | null; readonly now: Date }): boolean =>
  input.expiresOn !== null && input.now.getTime() >= accessEndsAt(input.expiresOn).getTime();

/**
 * Whether an expiry date falls before today in its own zone — the grant's refusal (400 `validation-failed`). Today
 * itself is admitted: a grant for the rest of today is a grant whose last day is today.
 */
export const isBeforeToday = (input: { readonly expiresOn: LegalDate; readonly now: Date }): boolean =>
  input.expiresOn.date < calendarDateIn({ instant: input.now, timezone: input.expiresOn.timezone });

/**
 * Whether the relationship admits the firm into the client at `now`: `active`, and not past its expiry whether or not
 * the night's job has yet recorded it. 117.1's entry check reads this (§12.5.6's task-116 row (2)).
 */
export const isEnterable = (input: {
  readonly relationship: Pick<AdvisorRelationship, 'state' | 'expiresOn'>;
  readonly now: Date;
}): boolean =>
  input.relationship.state === RELATIONSHIP_STATE.ACTIVE &&
  !hasExpired({ expiresOn: input.relationship.expiresOn, now: input.now });
