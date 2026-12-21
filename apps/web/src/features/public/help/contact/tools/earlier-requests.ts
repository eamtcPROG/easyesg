import { SUPPORT_REQUEST_STATUS, type SupportRequestStatus } from '@easyesg/contracts';
import { STATUS_MEANING, type StatusMeaning } from '@easyesg/ui';
import { dayNumberIn } from '../../shared/support-promise';

/**
 * S-34's *Your earlier requests* (task 239; `architecture.md` §12.5.6's task-239 row (6)), as artboard 04 draws it: each
 * status's word with its colour beside it — with us blue, answered green, closed grey — and when support last changed
 * it, as a time today or yesterday and as a day before that, counted in Chișinău's calendar like the promise above it.
 *
 * **The meanings repeat A-22's** (`apps/admin`'s `support-request-status.ts`) rather than being shared: `packages/ui`, where
 * a component both applications read belongs, does not read the contract's vocabulary, and the map is three lines of
 * presentation each artboard settles for its own screen.
 */
export const EARLIER_REQUEST_MEANING = {
  [SUPPORT_REQUEST_STATUS.OPEN]: STATUS_MEANING.WAITING,
  [SUPPORT_REQUEST_STATUS.ANSWERED]: STATUS_MEANING.DONE,
  [SUPPORT_REQUEST_STATUS.CLOSED]: STATUS_MEANING.INACTIVE,
} as const satisfies Record<SupportRequestStatus, StatusMeaning>;

export const CHANGED_DAY = { TODAY: 'today', YESTERDAY: 'yesterday', EARLIER: 'earlier' } as const;

export type ChangedDay = (typeof CHANGED_DAY)[keyof typeof CHANGED_DAY];

/** Which day a change is named by: today, yesterday, or its date. */
export const changedDayOf = (input: { readonly changedAt: Date; readonly now: Date }): ChangedDay => {
  const days = dayNumberIn(input.now) - dayNumberIn(input.changedAt);
  if (days <= 0) return CHANGED_DAY.TODAY;
  return days === 1 ? CHANGED_DAY.YESTERDAY : CHANGED_DAY.EARLIER;
};
