import type { SupportTopic } from './support-request.model';

/**
 * Where a request stands, an operator's to set on A-22 (task 239; `architecture.md` §12.5.6's task-239 row (1)): any
 * of the three from either of the others. Mirrored by `support_request_status_known`, the database's own copy, and by
 * `@easyesg/contracts`' `SUPPORT_REQUEST_STATUS`, held to the wire.
 */
export const SUPPORT_REQUEST_STATUS = {
  /** With support — every request when it is sent, and one a sender wrote to again. */
  OPEN: 'open',
  ANSWERED: 'answered',
  CLOSED: 'closed',
} as const;

export type SupportRequestStatus = (typeof SUPPORT_REQUEST_STATUS)[keyof typeof SUPPORT_REQUEST_STATUS];

const STATUSES: readonly string[] = Object.values(SUPPORT_REQUEST_STATUS);

/** Whether an unvalidated value — a stored column, a query parameter — is one of the three. */
export const isSupportRequestStatus = (value: unknown): value is SupportRequestStatus =>
  typeof value === 'string' && STATUSES.includes(value);

/** A request as its sender's S-34 lists it (row (4)). */
export interface SupportRequestStanding {
  readonly reference: string;
  /** The question's first line, cut (`requestTitle`). */
  readonly title: string;
  readonly status: SupportRequestStatus;
  /** When its status was last changed, or when it was sent where no operator has marked it. */
  readonly changedAt: Date;
}

/** An account's requests on record: the latest, newest first, and how many there are. */
export interface AccountSupportRequests {
  readonly total: number;
  readonly requests: readonly SupportRequestStanding[];
}

/** A request as A-22 lists it (row (5)). */
export interface SupportRequestOnConsole extends SupportRequestStanding {
  readonly id: string;
  readonly topic: SupportTopic;
  readonly senderName: string;
  readonly organizationName: string | null;
  readonly sentAt: Date;
  /** Whether an account sent it, or a visitor who typed the address (task 198). */
  readonly sentSignedIn: boolean;
}

/** One page of A-22, with how many the filter admitted and how many there are. */
export interface SupportRequestConsolePage {
  readonly requests: readonly SupportRequestOnConsole[];
  readonly matched: number;
  readonly total: number;
}

/** A request's sending and first answer, which the median is measured between (row (3)). */
export interface AnsweredRequest {
  readonly sentAt: Date;
  readonly firstAnsweredAt: Date;
}
