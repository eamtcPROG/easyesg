import { SUPPORT_REQUEST_STATUS, type SupportRequestStatus } from '@easyesg/contracts';
import { STATUS_TONE, type StatusTone } from '@easyesg/ui';

/**
 * How A-22 draws a request's status (task 239; `architecture.md` §12.5.6's task-239 row (5)): with support is pending,
 * answered positive, closed neutral — the tone beside the word, never in its place (UX-102).
 */
export const SUPPORT_REQUEST_STATUS_TONE = {
  [SUPPORT_REQUEST_STATUS.OPEN]: STATUS_TONE.PENDING,
  [SUPPORT_REQUEST_STATUS.ANSWERED]: STATUS_TONE.POSITIVE,
  [SUPPORT_REQUEST_STATUS.CLOSED]: STATUS_TONE.NEUTRAL,
} as const satisfies Record<SupportRequestStatus, StatusTone>;

const STATUSES: readonly SupportRequestStatus[] = Object.values(SUPPORT_REQUEST_STATUS);

/** The statuses a request may be marked with from where it stands — every other one, since any moves to any. */
export const marksFrom = (status: SupportRequestStatus): readonly SupportRequestStatus[] =>
  STATUSES.filter((other) => other !== status);
