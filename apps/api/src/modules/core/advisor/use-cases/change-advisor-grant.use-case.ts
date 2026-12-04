import type { Clock } from '@api/contracts/clock.port';
import type { ReportingEntityStore } from '@api/modules/core/entity/interfaces/reporting-entity-store.interface';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { RELATIONSHIP_ACT } from '../domain/relationship-transition';
import type { AdvisorRelationshipStore } from '../interfaces/advisor-relationship-store.interface';
import type { RelationshipAnnouncements } from '../interfaces/relationship-announcements.interface';
import type { AdvisorRelationship } from '../models/advisor-relationship.model';
import { settleGrant, type GrantTerms } from './settle-grant';

export type ChangeAdvisorGrantCommand = GrantTerms;

/**
 * UC-201's change — the client's Organization Administrator widens, narrows or re-dates an active grant at any time
 * (FR-195 behaviour 7; 182/141; task 119.4; §12.5.6's task-119 row (4)). The scope applies from the firm's next request,
 * since the entity set is bound per request; the relationship stays `active` and keeps the time it was granted. The
 * firm's *changed* notice is 121.1's.
 */
export class ChangeAdvisorGrant {
  constructor(
    private readonly store: AdvisorRelationshipStore,
    private readonly announcements: RelationshipAnnouncements,
    private readonly entities: ReportingEntityStore,
    private readonly organizations: OrganizationStore,
    private readonly now: Clock,
  ) {}

  execute(command: ChangeAdvisorGrantCommand): Promise<AdvisorRelationship> {
    return settleGrant({
      store: this.store,
      announcements: this.announcements,
      entities: this.entities,
      organizations: this.organizations,
      now: this.now,
      act: RELATIONSHIP_ACT.CHANGE,
      terms: command,
    });
  }
}
