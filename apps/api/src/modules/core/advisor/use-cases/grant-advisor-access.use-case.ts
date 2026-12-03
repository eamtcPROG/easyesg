import type { Clock } from '@api/contracts/clock.port';
import { isLegalDate, type LegalDate } from '@api/contracts/types/time';
import type { ReportingEntityStore } from '@api/modules/core/entity/interfaces/reporting-entity-store.interface';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { isBeforeToday } from '../domain/relationship-expiry';
import { RELATIONSHIP_ACT } from '../domain/relationship-transition';
import { ExpiryBeforeTodayError, GrantInvalidError, RelationshipNotFoundError } from '../errors/advisor.errors';
import type { AdvisorRelationshipStore } from '../interfaces/advisor-relationship-store.interface';
import type { AdvisorRelationship } from '../models/advisor-relationship.model';
import { actOnRelationship } from './act-on-relationship';

export interface GrantAdvisorAccessCommand {
  readonly relationshipId: string;
  /** The client's reporting entities the grant covers. Empty is a grant of nothing (FR-195 behaviour 2). */
  readonly entityIds: readonly string[];
  /** The grant's last day in its zone, or null for none (182/142). */
  readonly expiresOn: LegalDate | null;
  /** The bound organization — the client — resolved by the service from the session. */
  readonly organizationId: string;
}

/**
 * UC-201 — the client's Organization Administrator grants a pending request over a chosen scope and an optional last
 * day (FR-195; task 116.3), copying its own name onto the row for the firm to read (§12.5.6's task-116 row (9)). The entities are the bound client's own, read under its binding, so an id of another
 * organization's entity is unknown here and refused as one; a date before today in its zone is refused (182/142).
 */
export class GrantAdvisorAccess {
  constructor(
    private readonly store: AdvisorRelationshipStore,
    private readonly entities: ReportingEntityStore,
    private readonly organizations: OrganizationStore,
    private readonly now: Clock,
  ) {}

  async execute(command: GrantAdvisorAccessCommand): Promise<AdvisorRelationship> {
    const entityScope = [...new Set(command.entityIds)];
    // The client's own record, read under its binding: the grant copies its name onto the row (§12.5.6's task-116 row (9)).
    const client = await this.organizations.findBoundOrganization();
    if (client === null) throw new RelationshipNotFoundError();
    return actOnRelationship({
      store: this.store,
      relationshipId: command.relationshipId,
      organizationId: command.organizationId,
      act: RELATIONSHIP_ACT.GRANT,
      admit: async () => {
        if (command.expiresOn !== null) {
          if (!isLegalDate(command.expiresOn)) throw new GrantInvalidError();
          if (isBeforeToday({ expiresOn: command.expiresOn, now: this.now() })) throw new ExpiryBeforeTodayError();
        }
        if (entityScope.length > 0) {
          const held = new Set((await this.entities.listEntities()).map((entity) => entity.id));
          if (!entityScope.every((id) => held.has(id))) throw new GrantInvalidError();
        }
      },
      write: { grant: { entityScope, expiresOn: command.expiresOn, clientName: client.name } },
    });
  }
}
