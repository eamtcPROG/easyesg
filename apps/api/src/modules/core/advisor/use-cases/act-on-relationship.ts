import { InsufficientRoleError } from '@api/modules/identity/membership/errors/membership.errors';
import { ACT_REFUSAL, RELATIONSHIP_TRANSITIONS, actRefusal, type RelationshipAct } from '../domain/relationship-transition';
import { RelationshipNotFoundError, RelationshipStateConflictError } from '../errors/advisor.errors';
import { NOTICE_OF_ACT } from '../domain/relationship-notice';
import type { AdvisorRelationshipStore } from '../interfaces/advisor-relationship-store.interface';
import type { RelationshipAnnouncements } from '../interfaces/relationship-announcements.interface';
import type { AdvisorRelationship } from '../models/advisor-relationship.model';

/**
 * The shape every act on a relationship shares (task 116.3): read the row the bound organization is a side of, refuse
 * the wrong side (403 `insufficient-role`, 182/147) and a state the act does not start from (409 `conflict`), then
 * settle it under the same guard, so the loser of two racing acts is refused rather than applied over the winner — and
 * **announce what was settled** on the same transaction, so the side that did not act is told (task 121.1; FR-203): no
 * act reaches the store without its notice, and a refused act tells nobody.
 *
 * **A collaborator of the use cases, not a use case**: each act's own class adds what is its own — a grant's scope and
 * date, a decline's reason — and calls this for the rest.
 */
export const actOnRelationship = async (input: {
  readonly store: AdvisorRelationshipStore;
  readonly announcements: RelationshipAnnouncements;
  readonly relationshipId: string;
  readonly organizationId: string;
  readonly act: RelationshipAct;
  /** Runs after the side and the state are admitted and before the write — a grant's validation. */
  readonly admit?: (relationship: AdvisorRelationship) => Promise<void> | void;
  readonly write?: Pick<Parameters<AdvisorRelationshipStore['settle']>[0], 'grant' | 'declineReason'>;
}): Promise<AdvisorRelationship> => {
  const relationship = await input.store.findRelationship(input.relationshipId);
  if (relationship === null) throw new RelationshipNotFoundError();

  const refusal = actRefusal({ relationship, act: input.act, organizationId: input.organizationId });
  if (refusal === ACT_REFUSAL.WRONG_SIDE) throw new InsufficientRoleError();
  if (refusal === ACT_REFUSAL.STATE) throw new RelationshipStateConflictError();

  await input.admit?.(relationship);

  const transition = RELATIONSHIP_TRANSITIONS[input.act];
  const settled = await input.store.settle({
    id: relationship.id,
    from: transition.from,
    to: transition.to,
    ...input.write,
  });
  if (settled === null) throw new RelationshipStateConflictError();
  await input.announcements.announce({
    relationshipId: settled.id,
    firmOrganizationId: settled.firmOrganizationId,
    clientOrganizationId: settled.clientOrganizationId,
    notice: NOTICE_OF_ACT[input.act],
    expiresOn: settled.expiresOn,
    daysRemaining: 0,
  });
  return settled;
};
