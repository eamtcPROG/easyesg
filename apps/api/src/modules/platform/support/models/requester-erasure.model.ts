import type { PersonalDataCategory } from './data-subject-request.model';

/** An organization the person is an active member of, as their erasure reads it. */
export interface RequesterOrganization {
  readonly name: string;
  /** The person is one of its Organization Administrators. */
  readonly administered: boolean;
  /** Somebody else is an active member. */
  readonly hasOtherMembers: boolean;
  /** Somebody else is an active Organization Administrator. */
  readonly hasOtherAdministrators: boolean;
}

/**
 * What the platform holds about whoever sent a request to support, as far as an erasure asks (task 197; FR-207;
 * `architecture.md` §12.5.6's task-197 row). **Facts, never the data**: whether each thing exists, and the names of the
 * person's organizations, which an operator has to write back to them about.
 */
export interface RequesterHoldings {
  /**
   * The ticket was sent signed in, so its address is the account's own. Otherwise whoever wrote only typed the address,
   * and FR-207 has the operator confirm it by writing there before anything is done.
   */
  readonly sentSignedIn: boolean;
  readonly hasAccount: boolean;
  readonly organizations: readonly RequesterOrganization[];
  /** An organization's invitation, or a monitor's request for a company, was sent to the address. */
  readonly invited: boolean;
  /** A mail to the address alone is on record, waits in the outgoing queue, or bounced for good. */
  readonly notified: boolean;
  /** The categories an erasure leaves that still name the person — the request to support itself always does. */
  readonly kept: readonly PersonalDataCategory[];
}

/** What an erasure will do, read from what is held — and, where it is refused, for whose sake. */
export interface ErasurePlan {
  readonly erases: readonly PersonalDataCategory[];
  readonly keeps: readonly PersonalDataCategory[];
  /** The organizations whose only Organization Administrator the person is while others are members (FR-60). */
  readonly heldBackBy: readonly string[];
  /** The organizations whose only member the person is, which stay with nobody in them. */
  readonly leavesEmpty: readonly string[];
}

/** What A-22 shows before an erasure is confirmed. */
export interface RequesterErasurePreview extends ErasurePlan {
  readonly reference: string;
  readonly sentSignedIn: boolean;
  readonly hasAccount: boolean;
  /** An erasure is already on record for this ticket, so no other can be carried out on it. */
  readonly recorded: boolean;
}
