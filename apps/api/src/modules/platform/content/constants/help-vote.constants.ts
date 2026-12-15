/**
 * S-33's *Did this answer your question?* (task 231; `architecture.md` §12.5.6's task-231 row).
 *
 * **The two answers a reader may give**, the wire's and the table's columns' names alike.
 */
export const HELP_VOTE_ANSWER = {
  YES: 'yes',
  NO: 'no',
} as const;

export type HelpVoteAnswer = (typeof HELP_VOTE_ANSWER)[keyof typeof HELP_VOTE_ANSWER];

/** How many votes a month must hold before its counts are shown — the twentieth shows them (row (3)). */
export const HELP_VOTES_SHOWN_FROM = 20;

/** The zone a vote's month is reckoned in — Chișinău's, as every day the help centre names (row (1)). */
export const HELP_VOTE_TIMEZONE = 'Europe/Chisinau';
