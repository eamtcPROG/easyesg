import type { AdvisorRelationship } from './advisor-relationship.model';
import type { NamedEntity } from './roster.model';

/**
 * S-16's *Advisor access* region (task 119.2; FR-198, UC-204; §12.5.6's task-119 row): every path a firm holds to the
 * organization, and every request it has made, as the client reads them. Not a TypeORM entity (AD-14 constraint 1).
 */

/** A person of the firm, as the client is shown them: UX-137's name and the address it falls back to. */
export interface FirmPerson {
  readonly displayName: string;
  readonly email: string;
}

/** What the client reads of the firm's side, inside the firm's own scoped query (row (1)). */
export interface FirmSide {
  /** The firm's name as its record reads now. */
  readonly firmName: string;
  /** Who asked — null where the account has since been erased. */
  readonly requester: FirmPerson | null;
  /** The people able to enter today: the firm's administrators, and its members whose scope names the client. */
  readonly enterers: readonly FirmPerson[];
}

export interface ClientAccessEntry {
  readonly relationship: AdvisorRelationship;
  readonly firm: FirmSide;
  /** The grant's entities by name, under the client's own binding — empty for a request not granted. */
  readonly entities: readonly NamedEntity[];
}
