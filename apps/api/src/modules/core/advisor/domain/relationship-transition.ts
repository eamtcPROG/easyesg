import { RELATIONSHIP_STATE, type RelationshipState } from '../models/advisor-relationship.model';

/**
 * Who may move a relationship, from where, and to what (182/140; FR-194 … FR-197, FR-203). One table, so the store's
 * conditional update and every use case read the same answer, and a race between two acts loses to whichever committed
 * first rather than overwriting it.
 *
 * **The side is half the rule.** The client grants, declines and revokes (FR-195 … FR-197, its Organization
 * Administrator's alone), and changes an active grant's scope and last day (FR-195 behaviour 7, 182/141; task 119.4); the
 * firm ends, a pending request included (FR-194); the system expires (FR-203). Neither
 * side can do the other's act, which is what *there is no path by which an advisor attaches itself* means in a
 * transition table (D-15).
 */
export const RELATIONSHIP_SIDE = { FIRM: 'firm', CLIENT: 'client', SYSTEM: 'system' } as const;
export type RelationshipSide = (typeof RELATIONSHIP_SIDE)[keyof typeof RELATIONSHIP_SIDE];

export const RELATIONSHIP_ACT = {
  GRANT: 'grant',
  /** An active grant's scope and last day replaced, the state staying `active` (task 119.4). */
  CHANGE: 'change',
  DECLINE: 'decline',
  REVOKE: 'revoke',
  END: 'end',
  EXPIRE: 'expire',
} as const;
export type RelationshipAct = (typeof RELATIONSHIP_ACT)[keyof typeof RELATIONSHIP_ACT];

export interface RelationshipTransition {
  readonly side: RelationshipSide;
  readonly from: readonly RelationshipState[];
  readonly to: RelationshipState;
}

export const RELATIONSHIP_TRANSITIONS: Readonly<Record<RelationshipAct, RelationshipTransition>> = {
  [RELATIONSHIP_ACT.GRANT]: {
    side: RELATIONSHIP_SIDE.CLIENT,
    from: [RELATIONSHIP_STATE.PENDING],
    to: RELATIONSHIP_STATE.ACTIVE,
  },
  [RELATIONSHIP_ACT.CHANGE]: {
    side: RELATIONSHIP_SIDE.CLIENT,
    from: [RELATIONSHIP_STATE.ACTIVE],
    to: RELATIONSHIP_STATE.ACTIVE,
  },
  [RELATIONSHIP_ACT.DECLINE]: {
    side: RELATIONSHIP_SIDE.CLIENT,
    from: [RELATIONSHIP_STATE.PENDING],
    to: RELATIONSHIP_STATE.DECLINED,
  },
  [RELATIONSHIP_ACT.REVOKE]: {
    side: RELATIONSHIP_SIDE.CLIENT,
    from: [RELATIONSHIP_STATE.ACTIVE],
    to: RELATIONSHIP_STATE.REVOKED,
  },
  [RELATIONSHIP_ACT.END]: {
    side: RELATIONSHIP_SIDE.FIRM,
    from: [RELATIONSHIP_STATE.PENDING, RELATIONSHIP_STATE.ACTIVE],
    to: RELATIONSHIP_STATE.ENDED,
  },
  [RELATIONSHIP_ACT.EXPIRE]: {
    side: RELATIONSHIP_SIDE.SYSTEM,
    from: [RELATIONSHIP_STATE.ACTIVE],
    to: RELATIONSHIP_STATE.EXPIRED,
  },
};

/** Which side of a relationship the bound organization is, or null where it is neither. */
export const sideOf = (input: {
  readonly relationship: { readonly firmOrganizationId: string; readonly clientOrganizationId: string };
  readonly organizationId: string;
}): RelationshipSide | null => {
  if (input.relationship.firmOrganizationId === input.organizationId) return RELATIONSHIP_SIDE.FIRM;
  if (input.relationship.clientOrganizationId === input.organizationId) return RELATIONSHIP_SIDE.CLIENT;
  return null;
};

/** Why an act is refused: the bound organization is not the side that does it, or the row is not in a state it starts from. */
export const ACT_REFUSAL = { WRONG_SIDE: 'wrong_side', STATE: 'state' } as const;
export type ActRefusal = (typeof ACT_REFUSAL)[keyof typeof ACT_REFUSAL];

/**
 * Why the bound organization may not do `act` to the relationship as it stands, or null where it may — the side first,
 * since a firm asking to grant its own request is the wrong actor whatever the state (182/147).
 */
export const actRefusal = (input: {
  readonly relationship: {
    readonly firmOrganizationId: string;
    readonly clientOrganizationId: string;
    readonly state: RelationshipState;
  };
  readonly act: RelationshipAct;
  readonly organizationId: string;
}): ActRefusal | null => {
  const transition = RELATIONSHIP_TRANSITIONS[input.act];
  if (sideOf(input) !== transition.side) return ACT_REFUSAL.WRONG_SIDE;
  if (!transition.from.includes(input.relationship.state)) return ACT_REFUSAL.STATE;
  return null;
};
