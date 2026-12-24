import { SUPPORT_REQUEST_STATUS, type SupportRequestStatus } from '@easyesg/contracts';
import { STATUS_MEANING, type StatusMeaning } from '@easyesg/ui';

/**
 * How A-22 draws a request's status (task 239; `architecture.md` §12.5.6's task-239 row (5)): with support is
 * waiting, answered done, closed inactive — the colour beside the word, never in its place (UX-102).
 */
export const SUPPORT_REQUEST_STATUS_MEANING = {
  [SUPPORT_REQUEST_STATUS.OPEN]: STATUS_MEANING.WAITING,
  [SUPPORT_REQUEST_STATUS.ANSWERED]: STATUS_MEANING.DONE,
  [SUPPORT_REQUEST_STATUS.CLOSED]: STATUS_MEANING.INACTIVE,
} as const satisfies Record<SupportRequestStatus, StatusMeaning>;
