import type { OutboxEvent } from '@api/infrastructure/outbox/outbox-writer';
import { RELATIONSHIP_CHANGED } from '@api/modules/core/advisor/constants/advisor.constants';
import type { RelationshipChange } from '@api/modules/core/advisor/interfaces/relationship-announcements.interface';

/**
 * A change of a relationship as its outbox row (task 121.1) — **one spelling for both writers**, the request tier's
 * announcement of an act and the night's announcement of an expiry, so `RelationshipChangedHandler` reads one shape.
 * The row is filed under the client, the side every relationship is about; the handler binds each side itself.
 */
export const relationshipChangedEvent = (change: RelationshipChange): OutboxEvent => ({
  eventType: RELATIONSHIP_CHANGED,
  organizationId: change.clientOrganizationId,
  payload: {
    relationshipId: change.relationshipId,
    firmOrganizationId: change.firmOrganizationId,
    clientOrganizationId: change.clientOrganizationId,
    notice: change.notice,
    expiresOn: change.expiresOn,
    daysRemaining: change.daysRemaining,
  },
});
