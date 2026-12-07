import { RELATIONSHIP_ACT, RELATIONSHIP_TRANSITIONS } from '@api/modules/core/advisor/domain/relationship-transition';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { MonitorRelationshipNotFoundError, MonitorStateConflictError } from '../errors/monitor.errors';
import type { MonitorRelationshipStore } from '../interfaces/monitor-relationship-store.interface';
import type { MonitorRelationship } from '../models/monitor-relationship.model';
import { admitMonitor } from './admit-monitor';

export interface EndMonitorRelationshipCommand {
  readonly relationshipId: string;
}

/**
 * UC-220 — the monitor's Administrator ends a relationship, or withdraws a request not yet answered, waiting ones
 * included (FR-217; task 245.1). The advisor's *end* — from `pending` or `active` to `ended`, the firm's side alone —
 * read from the one transitions table, so the two sides of the same row cannot disagree on it. The client is told by
 * FR-228's notice (task 251.1) and the shared figures go with FR-229 (task 249); neither exists yet.
 */
export class EndMonitorRelationship {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly store: MonitorRelationshipStore,
  ) {}

  async execute(command: EndMonitorRelationshipCommand): Promise<MonitorRelationship> {
    await admitMonitor(this.organizations);
    const relationship = await this.store.find({ id: command.relationshipId });
    if (relationship === null) throw new MonitorRelationshipNotFoundError();

    const transition = RELATIONSHIP_TRANSITIONS[RELATIONSHIP_ACT.END];
    if (!transition.from.includes(relationship.state)) throw new MonitorStateConflictError();
    const ended = await this.store.settle({ id: relationship.id, from: transition.from, to: transition.to });
    if (ended === null) throw new MonitorStateConflictError();
    return ended;
  }
}
