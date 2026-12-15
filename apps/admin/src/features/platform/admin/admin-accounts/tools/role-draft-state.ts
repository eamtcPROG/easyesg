import type { ApiFailure, ConsoleRole } from '@easyesg/contracts';

/**
 * What the record's role editor's last save came to (task 67.13), and the choice it answered. **The choice itself is the
 * form's** (`react-hook-form`, bound through `Controller` as on the invitation form); this is the one value beside it,
 * and it holds the roles it answered so a notice is *derived* rather than cleared: a saved notice — or a refusal —
 * stands only while the choice is still the one it answered. Held as two `useState`s, or cleared by a second write in
 * each change handler, a *saved* notice would have stood over a choice it never saved.
 */
export const ROLE_DRAFT_OUTCOME = {
  SAVED: 'saved',
  REFUSED: 'refused',
} as const;

export type RoleDraftOutcome =
  | { readonly kind: typeof ROLE_DRAFT_OUTCOME.SAVED; readonly roles: readonly ConsoleRole[] }
  | { readonly kind: typeof ROLE_DRAFT_OUTCOME.REFUSED; readonly roles: readonly ConsoleRole[]; readonly failure: ApiFailure };

const sameRoles = ({ answered, chosen }: { answered: readonly ConsoleRole[]; chosen: readonly ConsoleRole[] }): boolean =>
  answered.length === chosen.length && answered.every((role) => chosen.includes(role));

/** The outcome still worth showing over the choice as it now stands, or `null` once the choice has moved on. */
export const standingOutcome = ({
  outcome,
  roles,
}: {
  readonly outcome: RoleDraftOutcome | null;
  readonly roles: readonly ConsoleRole[];
}): RoleDraftOutcome | null => (outcome !== null && sameRoles({ answered: outcome.roles, chosen: roles }) ? outcome : null);
