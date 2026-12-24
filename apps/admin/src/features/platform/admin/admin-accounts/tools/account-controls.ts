import {
  ADMIN_ROSTER_KIND,
  ADMIN_STANDING,
  type AdminRosterRow,
} from '@easyesg/contracts';

/**
 * Which controls A-08's record offers for a row (task 67.4; §5.2 A-08) — derived from its kind and
 * state, and from whether it is the reader's own account. **The row's ⋯ menu offers the same list**
 * since task 170, so a menu item always has its button in the record.
 *
 * **This is presentation, and the api is the rule** (`ChangeAdminAccountStatus`, `ReleaseAdminLockout`).
 * A control not offered here is one the api would refuse; a control offered here can still be refused —
 * the last active Platform Administrator is a count this screen does not hold — and the refusal is drawn
 * with the api's own sentence. The copy here exists so the screen does not offer what cannot work.
 */
export const ACCOUNT_CONTROL = {
  RELEASE_LOCKOUT: 'release_lockout',
  REACTIVATE: 'reactivate',
  SUSPEND: 'suspend',
  REMOVE: 'remove',
  RESEND: 'resend',
  REVOKE: 'revoke',
} as const;

export type AccountControl = (typeof ACCOUNT_CONTROL)[keyof typeof ACCOUNT_CONTROL];

/** UX-70: the two that end what an account holds disclose it before they act. */
const CONSEQUENTIAL: ReadonlySet<AccountControl> = new Set([
  ACCOUNT_CONTROL.SUSPEND,
  ACCOUNT_CONTROL.REMOVE,
]);

export const controlDisclosesConsequence = (control: AccountControl): boolean => CONSEQUENTIAL.has(control);

/**
 * The three that take something away — an account's access, for a while or for good, or an invitation's
 * link — which a row's ⋯ menu sets apart below a rule (task 170; §5.2's preamble). **Not the same set as
 * the one above**: a revoked invitation discloses nothing, since no account holds anything yet, and
 * whether a control confirms stays UX-70's question, not the menu's.
 */
const DESTRUCTIVE: ReadonlySet<AccountControl> = new Set([
  ACCOUNT_CONTROL.SUSPEND,
  ACCOUNT_CONTROL.REMOVE,
  ACCOUNT_CONTROL.REVOKE,
]);

export const controlIsDestructive = (control: AccountControl): boolean => DESTRUCTIVE.has(control);

interface RowForOperator {
  readonly row: Pick<AdminRosterRow, 'id' | 'kind' | 'standing'>;
  /** The signed-in operator's account id. */
  readonly operatorId: string;
}

/**
 * Whether the row is the reader's own account (task 294; project owner, 22 Dec 2026) — the one that leads to A-19,
 * where what an operator may do to their own account is: until then its ⋯ held nothing at all.
 */
export const isOwnAccount = ({ row, operatorId }: RowForOperator): boolean => row.id === operatorId;

export const accountControlsFor = (input: RowForOperator): readonly AccountControl[] => {
  const { row } = input;
  if (row.kind === ADMIN_ROSTER_KIND.INVITATION) {
    return [ACCOUNT_CONTROL.RESEND, ACCOUNT_CONTROL.REVOKE];
  }

  // Nobody suspends or removes themselves; releasing one's own lockout is allowed, since the lock is
  // usually someone else's guessing.
  const endable = isOwnAccount(input) ? [] : [ACCOUNT_CONTROL.SUSPEND, ACCOUNT_CONTROL.REMOVE];

  switch (row.standing) {
    case ADMIN_STANDING.ACTIVE:
      return endable;
    case ADMIN_STANDING.LOCKED:
      return [ACCOUNT_CONTROL.RELEASE_LOCKOUT, ...endable];
    case ADMIN_STANDING.SUSPENDED:
      return [ACCOUNT_CONTROL.REACTIVATE, ACCOUNT_CONTROL.REMOVE];
    default:
      // Removed accepts nothing; an invitation's standings never belong to an account row.
      return [];
  }
};
