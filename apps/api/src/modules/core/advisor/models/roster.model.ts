import type { AdvisorRelationship, RelationshipState } from './advisor-relationship.model';

/**
 * S-40's roster (task 118.1; FR-193; §12.5.6's task-118 row (2)): every relationship the firm has asked for, in every
 * state, with what an `active` one opens read inside the client. Not a TypeORM entity (AD-14 constraint 1).
 */

/** One of a client's reporting entities, named — read inside the client's own scoped query, never across. */
export interface NamedEntity {
  readonly id: string;
  readonly name: string;
}

export interface RosterEntry {
  readonly relationship: AdvisorRelationship;
  /**
   * The state as entry judges it today: the stored one, save that an `active` row past its last day reads `expired`
   * before the night's job records it (§12.5.6's task-118 row (2)).
   */
  readonly state: RelationshipState;
  /** The grant's entities by name — for an entry whose state reads `active` only, and `null` for every other. */
  readonly entities: readonly NamedEntity[] | null;
  /** How many entities the grant covered — what a closed entry says of its scope. */
  readonly entityCount: number;
  /** The client's plan's label key — for an `active` entry only (182/151), `null` for every other and for none held. */
  readonly plan: string | null;
}

/** The client quota's figures (182/149): `pending` and `active` entries, and the plan's ceiling where it sets one. */
export interface ClientQuota {
  readonly used: number;
  readonly allowance?: number;
}

export interface Roster {
  readonly entries: readonly RosterEntry[];
  readonly quota: ClientQuota;
}
