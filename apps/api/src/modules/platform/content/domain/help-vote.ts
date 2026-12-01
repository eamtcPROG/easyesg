/** An article's votes in one month, as the store holds them. */
export interface VoteCount {
  readonly yes: number;
  readonly no: number;
}

/** What a reader is shown of a month's votes: how many said yes, of how many — or nothing yet. */
export interface ShownVotes {
  readonly yes: number | null;
  readonly votes: number | null;
}

/**
 * The month a vote counts in (task 231; §12.5.6's task-231 row (1)), as its first day — `2026-12-01` for any day of
 * December. `today` is the caller's, in Chișinău, so the month is a pure function of it.
 */
export const voteMonth = (input: { readonly today: string }): string => `${input.today.slice(0, 7)}-01`;

/**
 * The counts as a reader may see them (row (3)): **from the `shownFrom`th vote of the month, and nothing before** — both
 * `null`, so a count beneath the bound is never served, and a reader cannot tell three votes from none.
 */
export const shownVotes = (input: { readonly count: VoteCount; readonly shownFrom: number }): ShownVotes => {
  const votes = input.count.yes + input.count.no;
  return votes < input.shownFrom ? { yes: null, votes: null } : { yes: input.count.yes, votes };
};
