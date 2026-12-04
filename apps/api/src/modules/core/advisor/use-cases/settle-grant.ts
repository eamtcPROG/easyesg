import type { Clock } from '@api/contracts/clock.port';
import { isLegalDate, type LegalDate } from '@api/contracts/types/time';
import type { ReportingEntityStore } from '@api/modules/core/entity/interfaces/reporting-entity-store.interface';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { isBeforeToday } from '../domain/relationship-expiry';
import type { RelationshipAct } from '../domain/relationship-transition';
import { ExpiryBeforeTodayError, GrantInvalidError, RelationshipNotFoundError } from '../errors/advisor.errors';
import type { AdvisorRelationshipStore } from '../interfaces/advisor-relationship-store.interface';
import type { RelationshipAnnouncements } from '../interfaces/relationship-announcements.interface';
import type { AdvisorRelationship } from '../models/advisor-relationship.model';
import { actOnRelationship } from './act-on-relationship';

/** A grant's scope and last day, as the client gives them — to a pending request, or to an active grant it changes. */
export interface GrantTerms {
  readonly relationshipId: string;
  /** The client's reporting entities the grant covers. Empty is a grant of nothing (FR-195 behaviour 2). */
  readonly entityIds: readonly string[];
  /** The grant's last day in its zone, or null for none (182/142). */
  readonly expiresOn: LegalDate | null;
  /** The bound organization — the client — resolved by the service from the session. */
  readonly organizationId: string;
}

/**
 * What a grant and a change share (tasks 116.3, 119.4; FR-195; §12.5.6's task-119 row (4)): the client's own entities
 * only, read under its binding, so another organization's entity is unknown here and refused as one; a last day before
 * today in its zone refused (182/142); and the client's name copied onto the row again (§12.5.6's task-116 row (9)).
 * **A collaborator of the two use cases, not a use case**, as `actOnRelationship` is: each names its act, and the
 * transition table says where that act may start.
 */
export const settleGrant = async (input: {
  readonly store: AdvisorRelationshipStore;
  readonly announcements: RelationshipAnnouncements;
  readonly entities: ReportingEntityStore;
  readonly organizations: OrganizationStore;
  readonly now: Clock;
  readonly act: RelationshipAct;
  readonly terms: GrantTerms;
}): Promise<AdvisorRelationship> => {
  const { terms } = input;
  const entityScope = [...new Set(terms.entityIds)];
  const client = await input.organizations.findBoundOrganization();
  if (client === null) throw new RelationshipNotFoundError();
  return actOnRelationship({
    store: input.store,
    announcements: input.announcements,
    relationshipId: terms.relationshipId,
    organizationId: terms.organizationId,
    act: input.act,
    admit: async () => {
      if (terms.expiresOn !== null) {
        if (!isLegalDate(terms.expiresOn)) throw new GrantInvalidError();
        if (isBeforeToday({ expiresOn: terms.expiresOn, now: input.now() })) throw new ExpiryBeforeTodayError();
      }
      if (entityScope.length > 0) {
        const held = new Set((await input.entities.listEntities()).map((entity) => entity.id));
        if (!entityScope.every((id) => held.has(id))) throw new GrantInvalidError();
      }
    },
    write: { grant: { entityScope, expiresOn: terms.expiresOn, clientName: client.name } },
  });
};
