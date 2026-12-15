/** Whose it is — `null` where the session could not be read, which is nobody's and is kept as nobody's. */
export interface AccountHolder {
  readonly accountId: string | null;
}

/**
 * One of something for the account signed in on this tab, kept for as long as the page is loaded (task 276.4;
 * `architecture.md` §12.5.6's task-276 row (7)) — the query client and the push connection, which `(app)` and `(help)`
 * each mount a frame around and which a crossing between the two would otherwise throw away and make again.
 *
 * **In the browser alone.** A module on the server lives across requests, so one kept there would hand a reader what
 * another's request left in it: each render there makes its own, as TanStack Query's own guidance has it.
 *
 * **Held by account**, so a different person signing in on the tab without a reload starts from nothing. One is held,
 * never one per account met: the tab has one reader at a time, and the last one's is dropped with them.
 */
export const keptForAccount = <Kept>(create: (holder: AccountHolder) => Kept): ((holder: AccountHolder) => Kept) => {
  let held: { readonly accountId: string | null; readonly kept: Kept } | null = null;
  return (holder) => {
    if (typeof window === 'undefined') return create(holder);
    if (held === null || held.accountId !== holder.accountId) {
      held = { accountId: holder.accountId, kept: create(holder) };
    }
    return held.kept;
  };
};
