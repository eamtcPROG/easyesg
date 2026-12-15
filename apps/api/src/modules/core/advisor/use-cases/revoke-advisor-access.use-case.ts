import { RELATIONSHIP_ACT } from '../domain/relationship-transition';
import type { AdvisorRelationshipStore } from '../interfaces/advisor-relationship-store.interface';
import type { RelationshipAnnouncements } from '../interfaces/relationship-announcements.interface';
import type { AdvisorRelationship } from '../models/advisor-relationship.model';
import { actOnRelationship } from './act-on-relationship';

export interface RevokeAdvisorAccessCommand {
  readonly relationshipId: string;
  readonly organizationId: string;
}

/**
 * UC-203 — the client revokes an active relationship (FR-197; task 116.3). The row takes `revoked`; what the firm is
 * then refused is the state, read at its next request — by 117.1's entry check, which reads `isEnterable`, since no
 * advisor can be inside a client before entry exists (§12.5.6's task-116 row (2)).
 */
export class RevokeAdvisorAccess {
  constructor(
    private readonly store: AdvisorRelationshipStore,
    private readonly announcements: RelationshipAnnouncements,
  ) {}

  execute(command: RevokeAdvisorAccessCommand): Promise<AdvisorRelationship> {
    return actOnRelationship({
      store: this.store,
      announcements: this.announcements,
      relationshipId: command.relationshipId,
      organizationId: command.organizationId,
      act: RELATIONSHIP_ACT.REVOKE,
    });
  }
}
