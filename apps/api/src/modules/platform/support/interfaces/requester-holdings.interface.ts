import type { RequesterHoldings } from '../models/requester-erasure.model';

export interface RequesterHoldingsRead {
  /** The ticket whose sender is read about — never an address or an account, for `identity.erase_requester`'s reason. */
  readonly reference: string;
  /** The operator reading: every read crosses organizations, so it is logged before it runs (§7.6). */
  readonly operatorId: string;
}

/** What is held about a ticket's sender, across every organization (task 197; `architecture.md` §12.5.6's task-197 row). */
export interface RequesterHoldingsReader {
  /** `null` where no ticket on record carries the reference. */
  read(query: RequesterHoldingsRead): Promise<RequesterHoldings | null>;
}

/** DI token beside the interface, so a consumer imports one thing (P-7). */
export const REQUESTER_HOLDINGS = Symbol('REQUESTER_HOLDINGS');
