import type { SeatConsumption } from '@easyesg/contracts';
import { USAGE_STANDING, type UsageStanding } from '@easyesg/ui';

/**
 * S-16's seat region, read off the numbers the API answers (task 142; UX-50, UX-52; task 54.2's plan ceiling).
 *
 * **Pure, and computed once, in the section** (`section-compute-once`): the counter in the heading
 * and the invitation dialogue must agree about whether the organization is full, and two derivations
 * of that are two places for them not to. `AccessSection` calls this and passes the result to both.
 *
 * **The API is still the authority.** Hiding the form at the ceiling is this screen not *offering*
 * an invitation it knows will be refused — `isLastAdministrator`'s rule applied to seats — and the
 * refusal stays authoritative, because between the render and the press someone may have been
 * invited from another tab.
 */

/** The standings a ceiling can put the region in — derived, so a standing added to the vocabulary lands here. */
export type BoundedSeatStanding = Exclude<UsageStanding, typeof USAGE_STANDING.UNKNOWN>;

/**
 * **A union rather than a nullable `limit`**, for `AccessRow`'s reason: with no ceiling there is no limit and nothing
 * remaining — questions that do not apply, not values that are absent — so the part that draws the gate cannot be
 * handed a region it would have to null-check. **No ceiling is a plan setting none** (task 54.2; §12.5.6's task-54.2
 * row (1)) — AD-5's null implementation with billing off — and never *unreadable*: an in-process port has no
 * unreadable state, so the *invitations paused* arm task 142 drew is gone. Room always remains, so its standing is
 * *within*, and the counter states the count alone.
 */
export type SeatRegion = UnboundedSeatRegion | BoundedSeatRegion;

export interface UnboundedSeatRegion {
  readonly bounded: false;
  readonly standing: typeof USAGE_STANDING.WITHIN;
  readonly used: number;
}

export interface BoundedSeatRegion {
  readonly bounded: true;
  readonly standing: BoundedSeatStanding;
  readonly used: number;
  readonly limit: number;
  /** Never negative: an organization over its ceiling — one whose plan shrank — has none left. */
  readonly remaining: number;
}

/**
 * UX-52's warning shows when **one** seat remains — the threshold the S-13 and S-17 artboards draw as
 * *"one left"*, and the one S-16's states record (13 Sep 2026).
 */
const APPROACHING_WHEN_REMAINING = 1;

export const seatRegion = (seats: SeatConsumption): SeatRegion => {
  if (seats.allowance === undefined) return { bounded: false, standing: USAGE_STANDING.WITHIN, used: seats.used };

  const remaining = Math.max(seats.allowance - seats.used, 0);
  let standing: BoundedSeatStanding = USAGE_STANDING.WITHIN;
  if (remaining === 0) standing = USAGE_STANDING.REACHED;
  else if (remaining === APPROACHING_WHEN_REMAINING) standing = USAGE_STANDING.APPROACHING;

  return { bounded: true, standing, used: seats.used, limit: seats.allowance, remaining };
};
