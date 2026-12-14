import type { MemberData } from '../models/member-export.model';

export interface MemberDataRead {
  /** The ticket whose sender is read about — never an address or an account, for `identity.erase_requester`'s reason. */
  readonly reference: string;
  /** The operator reading: the read crosses organizations, so it is logged before it runs (§7.6). */
  readonly operatorId: string;
}

/** What a ticket's sender is given of their own data (task 198; `architecture.md` §12.5.6's task-198 row). */
export interface MemberDataReader {
  /** `null` where no ticket on record carries the reference; `member` is `null` where no account is behind it. */
  read(query: MemberDataRead): Promise<{ readonly member: MemberData | null } | null>;
}

/** DI token beside the interface, so a consumer imports one thing (P-7). */
export const MEMBER_DATA = Symbol('MEMBER_DATA');
