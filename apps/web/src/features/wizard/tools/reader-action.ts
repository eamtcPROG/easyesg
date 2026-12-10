import { READ_ONLY_CAUSE, type ReadOnlyCause } from '@/lib/read-only-cause';

/**
 * **A reader who cannot write is not told to write** (task 272; `architecture.md` §12.5.6's task-272 row (1)): where the
 * report is read-only, a finding's *what now* is a line naming who can resolve it for that cause, or that it can no
 * longer be, in place of the rule's — which is written for an editor. *What happened* and *so what* stay the rule's, so
 * every message a reader sees still has its three parts (NFR-79).
 *
 * **Exhaustive over the causes by `satisfies`**, so a cause added to the vocabulary — UC-142's suspended entitlement,
 * task 54 — fails `pnpm typecheck` here until it is worded. The leaves are this app's catalogue, under
 * `READER_ACTION_MESSAGES`, typed by `global.d.ts`.
 */
export const READER_ACTION_KEY = {
  [READ_ONLY_CAUSE.ARCHIVED]: 'archived',
  [READ_ONLY_CAUSE.LOCKED]: 'locked',
  [READ_ONLY_CAUSE.VIEWER]: 'viewer',
  [READ_ONLY_CAUSE.MONITOR]: 'monitor',
} as const satisfies Record<ReadOnlyCause, string>;

type ReaderActionKey = (typeof READER_ACTION_KEY)[ReadOnlyCause];

/** The reader's line for a cause, or `null` for a reader who may write — whose *what now* is the rule's own. */
export function readerAction(input: {
  readonly cause: ReadOnlyCause | null;
  readonly t: (key: ReaderActionKey) => string;
}): string | null {
  return input.cause === null ? null : input.t(READER_ACTION_KEY[input.cause]);
}
