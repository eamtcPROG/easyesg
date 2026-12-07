import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { MEMBERSHIP_ROLE, type MembershipRole } from '@api/modules/identity/membership/models/membership.model';
import { officerView } from '../domain/officer-view';
import type { MonitorRelationshipStore } from '../interfaces/monitor-relationship-store.interface';
import type { OfficerLimitStore } from '../interfaces/officer-limit-store.interface';
import type { MonitorRelationship } from '../models/monitor-relationship.model';
import { admitMonitor } from './admit-monitor';

/** Who reads: the request's account and its role in the monitor, which the service resolves from the session. */
export interface ReadMonitorRosterCommand {
  readonly accountId: string;
  readonly role: MembershipRole;
}

/**
 * UC-219 — the monitor's roster (FR-216; task 245.1): every relationship it created in its six states, the waiting
 * ones saying they have not registered. **The Administrator reads it whole and an officer as their limit has it**
 * (FR-214 behaviour 2, 3; §12.5.6's task-245 row (12)) — enforced here, on the server, not by the screen.
 */
export class ReadMonitorRoster {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly relationships: MonitorRelationshipStore,
    private readonly limits: OfficerLimitStore,
  ) {}

  async execute(command: ReadMonitorRosterCommand): Promise<readonly MonitorRelationship[]> {
    await admitMonitor(this.organizations);
    const relationships = await this.relationships.list();
    if (command.role === MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR) return relationships;
    return officerView({ relationships, limit: await this.limits.limitOf({ accountId: command.accountId }) });
  }
}
