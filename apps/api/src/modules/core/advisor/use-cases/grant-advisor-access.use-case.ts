import type { Clock } from '@api/contracts/clock.port';
import type { ReportingEntityStore } from '@api/modules/core/entity/interfaces/reporting-entity-store.interface';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { RELATIONSHIP_ACT } from '../domain/relationship-transition';
import type { AdvisorRelationshipStore } from '../interfaces/advisor-relationship-store.interface';
import type { RelationshipAnnouncements } from '../interfaces/relationship-announcements.interface';
import type { AdvisorRelationship } from '../models/advisor-relationship.model';
import { settleGrant, type GrantTerms } from './settle-grant';

export type GrantAdvisorAccessCommand = GrantTerms;

/**
 * UC-201 — the client's Organization Administrator grants a pending request over a chosen scope and an optional last
 * day (FR-195; task 116.3). What it checks and writes is `settleGrant`'s, which the change (119.4) shares.
 */
export class GrantAdvisorAccess {
  constructor(
    private readonly store: AdvisorRelationshipStore,
    private readonly announcements: RelationshipAnnouncements,
    private readonly entities: ReportingEntityStore,
    private readonly organizations: OrganizationStore,
    private readonly now: Clock,
  ) {}

  execute(command: GrantAdvisorAccessCommand): Promise<AdvisorRelationship> {
    return settleGrant({
      store: this.store,
      announcements: this.announcements,
      entities: this.entities,
      organizations: this.organizations,
      now: this.now,
      act: RELATIONSHIP_ACT.GRANT,
      terms: command,
    });
  }
}
