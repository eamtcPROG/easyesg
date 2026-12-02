import type { HelpVoteAnswer } from '../constants/help-vote.constants';
import type { VoteCount } from '../domain/help-vote';

export const HELP_VOTE_STORE = Symbol('HELP_VOTE_STORE');

/**
 * `config.help_vote` (task 231; `architecture.md` §12.5.6's task-231 row (1)) — one row per article and month, naming no
 * reader. The request tier's alone, and kept with no limit: it adds votes and reads them, and removes nothing.
 */
export interface HelpVoteStore {
  /** Adds one vote to the article's month — the row created, or its count moved — and answers the month's counts after it. */
  record(input: { readonly key: string; readonly month: string; readonly answer: HelpVoteAnswer }): Promise<VoteCount>;

  /** The article's counts for the month, zero for a month nobody has voted in. */
  countFor(input: { readonly key: string; readonly month: string }): Promise<VoteCount>;

  /**
   * Several articles' counts for the month in one read (task 236), each key nobody has voted on left out — the library's
   * list serves every article's beside it.
   */
  countsFor(input: { readonly keys: readonly string[]; readonly month: string }): Promise<ReadonlyMap<string, VoteCount>>;
}
