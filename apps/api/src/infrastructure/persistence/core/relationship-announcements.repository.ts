import { Injectable } from '@nestjs/common';
import type {
  RelationshipAnnouncements,
  RelationshipChange,
} from '@api/modules/core/advisor/interfaces/relationship-announcements.interface';
import { writeOutboxEvent } from '@api/infrastructure/outbox/outbox-writer';
import { TenantRepository } from '../tenant-repository';
import { relationshipChangedEvent } from './relationship-changed-event';

/**
 * `RELATIONSHIP_ANNOUNCEMENTS` (task 121.1): the change as an outbox row on the act's own transaction — the request's
 * runner, bound to the side that acted — so it commits with the relationship's row or not at all (P-8). The worker's
 * `RelationshipChangedHandler` reads it.
 */
@Injectable()
export class RelationshipAnnouncementsRepository extends TenantRepository<never> implements RelationshipAnnouncements {
  protected readonly entity = 'core.org_relationship' as never;

  async announce(change: RelationshipChange): Promise<void> {
    await writeOutboxEvent(this.runner, relationshipChangedEvent(change));
  }
}
