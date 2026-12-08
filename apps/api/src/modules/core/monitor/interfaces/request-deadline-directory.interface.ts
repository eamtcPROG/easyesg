import type { LegalDate } from '@api/contracts/types/time';

/** An open report request and its due date, as the day's sweep judges it — before any organization is bound. */
export interface OpenRequestDeadline {
  readonly requestId: string;
  readonly monitorOrganizationId: string;
  readonly clientOrganizationId: string;
  readonly dueDate: LegalDate;
  /** The relationship's last day, if any — a grant run out before the night's job records it owes nothing. */
  readonly relationshipExpiresOn: LegalDate | null;
}

/**
 * Every open report request under an active relationship, read on the worker **with no organization bound** (task
 * 251.1; `architecture.md` §12.5.6's task-251 row (3)) — task 51.2's directory shape: which requests owe a deadline
 * notice today is a calendar question answered from this list alone, so a day that owes nothing binds no client.
 */
export interface RequestDeadlineDirectory {
  openRequests(): Promise<readonly OpenRequestDeadline[]>;
}

export const REQUEST_DEADLINE_DIRECTORY = Symbol('REQUEST_DEADLINE_DIRECTORY');
