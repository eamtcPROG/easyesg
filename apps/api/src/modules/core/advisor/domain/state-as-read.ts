import { RELATIONSHIP_STATE, type AdvisorRelationship, type RelationshipState } from '../models/advisor-relationship.model';
import { hasExpired } from './relationship-expiry';

/**
 * A relationship's state as a reader is told it today (task 118.1; §12.5.6's task-118 row (2)): the stored state, save
 * that an `active` row past its last day reads `expired` — as entry already refuses it (117.1) — before the night's job
 * records it. The roster and the board read the state this way, so neither offers *enter* on a grant that has run out.
 */
export const stateAsRead = (input: {
  readonly relationship: Pick<AdvisorRelationship, 'state' | 'expiresOn'>;
  readonly now: Date;
}): RelationshipState =>
  input.relationship.state === RELATIONSHIP_STATE.ACTIVE &&
  hasExpired({ expiresOn: input.relationship.expiresOn, now: input.now })
    ? RELATIONSHIP_STATE.EXPIRED
    : input.relationship.state;
