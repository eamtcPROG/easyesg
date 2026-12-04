import { RELATIONSHIP_ACT } from '../domain/relationship-transition';
import type { AdvisorRelationshipStore } from '../interfaces/advisor-relationship-store.interface';
import type { RelationshipAnnouncements } from '../interfaces/relationship-announcements.interface';
import type { AdvisorRelationship } from '../models/advisor-relationship.model';
import { actOnRelationship } from './act-on-relationship';

export interface EndEngagementCommand {
  readonly relationshipId: string;
  /** The bound organization — the firm — resolved by the service from the session. */
  readonly organizationId: string;
}

/**
 * UC-200 — the firm's Advisor Administrator ends an engagement, or withdraws a request still pending, with no act by
 * the client (FR-194; task 116.8). The row takes `ended`. Nothing of the client's is touched: the firm's past changes
 * inside it stay attributed in its change history, because attribution is the trail's and the trail is append-only
 * (FR-54). The notice to the client's administrators is 121.1's.
 */
export class EndEngagement {
  constructor(
    private readonly store: AdvisorRelationshipStore,
    private readonly announcements: RelationshipAnnouncements,
  ) {}

  execute(command: EndEngagementCommand): Promise<AdvisorRelationship> {
    return actOnRelationship({
      store: this.store,
      announcements: this.announcements,
      relationshipId: command.relationshipId,
      organizationId: command.organizationId,
      act: RELATIONSHIP_ACT.END,
    });
  }
}
