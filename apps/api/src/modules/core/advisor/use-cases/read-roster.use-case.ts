import type { Clock } from '@api/contracts/clock.port';
import type { ClientWork } from '@api/contracts/client-work.port';
import type { EntitlementPort } from '@api/contracts/entitlement.port';
import type { OrganizationPlans } from '@api/contracts/organization-plans.port';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { CLIENT_QUOTA_ENTITLEMENT_KEY } from '../constants/advisor.constants';
import { stateAsRead } from '../domain/state-as-read';
import type { AdvisorRelationshipStore } from '../interfaces/advisor-relationship-store.interface';
import type { AdvisorRequestStore } from '../interfaces/advisor-request-store.interface';
import type { ClientReads } from '../interfaces/client-reads.interface';
import { RELATIONSHIP_STATE, type AdvisorRelationship } from '../models/advisor-relationship.model';
import type { ClientQuota, NamedEntity, Roster, RosterEntry } from '../models/roster.model';
import { admitFirm } from './admit-firm';

/**
 * S-40's roster (task 118.1; FR-193; UC-199; §12.5.6's task-118 row (2)) — the Advisor Administrator's alone, the route's
 * role gate and `admitFirm` between them.
 *
 * Every relationship the firm has asked for, each state as read today. **What an `active` entry opens is read inside
 * the client**, one `CLIENT_WORK` unit per client bound to its grant (D-15), so the entities named are exactly the ones
 * row security lets the firm reach; a grant covering none is not entered at all. Every other state says only how many
 * entities its grant covered. The plan is the client's, for an `active` entry alone (182/151).
 *
 * **A client whose read fails is named with no entities** — `entities` stays `null` and its count stands — so one
 * unreadable client does not take the roster down; the board is where a failed read is reported as such.
 *
 * The quota is the request's own count and question (182/149), asked here as S-16 asks for its seats.
 */
export class ReadRoster {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly relationships: AdvisorRelationshipStore,
    private readonly requests: AdvisorRequestStore,
    private readonly entitlements: EntitlementPort,
    private readonly plans: OrganizationPlans,
    private readonly clientWork: ClientWork,
    private readonly clientReads: ClientReads,
    private readonly now: Clock,
  ) {}

  async execute(): Promise<Roster> {
    const firm = await admitFirm(this.organizations);
    const now = this.now();
    const relationships = await this.relationships.listFirm();
    const read = relationships.map((relationship) => ({ relationship, state: stateAsRead({ relationship, now }) }));

    const activeClients = read
      .filter(({ state }) => state === RELATIONSHIP_STATE.ACTIVE)
      .map(({ relationship }) => relationship.clientOrganizationId);
    const plans =
      activeClients.length === 0 ? new Map<string, string | null>() : await this.plans.planOf({ organizationIds: activeClients });

    const entries: RosterEntry[] = [];
    for (const { relationship, state } of read) {
      const active = state === RELATIONSHIP_STATE.ACTIVE;
      entries.push({
        relationship,
        state,
        entities: active ? await this.entitiesOf(relationship) : null,
        entityCount: relationship.entityScope.length,
        plan: active ? (plans.get(relationship.clientOrganizationId) ?? null) : null,
      });
    }

    return { entries, quota: await this.quota(firm.id) };
  }

  private async entitiesOf(relationship: AdvisorRelationship): Promise<readonly NamedEntity[] | null> {
    if (relationship.entityScope.length === 0) return [];
    try {
      return await this.clientWork.inClient(
        { organizationId: relationship.clientOrganizationId, entityScope: relationship.entityScope },
        () => this.clientReads.grantedEntities(),
      );
    } catch {
      return null;
    }
  }

  private async quota(firmId: string): Promise<ClientQuota> {
    const used = await this.requests.countOpen();
    const { limit } = await this.entitlements.check({
      organizationId: firmId,
      key: CLIENT_QUOTA_ENTITLEMENT_KEY,
      held: used,
    });
    return limit === undefined ? { used } : { allowance: limit, used };
  }
}
