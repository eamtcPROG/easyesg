import type { Clock } from '@api/contracts/clock.port';
import { enterableClients } from '@api/modules/core/advisor/domain/enterable-clients';
import type { AdvisorEntryPaths } from '@api/modules/core/advisor/interfaces/advisor-entry-paths.interface';
import { readableClients } from '@api/modules/core/monitor/domain/readable-clients';
import type { MonitorEntryPaths } from '@api/modules/core/monitor/interfaces/monitor-entry-paths.interface';
import { ORGANIZATION_TYPE } from '@api/modules/core/organization/models/organization.model';
import type { AccountMembershipStore } from '../interfaces/account-membership-store.interface';
import { ACTING_ROLE, type AccountMembershipView } from '../models/membership.model';

export interface ListOwnMembershipsCommand {
  readonly accountId: string;
  /**
   * The organization THIS request resolved to — `AuthGuard`'s `selectActiveMembership` answer,
   * carried on the request context and supplied by the service, exactly as the account is.
   *
   * Null is a real value with two distinguishable causes the caller can tell apart from the list
   * itself: an account belonging to nothing (empty list), and an account holding several
   * memberships with no stated preference (several rows, none marked). Neither is an error.
   */
  readonly activeOrganizationId: string | null;
}

/**
 * UC-16's *view memberships* half (FR-12) — which organizations this account belongs to, and
 * which of them the request is acting for.
 *
 * `design_spec.md` OQ-6 split UC-16 by behaviour rather than assigning it twice: **S-05 owns
 * viewing** the list, and the global-tier switcher owns *switching*. This is the viewing half, and
 * it is deliberately not the switching half — nothing here writes
 * `identity.session.active_organization_id`. The write is task 83's `PUT /session/organization`.
 *
 * **The `active` marker is a projection, not a second resolution** (task 30.1). It compares each
 * row against a value the guard already computed for this request; this use case never calls
 * `selectActiveMembership` itself, because a second caller of that function is a second place the
 * rule can drift. `AccountMembershipView`'s docblock carries the decision and what it reverses.
 *
 * **An empty list is a real answer, not a not-found.** It is what tells task 25.4's §4.3 branch to
 * send someone to S-04 and create their first organization, and a verified account with no
 * membership is the ordinary state immediately after UC-01.
 *
 * **Since task 118.2 the clients a person may enter through their firms follow the memberships**
 * (`architecture.md` §12.5.6's task-118 row (1)), each judged by the entry's own judge through
 * `enterableClients`, carrying the role carried and the firms it is reached through — so the
 * switcher offers what the switch admits, and `active` marks a client the request is inside as it
 * marks a membership. Read only where a membership is a firm's: a company's people reach no client,
 * and their read stays one statement.
 *
 * **Since task 248.1 the clients a person reads through their monitors follow** (§12.5.6's task-248 row (a)), each
 * judged by the monitor entry's own test through `readableClients`, in the `monitor` role and naming the monitors as
 * `firms` — read only where a membership is a monitor's, and never a client already listed.
 *
 * Neither command field may be supplied from the wire: both are the *authenticated* request's,
 * resolved from context by the service. An account id in the body would make this endpoint an
 * answer to "which organizations does that person belong to", and an organization id in the body
 * would make the marker a claim the caller can make about themselves.
 */
export class ListOwnMemberships {
  constructor(
    private readonly store: AccountMembershipStore,
    private readonly paths: AdvisorEntryPaths,
    private readonly monitorPaths: MonitorEntryPaths,
    private readonly now: Clock,
  ) {}

  async execute(command: ListOwnMembershipsCommand): Promise<AccountMembershipView[]> {
    const memberships = await this.store.listForAccount(command.accountId);
    // `activeOrganizationId` null marks nothing, which is the point: `===` against null is false
    // for every row, and no row is silently promoted to current.
    const isActive = (organizationId: string): boolean => organizationId === command.activeOrganizationId;
    const listed: AccountMembershipView[] = memberships.map((membership) => ({
      ...membership,
      active: isActive(membership.organizationId),
      firms: [],
    }));
    const holds = (type: string) => memberships.some((membership) => membership.organizationType === type);
    const firmClients = holds(ORGANIZATION_TYPE.ADVISOR) ? await this.firmClients(command, memberships) : [];
    const monitored = holds(ORGANIZATION_TYPE.MONITOR)
      ? readableClients({
          paths: await this.monitorPaths.clientPaths({ accountId: command.accountId }),
          listed: new Set([...listed, ...firmClients].map((row) => row.organizationId)),
          now: this.now(),
        }).map((client) => ({
          membershipId: client.relationshipId,
          organizationId: client.clientOrganizationId,
          organizationName: client.clientName,
          organizationType: null,
          role: ACTING_ROLE.MONITOR,
          joinedAt: client.grantedAt,
          active: isActive(client.clientOrganizationId),
          firms: client.monitors,
        }))
      : [];
    return [...listed, ...firmClients, ...monitored];
  }

  /** The clients the person enters through their firms (task 118.2). */
  private async firmClients(
    command: ListOwnMembershipsCommand,
    memberships: readonly { readonly organizationId: string }[],
  ): Promise<AccountMembershipView[]> {
    const isActive = (organizationId: string): boolean => organizationId === command.activeOrganizationId;
    const clients = enterableClients({
      paths: await this.paths.clientPaths({ accountId: command.accountId }),
      memberOf: new Set(memberships.map((membership) => membership.organizationId)),
      now: this.now(),
    });
    return [
      ...clients.map((client) => ({
        membershipId: client.relationshipId,
        organizationId: client.clientOrganizationId,
        organizationName: client.clientName ?? '',
        organizationType: null,
        role: client.role,
        joinedAt: client.grantedAt,
        active: isActive(client.clientOrganizationId),
        firms: client.firms,
      })),
    ];
  }
}
