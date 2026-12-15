import { RELATIONSHIP_ACT, RELATIONSHIP_TRANSITIONS } from '@api/modules/core/advisor/domain/relationship-transition';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import { MonitorRelationshipNotFoundError, MonitorStateConflictError } from '../errors/monitor.errors';
import type { MonitoringAnnouncements } from '../interfaces/monitoring-announcements.interface';
import type { MonitorRelationshipStore } from '../interfaces/monitor-relationship-store.interface';
import type { MonitorRelationship } from '../models/monitor-relationship.model';
import { admitMonitor } from './admit-monitor';
import { changeOfRelationship } from '../domain/request-change';

export interface EndMonitorRelationshipCommand {
  readonly relationshipId: string;
  /** The Administrator who ended it, resolved by the service from the session — not told of their own act. */
  readonly accountId: string;
}

/**
 * UC-220 — the monitor's Administrator ends a relationship, or withdraws a request not yet answered, waiting ones
 * included (FR-217; task 245.1). The advisor's *end* — from `pending` or `active` to `ended`, the firm's side alone —
 * read from the one transitions table, so the two sides of the same row cannot disagree on it. The shared figures go
 * with FR-229 (task 249).
 *
 * **The monitor's other people are told, on the same transaction** (task 251.1; FR-228 behaviour 2 — *the monitor of …
 * an ending*), the Administrator who ended it excepted; the worker withdraws the client's open deadline notices for the
 * relationship's requests. **A waiting request announces nothing**: it names no client, so there is no relationship to
 * tell anyone of beyond the roster the Administrator is reading (§12.5.6's task-251 row (2)).
 */
export class EndMonitorRelationship {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly store: MonitorRelationshipStore,
    private readonly announcements: MonitoringAnnouncements,
  ) {}

  async execute(command: EndMonitorRelationshipCommand): Promise<MonitorRelationship> {
    const monitor = await admitMonitor(this.organizations);
    const relationship = await this.store.find({ id: command.relationshipId });
    if (relationship === null) throw new MonitorRelationshipNotFoundError();

    const transition = RELATIONSHIP_TRANSITIONS[RELATIONSHIP_ACT.END];
    if (!transition.from.includes(relationship.state)) throw new MonitorStateConflictError();
    const ended = await this.store.settle({ id: relationship.id, from: transition.from, to: transition.to });
    if (ended === null) throw new MonitorStateConflictError();
    if (ended.clientOrganizationId !== null) {
      await this.announcements.announce(
        changeOfRelationship({
          notice: MONITORING_NOTICE.ENDED,
          relationshipId: ended.id,
          monitorOrganizationId: monitor.id,
          clientOrganizationId: ended.clientOrganizationId,
          actorAccountId: command.accountId,
        }),
      );
    }
    return ended;
  }
}
