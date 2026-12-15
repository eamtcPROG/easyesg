import { RELATIONSHIP_ACT } from '../domain/relationship-transition';
import type { AdvisorRelationshipStore } from '../interfaces/advisor-relationship-store.interface';
import type { RelationshipAnnouncements } from '../interfaces/relationship-announcements.interface';
import type { AdvisorRelationship } from '../models/advisor-relationship.model';
import { actOnRelationship } from './act-on-relationship';

export interface DeclineAdvisorRequestCommand {
  readonly relationshipId: string;
  /** Optional, 1 … 500 characters once trimmed (the request DTO's bound); null where none was given. */
  readonly reason: string | null;
  readonly organizationId: string;
}

/**
 * UC-202 — the client declines a pending request, optionally saying why (FR-196; task 116.3). **Recorded, never
 * deleted**: the row takes `declined` with its reason and its date, so repeated unsolicited requests stay visible as a
 * pattern, and a later request from the firm is a new row (182/146).
 */
export class DeclineAdvisorRequest {
  constructor(
    private readonly store: AdvisorRelationshipStore,
    private readonly announcements: RelationshipAnnouncements,
  ) {}

  execute(command: DeclineAdvisorRequestCommand): Promise<AdvisorRelationship> {
    return actOnRelationship({
      store: this.store,
      announcements: this.announcements,
      relationshipId: command.relationshipId,
      organizationId: command.organizationId,
      act: RELATIONSHIP_ACT.DECLINE,
      write: { declineReason: command.reason },
    });
  }
}
